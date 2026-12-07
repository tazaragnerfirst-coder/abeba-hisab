import { useState } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';
import { get, items, newId, put, settings, stockMove, useData, all } from '../db';
import { Item, Kind, askPrice, dateText, timeText } from '../logic';
import { Nav } from '../nav';
import Photo from '../photo';
import { sync } from '../sync';
import { Btn, C, Card, Field, Row, SearchBox, T, confirm, money, notify, num } from '../ui';

const TITLE: Record<Kind, string> = { flower: 'Flowers', pot: 'Pots', supply: 'Supplies', extra: 'Shower prices', shower: 'Shower', asset: 'Shop assets' };

export function List({ nav, kind }: { nav: Nav; kind: Kind }) {
  useData();
  const [q, setQ] = useState('');
  const list = items().filter((i) => (i.kind === kind || (kind === 'extra' && i.kind === 'shower')) && i.name.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => (a.kind === 'shower' ? -1 : b.kind === 'shower' ? 1 : a.name.localeCompare(b.name)));
  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
      <Row style={{ justifyContent: 'space-between' }}><T size={26} bold>{TITLE[kind]}</T><Btn label="Back" onPress={nav.back} /></Row>
      <Btn kind="main" label="+ Add" onPress={() => nav.go({ name: 'item', kind })} />
      {items().filter((i) => i.kind === kind).length > 5 && <SearchBox value={q} onChange={setQ} />}
      {list.map((i) => (
        <Pressable key={i.id} accessibilityRole="button" onPress={() => nav.go({ name: 'item', kind: i.kind, id: i.id })}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }}>
            {i.photo && <Image source={{ uri: i.photo }} style={{ width: 52, height: 52, borderRadius: 16 }} />}
            <View style={{ flex: 1 }}>
              <T size={17} bold>{i.name}</T>
              <T size={13} color={C.muted}>{i.kind === 'asset' ? `${i.qty} · ${i.condition ?? 'OK'}` : i.kind === 'shower' ? 'Per person' : `${i.qty} left`}</T>
            </View>
            {i.kind !== 'asset' && <T size={17} bold>{i.price ? money(i.price) : 'No price'}</T>}
          </Card>
        </Pressable>
      ))}
      {kind === 'asset' && <Btn label="Count assets" onPress={() => nav.go({ name: 'count', tab: 'asset' })} />}
    </ScrollView>
  );
}

