import { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, View } from 'react-native';
import Calculator from '../calculator';
import { items, settings, useData } from '../db';
import { Item, Line, askPrice, dateText, describe, totals } from '../logic';
import { Cart, Nav } from '../nav';
import { Btn, C, Card, Icon, NoteButton, Row, T, confirm, money } from '../ui';

const toLine = (i: Item, markup: number, qty = 1): Line => ({ itemId: i.id, name: i.name, qty, ask: askPrice(i, markup), min: i.price });

export default function Sale({ nav, cart }: { nav: Nav; cart: Cart }) {
  useData();
  const [tab, setTab] = useState<'flower' | 'supply'>('flower');
  const [shower, setShower] = useState(false);
  const all = items();
  const { markup } = settings();
  const wash = all.find((i) => i.id === 'shower')!;
  const list = all.filter((i) => i.kind === tab).sort((a, b) => b.sold - a.sold || a.name.localeCompare(b.name));
  const current = cart.list.find((b) => b.id === cart.active);
  const inCart = (id: string) => current?.lines.find((l) => l.itemId === id)?.qty ?? 0;

  return (
    <View style={{ flex: 1 }}>
      <Row style={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: 12, justifyContent: 'space-between' }}>
        <View>
          <T size={14} color={C.muted}>{dateText(Date.now())}</T>
          <T size={26} bold>New sale</T>
        </View>
        <Row><Calculator /><NoteButton onPress={() => nav.go({ name: 'notes' })} /></Row>
      </Row>
      <Pressable accessibilityRole="button" onPress={() => (wash.price ? setShower(true) : nav.go({ name: 'item', kind: 'shower', id: 'shower' }))} style={{ marginHorizontal: 20 }}>
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 }}>
          <Icon name="drop" />
          <View style={{ flex: 1 }}>
            <T size={17} bold>Shower</T>
            <T size={14} color={C.muted}>{wash.price ? `${money(wash.price)} birr` : 'Tap to set the price'}</T>
          </View>
          <Icon name="plus" size={22} />
        </Card>
      </Pressable>
      <Row style={{ paddingHorizontal: 24, gap: 24 }}>
        {(['flower', 'supply'] as const).map((k) => (
          <Pressable key={k} accessibilityRole="tab" onPress={() => setTab(k)} style={{ paddingVertical: 14 }}>
            <T size={16} bold={tab === k} color={tab === k ? C.orangeText : C.muted}>{k === 'flower' ? 'Flowers' : 'Supplies'}</T>
          </Pressable>
        ))}
      </Row>
      <ScrollView contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 14, paddingBottom: 12 }}>
        {list.length === 0 && <Btn label={tab === 'flower' ? 'Add your first flower' : 'Add your first supply'} onPress={() => nav.go({ name: 'item', kind: tab })} style={{ margin: 6, flex: 1 }} />}
        {list.map((i) => (
          <View key={i.id} style={{ width: '50%', padding: 6 }}>
            <Pressable accessibilityRole="button" onPress={() => cart.add([toLine(i, markup)])} onLongPress={() => nav.go({ name: 'item', kind: i.kind, id: i.id })}>
              <Card style={{ padding: 8, borderWidth: 2, borderColor: inCart(i.id) ? C.orange : C.card }}>
                {(i.photo
                  ? <Image source={{ uri: i.photo }} style={{ width: '100%', aspectRatio: 1, borderRadius: 22 }} />
                  : <View style={{ width: '100%', aspectRatio: 1, borderRadius: 22, backgroundColor: '#E8E8EC', alignItems: 'center', justifyContent: 'center' }}><T color={C.muted}>No photo</T></View>)}
                <View style={{ paddingHorizontal: 8, paddingTop: 6 }}>
                  <T color={C.muted}>{i.name}</T>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <T size={i.price ? 24 : 18} bold>{i.price ? money(askPrice(i, markup)) : 'No price'}</T>
                    {i.price > 0 && <T size={13} color={C.muted}>min {money(i.price)}</T>}
                  </Row>
                  <T size={12} color={i.qty <= 0 ? C.red : C.muted}>{i.qty} left{i.unit ? ` · ${i.unit}` : ''}</T>
                  {inCart(i.id) > 0 && (
                    <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
                      <Btn label="−" onPress={() => cart.removeOne(current!.id, i.id)} style={{ minHeight: 44, minWidth: 48 }} />
                      <T size={20} bold>{inCart(i.id)}</T>
                      <Btn label="+" onPress={() => cart.add([toLine(i, markup)])} style={{ minHeight: 44, minWidth: 48 }} />
                    </Row>
                  )}
                </View>
              </Card>
            </Pressable>
          </View>
        ))}
      </ScrollView>
      {cart.list.length > 0 && (
        <View style={{ maxHeight: 210, paddingHorizontal: 20, gap: 6 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T size={14} bold>Open bills ({cart.list.length})</T>
            <Btn label="+ New customer" kind={cart.active ? 'plain' : 'on'} onPress={() => cart.select(null)} style={{ minHeight: 40 }} />
          </Row>
          <ScrollView contentContainerStyle={{ gap: 6, paddingBottom: 4 }}>
            {[...cart.list].reverse().map((b) => (
              <Card key={b.id} style={{ padding: 10, paddingLeft: 14, borderWidth: 2, borderColor: b.id === cart.active ? C.orange : C.card, gap: 6 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T size={13} color={C.muted} style={{ flex: 1 }}>{describe(b.lines)}</T>
                  <T size={20} bold>{b.lines.some((l) => !l.min) ? '?' : money(totals(b.lines).ask)}</T>
                </Row>
                <Row>
                  <Btn label="✕" onPress={() => confirm('Remove this bill?', () => cart.drop(b.id))} style={{ minHeight: 42 }} />
                  <Btn label={b.id === cart.active ? 'Adding here' : 'Add here'} kind={b.id === cart.active ? 'on' : 'plain'} onPress={() => cart.select(b.id)} style={{ minHeight: 42, flex: 1 }} />
                  <Btn label="Charge" kind="main" onPress={() => nav.go({ name: 'charge', id: b.id })} style={{ minHeight: 42, flex: 1 }} />
                </Row>
              </Card>
            ))}
          </ScrollView>
        </View>
      )}
      {shower && <Shower wash={wash} extras={all.filter((i) => i.kind === 'extra' && i.price > 0)} close={() => setShower(false)} add={(lines) => cart.add(lines, true)} />}
    </View>
  );
}

/** One customer may pay for several people; each person has their own extras. */
function Shower({ wash, extras, close, add }: { wash: Item; extras: Item[]; close: () => void; add: (l: Line[]) => void }) {
  const [people, setPeople] = useState<string[][]>([[]]);
  const cost = (p: string[]) => wash.price + extras.filter((e) => p.includes(e.id)).reduce((s, e) => s + e.price, 0);
  const total = people.reduce((s, p) => s + cost(p), 0);
  const toggle = (n: number, id: string) => setPeople(people.map((p, i) => (i !== n ? p : p.includes(id) ? p.filter((x) => x !== id) : [...p, id])));
  const done = () => {
    const lines = [toLine(wash, 0, people.length)];
    for (const e of extras) {
      const qty = people.filter((p) => p.includes(e.id)).length;
      if (qty) lines.push(toLine(e, 0, qty));
    }
    add(lines);
    close();
  };
  return (
    <Modal transparent animationType="slide" onRequestClose={close}>
      <Pressable accessibilityLabel="Close" style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }} onPress={close} />
      <View style={{ maxHeight: '80%', backgroundColor: C.bg, borderTopLeftRadius: 34, borderTopRightRadius: 34, padding: 20, gap: 12 }}>
        <Row style={{ justifyContent: 'space-between' }}><T size={24} bold>Shower</T><T>{money(wash.price)} per person</T></Row>
        <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 10 }}>
          {people.map((p, n) => (
            <Card key={n} style={{ padding: 14, gap: 10 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T bold>Person {n + 1} · {money(cost(p))}</T>
                {people.length > 1 && <Pressable accessibilityRole="button" onPress={() => setPeople(people.filter((_, i) => i !== n))} style={{ padding: 8 }}><T color={C.red}>Remove</T></Pressable>}
              </Row>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {extras.map((e) => <Btn key={e.id} label={`${e.name} +${e.price}`} kind={p.includes(e.id) ? 'on' : 'plain'} onPress={() => toggle(n, e.id)} style={{ minHeight: 46 }} />)}
              </View>
            </Card>
          ))}
        </ScrollView>
        <Btn label="+ Add person" onPress={() => setPeople([...people, []])} />
        <Btn kind="main" label={`Add ${people.length} · ${money(total)} birr`} onPress={done} />
      </View>
    </Modal>
  );
}
