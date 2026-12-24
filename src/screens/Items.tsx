import { usePull } from '../Pull';
import { useState } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';
import { adjustStock, get, getMeta, items, newId, put, settings, stockByBranch, stockMove, useData, all } from '../db';
import { OWNER } from '../variant';
import { Item, Kind, askPrice, dateText, timeText } from '../logic';
import { Nav } from '../nav';
import Photo from '../photo';
import { sync } from '../sync';
import { Fab, Btn, C, Card, Field, MoreMenu, Popup, Row, SearchBox, T, confirm, money, notify, num } from '../ui';
import { PageHead } from '../wallet';

const TITLE: Record<Kind, string> = { flower: 'Flowers', pot: 'Pots', supply: 'Supplies', extra: 'Shower prices', shower: 'Shower', asset: 'Shop assets' };

export function List({ nav, kind }: { nav: Nav; kind: Kind }) {
  useData();
  const [q, setQ] = useState('');
  const [show, setShow] = useState<'all' | 'low' | 'out'>('all');
  const lowAt = settings().lowAt;
  const [pricing, setPricing] = useState<Item>();
  const [newPrice, setNewPrice] = useState('');
  const savePrice = () => {
    if (!num(newPrice)) return notify('Enter a price');
    const latest = get('items', pricing!.id)!;
    put('items', { ...latest, price: num(newPrice) });
    sync();
    setPricing(undefined);
  };
  const stocked = (i: Item) => i.kind !== 'asset' && i.kind !== 'shower' && i.kind !== 'extra';
  const list = items().filter((i) => (i.kind === kind || (kind === 'extra' && i.kind === 'shower')) && i.name.toLowerCase().includes(q.trim().toLowerCase()) && (show === 'all' || (stocked(i) && (show === 'out' ? i.qty <= 0 : i.qty > 0 && i.qty <= lowAt)))).sort((a, b) => (a.kind === 'shower' ? -1 : b.kind === 'shower' ? 1 : a.name.localeCompare(b.name)));
  return (
    <View style={{ flex: 1 }}>
    <ScrollView refreshControl={usePull()} contentContainerStyle={{ padding: 20, paddingBottom: 100, gap: 12 }}>
      <PageHead title={TITLE[kind]} onBack={nav.back} />
      {items().filter((i) => i.kind === kind).length > 5 && <SearchBox value={q} onChange={setQ} />}
      {(kind === 'flower' || kind === 'pot' || kind === 'supply') && (
        <Row>{(['all', 'low', 'out'] as const).map((k) => <Btn key={k} kind={show === k ? 'on' : 'plain'} label={k === 'all' ? 'All' : k === 'low' ? 'Low' : 'Out'} onPress={() => setShow(k)} style={{ paddingHorizontal: 18 }} />)}</Row>
      )}
      {list.length === 0 && <T color={C.muted}>{show === 'all' ? 'Nothing here yet.' : 'Nothing in this view.'}</T>}
      {list.map((i) => (
        <Pressable key={i.id} accessibilityRole="button" onPress={() => nav.go({ name: 'item', kind: i.kind, id: i.id })}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, ...(stocked(i) && i.qty <= lowAt ? { borderWidth: 1, borderColor: '#B3261E55' } : null) }}>
            {i.photo ? <Image source={{ uri: i.photo }} style={{ width: 52, height: 52, borderRadius: 16 }} /> : stocked(i) ? <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: C.bg }} /> : null}
            <View style={{ flex: 1 }}>
              <T size={17} bold>{i.name}</T>
              <T size={13} color={stocked(i) && i.qty <= lowAt ? C.red : C.muted}>{i.kind === 'asset' ? `${i.qty} · ${i.condition ?? 'OK'}` : i.kind === 'shower' ? 'Per person' : i.qty <= 0 ? 'Out of stock' : `${i.qty} left${i.qty <= lowAt ? ' · low' : ''}`}</T>
            </View>
            {i.kind === 'asset' ? null : i.price ? <T size={17} bold>{money(i.price)}</T>
              // shower and extra prices belong to a branch, so the owner cannot set them
              : OWNER && (i.kind === 'shower' || i.kind === 'extra') ? <T size={17} bold>No price</T>
              : <Btn label="Set price" onPress={() => { setNewPrice(''); setPricing(i); }} style={{ paddingHorizontal: 14, borderWidth: 1, borderColor: C.orange }} />}
          </Card>
        </Pressable>
      ))}
      {kind === 'asset' && <Btn label="Count assets" onPress={() => nav.go({ name: 'count', tab: 'asset' })} />}
    </ScrollView>
    <Fab label={`Add ${kind}`} onPress={() => nav.go({ name: 'item', kind })} />
    {pricing && (
      <Popup close={() => setPricing(undefined)}>
        <T size={17} bold>{pricing.name}</T>
        <Row><Field label={kind === 'extra' ? 'Price' : 'Minimum price'} keyboardType="number-pad" value={newPrice} onChangeText={setNewPrice} autoFocus /></Row>
        <Btn kind="main" label="Save" onPress={savePrice} />
      </Popup>
    )}
    </View>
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
  // a worker can make a new item for this branch only; later it can be opened to all branches
  const myBranch = !OWNER ? getMeta('branch') || '' : '';
  const canScope = !!myBranch && kind !== 'shower' && (!old || old.only === myBranch);
  const [mine, setMine] = useState(old ? old.only === myBranch : !!myBranch);
  const [condition, setCondition] = useState<NonNullable<Item['condition']>>(old?.condition ?? 'OK');
  const [moved, setMoved] = useState('');
  const [damage, setDamage] = useState(false);
  const [damagePhoto, setDamagePhoto] = useState<string>();
  const [reason, setReason] = useState('');
  const [place, setPlace] = useState('');
  // stock that came in or left without a sale
  const [more, setMore] = useState(false);
  // everything that changed this item's stock, newest first
  type Ev = { key: string; at: number; qty: number; label: string; note?: string; photo?: string; sale?: string };
  const LABEL = { in: 'Came in', out: 'Taken out', damaged: 'Dried / damaged', adjust: 'Adjusted' } as const;
  const events: Ev[] = id ? [
    ...all('moves').filter((m) => m.itemId === id).map((m): Ev => ({ key: m.id, at: m.at, qty: m.type === 'in' || m.type === 'adjust' ? m.qty : -m.qty, label: LABEL[m.type], note: m.note, photo: m.photo })),
    ...all('sales').flatMap((s) => s.lines.flatMap((l, n) => (l.itemId !== id ? [] : [
      { key: `${s.id}s${n}`, at: s.at, qty: -l.qty, label: 'Sold', sale: s.id } as Ev,
      ...(s.cancelledAt ? [{ key: `${s.id}c${n}`, at: s.cancelledAt, qty: l.qty, label: 'Sale cancelled', sale: s.id } as Ev] : []),
    ]))),
  ].sort((a, b) => b.at - a.at) : [];
  const hasPrice = kind !== 'asset';
  const hasQty = kind !== 'shower';

  const save = () => {
    if (!name.trim()) return notify('Enter a name');
    if ((kind === 'shower' || kind === 'extra') && !num(price)) return notify('Enter a price');
    const now = id ? get('items', id) : undefined; // latest stock, in case it changed while open
    if (now && qty !== String(old!.qty) && num(qty) !== now.qty) adjustStock(now, num(qty), 'Typed by hand');
    put('items', { id: id ?? newId(), kind, name: name.trim(), price: num(price), qty: now && qty === String(old!.qty) ? now.qty : num(qty), sold: now?.sold ?? 0, unit: unit.trim() || undefined, photo, condition: kind === 'asset' ? condition : undefined, since: kind === 'asset' ? now?.since ?? Date.now() : undefined, only: canScope ? (mine ? myBranch : undefined) : old?.only });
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

  // an item that still has a counted stock is not deleted: the branch workers' counts would disappear with it
  const deleteMenu = !old || old.id === 'shower' ? [] : [{
    label: 'Delete item',
    note: old.qty > 0 ? `${old.qty} are counted in stock. Set the stock to 0 first.` : 'It disappears from every branch.',
    onPress: () => (old.qty > 0 ? confirm('Cannot delete: stock is still counted. Take it out or set the count to 0 first.', () => {}) : confirm(`Delete ${old.name}? It disappears from every branch.`, () => { put('items', { ...get('items', old.id)!, deleted: true }); sync(); nav.back(); })),
  }];
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 12 }}>
      <PageHead title={old ? 'Edit' : 'Add'} onBack={nav.back} right={<MoreMenu items={deleteMenu} />} />
      {(kind === 'flower' || kind === 'pot' || kind === 'supply') && <Photo value={photo} onChange={setPhoto} square />}
      <Row><Field label="Name" value={name} onChangeText={setName} /></Row>
      {canScope && (
        <Row style={{ gap: 8, alignItems: 'center' }}>
          {([[true, 'For this branch'], [false, 'For all branches']] as const).map(([v, label]) => (
            <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: mine === v }} onPress={() => setMine(v)} style={{ borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: mine === v ? C.ink : '#fff', borderWidth: 1, borderColor: mine === v ? C.ink : C.line }}>
              <T size={13} bold color={mine === v ? '#fff' : C.ink}>{label}</T>
            </Pressable>
          ))}
        </Row>
      )}
      <Row>
        {hasPrice && <Field label={kind === 'flower' || kind === 'pot' || kind === 'supply' ? 'Minimum price (optional)' : 'Price'} keyboardType="number-pad" value={price} onChangeText={setPrice} />}
        {hasQty && !OWNER && <Field label="Quantity" keyboardType="number-pad" value={qty} onChangeText={setQty} />}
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
      {OWNER && old && hasQty && <BranchStock id={old.id} />}
      {!OWNER && old && (kind === 'flower' || kind === 'pot' || kind === 'supply' || kind === 'extra') && (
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
      {events.length > 0 && <T bold style={{ marginTop: 8 }}>History{hasQty ? ` · now ${old?.qty} left` : ''}</T>}
      {(more ? events : events.slice(0, 15)).map((e) => (
        <Pressable key={e.key} accessibilityRole={e.sale ? 'button' : undefined} disabled={!e.sale} onPress={() => e.sale && nav.go({ name: 'saleView', id: e.sale })}>
          <Row style={{ justifyContent: 'space-between' }}>
            {e.photo && <Image source={{ uri: e.photo }} style={{ width: 40, height: 40, borderRadius: 12 }} />}
            <View style={{ flex: 1 }}>
              <T>{e.label}{e.note ? ` · ${e.note}` : ''}</T>
              <T size={12} color={C.muted}>{dateText(e.at)}, {timeText(e.at)}</T>
            </View>
            <T size={17} bold>{e.qty > 0 ? '+' : '−'}{Math.abs(e.qty)}</T>
          </Row>
        </Pressable>
      ))}
      {!more && events.length > 15 && <Btn label={`Show all (${events.length})`} onPress={() => setMore(true)} />}
    </ScrollView>
  );
}

/** The owner sees how many each branch has (only the branch's worker changes it). */
function BranchStock({ id }: { id: string }) {
  const names = Object.fromEntries((JSON.parse(getMeta('branches') ?? '[]') as { id: string; name: string }[]).map((b) => [b.id, b.name]));
  const rows = stockByBranch(id).filter(([space]) => names[space]);
  return (
    <Card style={{ gap: 6 }}>
      <T bold>Stock (counted by the branch workers)</T>
      {rows.length === 0 && <T color={C.muted}>No branch has this yet.</T>}
      {rows.map(([space, qty]) => <Row key={space} style={{ justifyContent: 'space-between' }}><T>{names[space]}</T><T bold color={qty <= settings().lowAt ? C.red : C.ink}>{qty}</T></Row>)}
    </Card>
  );
}
