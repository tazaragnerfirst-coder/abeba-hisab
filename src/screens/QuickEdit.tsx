import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { adjustStock, all, items, put, stockMove, useData } from '../db';
import { dateText, Item, Kind, timeText } from '../logic';
import { Nav } from '../nav';
import { sync } from '../sync';
import { Btn, C, Card, Field, Round, Row, T, notify, num } from '../ui';
import { PageHead } from '../wallet';

const TABS: [Kind, string][] = [['flower', 'Flowers'], ['pot', 'Pots'], ['supply', 'Supplies'], ['extra', 'Extras']];
const inTab = (i: Item, k: Kind) => (k === 'extra' ? i.kind === 'extra' || i.kind === 'shower' : i.kind === k);
const tracked = (i: Item) => i.kind !== 'shower' && i.kind !== 'asset';

function Tabs({ tab, set }: { tab: Kind; set: (k: Kind) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }} style={{ flexGrow: 0, marginHorizontal: -20 }}>
      {TABS.map(([k, label]) => <Btn key={k} label={label} kind={tab === k ? 'on' : 'plain'} onPress={() => set(k)} style={{ paddingHorizontal: 20 }} />)}
    </ScrollView>
  );
}

/** All items of one kind on one page: change the price and the number left, then save once. */
export function EditAll({ nav }: { nav: Nav }) {
  useData();
  const [tab, setTab] = useState<Kind>('flower');
  const [price, setPrice] = useState<Record<string, string>>({});
  const [qty, setQty] = useState<Record<string, number>>({});
  const list = items().filter((i) => inTab(i, tab)).sort((a, b) => a.name.localeCompare(b.name));
  const priceNow = (i: Item) => (i.id in price ? num(price[i.id]) : i.price);
  const qtyNow = (i: Item) => (i.id in qty ? qty[i.id] : i.qty);
  const changed = items().filter((i) => (i.id in price && priceNow(i) !== i.price) || (i.id in qty && qtyNow(i) !== i.qty));
  const save = () => {
    changed.forEach((i) => {
      if (qtyNow(i) !== i.qty) adjustStock(i, qtyNow(i), 'Edit page');
      if (priceNow(i) !== i.price) put('items', { ...i, price: priceNow(i), qty: qtyNow(i) });
    });
    sync();
    notify(`${changed.length} saved`);
    setPrice({}); setQty({});
  };
  return (
    <View style={{ flex: 1 }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 12 }}>
        <PageHead title="Edit items" onBack={nav.back} />
        <Tabs tab={tab} set={setTab} />
        {list.length === 0 && <T color={C.muted}>Nothing here yet.</T>}
        {list.map((i) => {
          const p = i.id in price && priceNow(i) !== i.price, q = i.id in qty && qtyNow(i) !== i.qty;
          return (
            <Card key={i.id} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, padding: 14 }}>
              <View style={{ flex: 1.2 }}><T size={17} bold lines={1}>{i.name}</T>{(p || q) && <T size={12} color={C.orangeText}>Changed</T>}</View>
              <View style={{ width: 84 }}><Field label="Price" keyboardType="number-pad" value={i.id in price ? price[i.id] : String(i.price)} onChangeText={(v) => setPrice({ ...price, [i.id]: v })} /></View>
              {tracked(i) && <>
                <Round sign="−" label={`One less ${i.name}`} onPress={() => setQty({ ...qty, [i.id]: Math.max(0, qtyNow(i) - 1) })} />
                <View style={{ width: 52, alignItems: 'center' }}><T size={12} color={C.muted}>Left</T><T size={20} bold>{qtyNow(i)}</T></View>
                <Round sign="+" label={`One more ${i.name}`} onPress={() => setQty({ ...qty, [i.id]: qtyNow(i) + 1 })} />
              </>}
            </Card>
          );
        })}
      </ScrollView>
      {changed.length > 0 && <View style={{ padding: 16 }}><Btn kind="on" label={`Save ${changed.length} change${changed.length === 1 ? '' : 's'}`} onPress={save} /></View>}
    </View>
  );
}

/** New stock arrived: type how many of each, and it is added to what is left. Every entry is kept in the item's history. */
export function StockIn({ nav }: { nav: Nav }) {
  useData();
  const [tab, setTab] = useState<Kind>('flower');
  const [add, setAdd] = useState<Record<string, string>>({});
  const list = items().filter((i) => inTab(i, tab) && tracked(i)).sort((a, b) => a.name.localeCompare(b.name));
  const todo = items().filter((i) => num(add[i.id] ?? '') > 0);
  const total = todo.reduce((a, i) => a + num(add[i.id]), 0);
  const tabIds = new Set(items().filter((i) => inTab(i, tab)).map((i) => i.id));
  const history = all('moves').filter((m) => m.type === 'in' && tabIds.has(m.itemId)).sort((a, b) => b.at - a.at).slice(0, 10);
  const save = () => {
    todo.forEach((i) => stockMove(i, 'in', num(add[i.id]), { note: 'Stock in' }));
    sync();
    notify(`Added ${total} to stock`);
    setAdd({});
  };
  return (
    <View style={{ flex: 1 }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 12 }}>
        <PageHead title="Stock in" sub={dateText(Date.now())} onBack={nav.back} />
        <T size={13} color={C.muted}>What came in? Type how many of each.</T>
        <Tabs tab={tab} set={setTab} />
        {list.length === 0 && <T color={C.muted}>Nothing here yet.</T>}
        {list.map((i) => {
          const n = num(add[i.id] ?? '');
          return (
            <Card key={i.id} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12, padding: 14 }}>
              <View style={{ flex: 1 }}><T size={17} bold lines={1}>{i.name}</T><T size={13} color={C.muted}>Now {i.qty}{n > 0 ? ` → ${i.qty + n}` : ''}</T></View>
              <View style={{ width: 96 }}><Field label="Came in" keyboardType="number-pad" value={add[i.id] ?? ''} onChangeText={(v) => setAdd({ ...add, [i.id]: v })} /></View>
            </Card>
          );
        })}
        {history.length > 0 && <T size={16} bold style={{ marginTop: 8 }}>Earlier</T>}
        {history.map((m) => (
          <Row key={m.id} style={{ alignItems: 'center' }}>
            <View style={{ flex: 1 }}><T lines={1}>{m.name}</T><T size={12} color={C.muted}>{dateText(m.at)}, {timeText(m.at)}</T></View>
            <View style={{ width: 56, alignItems: 'flex-end' }}><T bold>+{m.qty}</T></View>
          </Row>
        ))}
      </ScrollView>
      {todo.length > 0 && <View style={{ padding: 16 }}><Btn kind="on" label={`Add to stock · ${todo.length} item${todo.length === 1 ? '' : 's'}, ${total} in total`} onPress={save} /></View>}
    </View>
  );
}
