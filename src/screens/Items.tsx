import { useState } from 'react';
import { Alert, Image, Pressable, ScrollView, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { get, items, newId, put, settings, stockMove, useData } from '../db';
import { Item, Kind, askPrice } from '../logic';
import { Nav } from '../nav';
import { sync } from '../sync';
import { Btn, C, Card, Field, Row, T, confirm, money, num } from '../ui';

const TITLE: Record<Kind, string> = { flower: 'Flowers', supply: 'Supplies', extra: 'Shower prices', shower: 'Shower', asset: 'Shop assets' };

export function List({ nav, kind }: { nav: Nav; kind: Kind }) {
  useData();
  const list = items().filter((i) => i.kind === kind || (kind === 'extra' && i.kind === 'shower')).sort((a, b) => (a.kind === 'shower' ? -1 : b.kind === 'shower' ? 1 : a.name.localeCompare(b.name)));
  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
      <Row style={{ justifyContent: 'space-between' }}><T size={26} bold>{TITLE[kind]}</T><Btn label="Back" onPress={nav.back} /></Row>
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
      <Btn kind="main" label="+ Add" onPress={() => nav.go({ name: 'item', kind })} />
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
  const hasPrice = kind !== 'asset';
  const hasQty = kind !== 'shower';

  const pick = async (camera: boolean) => {
    try {
      if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return;
      const options = { mediaTypes: ['images' as const], allowsEditing: true, aspect: [1, 1] as [number, number] };
      const r = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      if (r.canceled) return;
      // small copy, kept inside the record so that it is backed up with it
      const image = await ImageManipulator.manipulate(r.assets[0].uri).resize({ width: 480 }).renderAsync();
      const out = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.6, base64: true });
      setPhoto(`data:image/jpeg;base64,${out.base64}`);
    } catch (e) { Alert.alert('Photo failed', String(e)); }
  };

  const save = () => {
    if (!name.trim()) return Alert.alert('Enter a name');
    if ((kind === 'shower' || kind === 'extra') && !num(price)) return Alert.alert('Enter a price');
    const now = id ? get('items', id) : undefined; // latest stock, in case it changed while open
    put('items', { id: id ?? newId(), kind, name: name.trim(), price: num(price), qty: now && qty === String(old!.qty) ? now.qty : num(qty), sold: now?.sold ?? 0, unit: unit.trim() || undefined, photo, condition: kind === 'asset' ? condition : undefined, since: kind === 'asset' ? now?.since ?? Date.now() : undefined });
    sync();
    nav.back();
  };
  const move = (type: 'in' | 'damaged') => {
    const item = get('items', id!)!;
    if (!num(moved)) return Alert.alert('Enter how many');
    stockMove(item, type, num(moved));
    setQty(String(get('items', id!)!.qty));
    setMoved('');
    sync();
    nav.back();
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 12 }}>
      <Row style={{ justifyContent: 'space-between' }}><T size={26} bold>{old ? 'Edit' : 'Add'}</T><Btn label="Back" onPress={nav.back} /></Row>
      {kind === 'flower' && (
        <View style={{ gap: 8 }}>
          {photo && <Image source={{ uri: photo }} style={{ width: '100%', aspectRatio: 1, borderRadius: 28 }} />}
          <Row><Btn style={{ flex: 1 }} label="Take photo" onPress={() => pick(true)} /><Btn style={{ flex: 1 }} label="From gallery" onPress={() => pick(false)} /></Row>
        </View>
      )}
      <Row><Field label="Name" value={name} onChangeText={setName} /></Row>
      <Row>
        {hasPrice && <Field label={kind === 'flower' || kind === 'supply' ? 'Minimum price (optional)' : 'Price'} keyboardType="number-pad" value={price} onChangeText={setPrice} />}
        {hasQty && <Field label="Quantity" keyboardType="number-pad" value={qty} onChangeText={setQty} />}
      </Row>
      {kind === 'supply' && <Row><Field label="Unit (sack, large bag...)" value={unit} onChangeText={setUnit} /></Row>}
      {(kind === 'flower' || kind === 'supply') && (
        <Card style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T color={C.muted}>Asking price (+{settings().markup}%)</T>
          <T size={28} bold>{num(price) ? money(askPrice({ kind, price: num(price) }, settings().markup)) : '—'}</T>
        </Card>
      )}
      {kind === 'asset' && <Row>{(['OK', 'Damaged', 'Missing'] as const).map((c) => <Btn key={c} style={{ flex: 1 }} label={c} kind={condition === c ? 'on' : 'plain'} onPress={() => setCondition(c)} />)}</Row>}
      <Btn kind="main" label="Save" onPress={save} />
      {old && (kind === 'flower' || kind === 'supply' || kind === 'extra') && (
        <View style={{ gap: 8, marginTop: 8 }}>
          <Row><Field label="How many?" keyboardType="number-pad" value={moved} onChangeText={setMoved} /></Row>
          <Row><Btn style={{ flex: 1 }} label="New stock in" onPress={() => move('in')} /><Btn style={{ flex: 1 }} label="Dried / damaged" onPress={() => move('damaged')} /></Row>
        </View>
      )}
      {old && old.id !== 'shower' && <Btn label="Delete" onPress={() => confirm(`Delete ${old.name}?`, () => { put('items', { ...get('items', old.id)!, deleted: true }); sync(); nav.back(); })} />}
    </ScrollView>
  );
}
