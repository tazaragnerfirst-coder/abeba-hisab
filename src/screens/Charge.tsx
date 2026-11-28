import { useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { newId, saveSale } from '../db';
import { Sale, totals } from '../logic';
import { Cart, Nav } from '../nav';
import { Btn, C, Card, Field, Row, T, money, num } from '../ui';
import { sync } from '../sync';

export default function Charge({ nav, cart, id }: { nav: Nav; cart: Cart; id: string }) {
  const bill = cart.list.find((b) => b.id === id)?.lines ?? [];
  // items saved without a price: the price they sold for is typed here
  const [typed, setTyped] = useState<Record<string, string>>({});
  const unpriced = bill.filter((l) => !l.min);
  const lines = bill.map((l) => (l.min ? l : { ...l, ask: num(typed[l.itemId] ?? ''), min: num(typed[l.itemId] ?? '') }));
  const missing = lines.some((l) => !l.min);
  const t = totals(lines);
  const [price, setPrice] = useState<'ask' | 'min' | 'other'>('ask');
  const [otherPrice, setOtherPrice] = useState('');
  const [got, setGot] = useState<number | 'exact' | 'other'>('exact');
  const [otherGot, setOtherGot] = useState('');
  const [change, setChange] = useState<Sale['change']>('returned');
  const saved = useRef(false);

  const agreed = price === 'ask' ? t.ask : price === 'min' ? t.min : num(otherPrice);
  const received = got === 'exact' ? agreed : got === 'other' ? num(otherGot) : got;
  const back = received - agreed;
  const priceOk = lines.length > 0 && !missing && agreed >= t.min && agreed > 0;

  const done = (method: Sale['method']) => {
    if (saved.current) return; // a double tap must not record the sale twice
    saved.current = true;
    saveSale({ id: newId(), at: Date.now(), lines, agreed, method, received: method === 'cash' ? received : agreed, change: method === 'cash' && back > 0 ? change : 'returned' });
    cart.drop(id);
    nav.home();
    sync();
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 12 }}>
      <Row style={{ justifyContent: 'space-between' }}><T size={26} bold>Charge</T><Btn label="Back" onPress={nav.back} /></Row>
      <Card style={{ paddingVertical: 8 }}>
        {bill.map((l) => (
          <Row key={l.itemId} style={{ justifyContent: 'space-between' }}>
            <T>{l.name} × {l.qty}</T>
            <Pressable accessibilityRole="button" accessibilityLabel={`Remove one ${l.name}`} onPress={() => cart.removeOne(id, l.itemId)} style={{ padding: 12 }}><T size={22} bold color={C.red}>−</T></Pressable>
          </Row>
        ))}
      </Card>
      {unpriced.map((l) => (
        <Row key={l.itemId}>
          <Field label={`Price of one ${l.name}`} keyboardType="number-pad" value={typed[l.itemId] ?? ''} onChangeText={(v) => setTyped({ ...typed, [l.itemId]: v })} />
        </Row>
      ))}
      <T size={14} color={C.muted}>Agreed price</T>
      <Row>
        <Btn style={{ flex: 1 }} kind={price === 'ask' ? 'on' : 'plain'} label={`${money(t.ask)} asked`} onPress={() => setPrice('ask')} />
        <Btn style={{ flex: 1 }} kind={price === 'min' ? 'on' : 'plain'} label={`${money(t.min)} min`} onPress={() => setPrice('min')} />
        <Btn kind={price === 'other' ? 'on' : 'plain'} label="Other" onPress={() => setPrice('other')} />
      </Row>
      {price === 'other' && <Row><Field label="Price" keyboardType="number-pad" value={otherPrice} onChangeText={setOtherPrice} /></Row>}
      {!priceOk && lines.length > 0 && <T color={C.red}>{missing ? 'Enter the missing price.' : `The price cannot be below ${money(t.min)}.`}</T>}
      <T size={14} color={C.muted}>Money received (cash)</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {(['exact', 100, 200, 500, 1000, 'other'] as const).map((v) => (
          <Btn key={v} kind={got === v ? 'on' : 'plain'} label={v === 'exact' ? 'Exact' : v === 'other' ? 'Other' : String(v)} onPress={() => setGot(v)} />
        ))}
      </View>
      {got === 'other' && <Row><Field label="Received" keyboardType="number-pad" value={otherGot} onChangeText={setOtherGot} /></Row>}
      <Card style={{ alignItems: 'center' }}>
        <T size={14} color={C.muted}>{back < 0 ? 'Still needed' : 'Give back'}</T>
        <T size={56} bold color={back < 0 ? C.red : C.ink}>{money(Math.abs(back))}</T>
      </Card>
      {back > 0 && (
        <Row>
          <Btn style={{ flex: 1 }} kind={change === 'left' ? 'on' : 'plain'} label="Left it for us" onPress={() => setChange(change === 'left' ? 'returned' : 'left')} />
          <Btn style={{ flex: 1 }} kind={change === 'forgot' ? 'on' : 'plain'} label="Forgot it" onPress={() => setChange(change === 'forgot' ? 'returned' : 'forgot')} />
        </Row>
      )}
      <Btn kind="main" label="Done · Cash" disabled={!priceOk || back < 0} onPress={() => done('cash')} />
      <Btn label="Done · Telebirr" disabled={!priceOk} onPress={() => done('telebirr')} />
    </ScrollView>
  );
}