export function Edit({ nav, kind, id }: { nav: Nav; kind: Kind; id?: string }) {
  useData();
  const old = id ? get('items', id) : undefined;
  const [name, setName] = useState(old?.name ?? '');
  const [price, setPrice] = useState(old?.price ? String(old.price) : '');
  const [qty, setQty] = useState(old ? String(old.qty) : '');
  const [unit, setUnit] = useState(old?.unit ?? (kind === 'supply' ? 'sack 50kg' : ''));
  const [photo, setPhoto] = useState(old?.photo);
  const [condition, setCondition] = useState<NonNullable<Item['condition']>>(old?.condition ?? 'OK');
  const [moved, setMoved] = useState('');
  const [damage, setDamage] = useState(false);
  const [damagePhoto, setDamagePhoto] = useState<string>();
  const [reason, setReason] = useState('');
  const [place, setPlace] = useState('');
  // stock that came in or left without a sale
  const records = all('moves').filter((m) => m.itemId === id && m.type !== 'damaged').sort((a, b) => b.at - a.at).slice(0, 10);
  const hasPrice = kind !== 'asset';
  const hasQty = kind !== 'shower';

  const save = () => {
    if (!name.trim()) return notify('Enter a name');
    if ((kind === 'shower' || kind === 'extra') && !num(price)) return notify('Enter a price');
    const now = id ? get('items', id) : undefined; // latest stock, in case it changed while open
    put('items', { id: id ?? newId(), kind, name: name.trim(), price: num(price), qty: now && qty === String(old!.qty) ? now.qty : num(qty), sold: now?.sold ?? 0, unit: unit.trim() || undefined, photo, condition: kind === 'asset' ? condition : undefined, since: kind === 'asset' ? now?.since ?? Date.now() : undefined });
    sync();
    nav.back();
  };
  const move = (type: 'in' | 'out' | 'damaged') => {
    const item = get('items', id!)!;
    if (!num(moved)) return notify('Enter how many');
    if (type !== 'in' && num(moved) > item.qty) return notify(`Only ${item.qty} left`);
    stockMove(item, type, num(moved), type === 'damaged' ? { photo: damagePhoto, note: reason.trim() || undefined } : { note: place.trim() || undefined });
    setQty(String(get('items', id!)!.qty));
    setMoved('');
    sync();
    nav.back();
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 12 }}>
      <Row style={{ justifyContent: 'space-between' }}><T size={26} bold>{old ? 'Edit' : 'Add'}</T><Btn label="Back" onPress={nav.back} /></Row>
      {(kind === 'flower' || kind === 'pot' || kind === 'supply') && <Photo value={photo} onChange={setPhoto} square />}
      <Row><Field label="Name" value={name} onChangeText={setName} /></Row>
      <Row>
        {hasPrice && <Field label={kind === 'flower' || kind === 'pot' || kind === 'supply' ? 'Minimum price (optional)' : 'Price'} keyboardType="number-pad" value={price} onChangeText={setPrice} />}
        {hasQty && <Field label="Quantity" keyboardType="number-pad" value={qty} onChangeText={setQty} />}
      </Row>
      {kind === 'supply' && <Row><Field label="Unit (sack, large bag...)" value={unit} onChangeText={setUnit} /></Row>}
      {kind === 'pot' && <Row><Field label="Size (large, small...)" value={unit} onChangeText={setUnit} /></Row>}
      {(kind === 'flower' || kind === 'pot' || kind === 'supply') && (
        <Card style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T color={C.muted}>Asking price (+{settings().markup}%)</T>
          <T size={28} bold>{num(price) ? money(askPrice({ kind, price: num(price) }, settings().markup)) : '—'}</T>
        </Card>
      )}
      {kind === 'asset' && <Row>{(['OK', 'Damaged', 'Missing'] as const).map((c) => <Btn key={c} style={{ flex: 1 }} label={c} kind={condition === c ? 'on' : 'plain'} onPress={() => setCondition(c)} />)}</Row>}
      <Btn kind="main" label="Save" onPress={save} />
      {old && kind === 'supply' && <Btn label="Move to Pots" onPress={() => confirm(`Move ${old.name} to Pots?`, () => { put('items', { ...get('items', old.id)!, kind: 'pot' }); sync(); nav.back(); })} />}
      {old && (kind === 'flower' || kind === 'pot' || kind === 'supply' || kind === 'extra') && (
        <View style={{ gap: 8, marginTop: 8 }}>
          <Row><Field label="How many?" keyboardType="number-pad" value={moved} onChangeText={setMoved} /></Row>
          <Row><Field label="From / to where, who? (optional)" value={place} onChangeText={setPlace} /></Row>
          <Row><Btn style={{ flex: 1 }} label="New stock in" onPress={() => move('in')} /><Btn style={{ flex: 1 }} label="Taken out" onPress={() => (num(moved) ? confirm(`Take out ${num(moved)} without a sale?`, () => move('out')) : move('out'))} /></Row>
          <Row><Btn style={{ flex: 1 }} label="Dried / damaged" kind={damage ? 'on' : 'plain'} onPress={() => setDamage(!damage)} /></Row>
          {damage && (
            <View style={{ gap: 8 }}>
              <Photo value={damagePhoto} onChange={setDamagePhoto} width={800} />
              <Row><Field label="Reason (optional)" value={reason} onChangeText={setReason} /></Row>
              <Btn kind="main" label="Save damaged" onPress={() => move('damaged')} />
            </View>
          )}
        </View>
      )}
      {records.length > 0 && <T bold style={{ marginTop: 8 }}>Stock in / out</T>}
      {records.map((m) => (
        <Row key={m.id} style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <T>{m.type === 'in' ? 'Came in' : 'Taken out'}{m.note ? ` · ${m.note}` : ''}</T>
            <T size={12} color={C.muted}>{dateText(m.at)}, {timeText(m.at)}</T>
          </View>
          <T size={17} bold>{m.type === 'in' ? '+' : '−'}{m.qty}</T>
        </Row>
      ))}
      {old && old.id !== 'shower' && <Btn label="Delete" onPress={() => confirm(`Delete ${old.name}?`, () => { put('items', { ...get('items', old.id)!, deleted: true }); sync(); nav.back(); })} />}
    </ScrollView>
  );
}
