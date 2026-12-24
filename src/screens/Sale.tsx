import { useDeferredValue, useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';
import Calculator from '../calculator';
import { getMeta, items, setMeta, settings, useData } from '../db';
import { Item, Line, askPrice, dateText, describe, lineOf as toLine, totals } from '../logic';
import { Cart, Nav } from '../nav';
import { Tabs } from '../slide';
import { Btn, C, Card, Icon, NoteButton, Num, Round, Row, SearchBox, Sheet, T, confirm, money } from '../ui';
import { PageHead } from '../wallet';

const STEP = { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' } as const;

export default function Sale({ nav, cart, showerAsk }: { nav: Nav; cart: Cart; showerAsk?: number }) {
  useData();
  const [tab, setTab] = useState<'flower' | 'pot' | 'supply'>('flower');
  const [q, setQ] = useState('');
  const [sheet, setSheet] = useState<'shower' | 'extras' | 'bills' | null>(null);
  const [dense, setDense] = useState(getMeta('dense') === '1'); // one item per row, so more fit on the screen
  const [fresh, setFresh] = useState(false); // "New customer" chosen, nothing tapped yet
  const all = items();
  const { markup } = settings();
  const wash = all.find((i) => i.id === 'shower')!;
  // the Shower button on Home opens this page with the shower box already up (this page stays mounted, so watch for a new request)
  const handled = useRef(0);
  useEffect(() => {
    if (!showerAsk || showerAsk === handled.current) return;
    handled.current = showerAsk;
    if (wash.price) setSheet('shower'); else nav.go({ name: 'item', kind: 'shower', id: 'shower' });
  }, [showerAsk]);
  const search = q.trim().toLowerCase();
  // while searching, look through flowers, pots and supplies together
  // the white marker moves at once; the cards below follow a moment later
  const shownTab = useDeferredValue(tab);
  const list = all.filter((i) => (search ? (i.kind === 'flower' || i.kind === 'pot' || i.kind === 'supply') && i.name.toLowerCase().includes(search) : i.kind === shownTab)).sort((a, b) => b.sold - a.sold || a.name.localeCompare(b.name));
  const current = cart.list.find((b) => b.id === cart.active);
  const inCart = (id: string) => current?.lines.find((l) => l.itemId === id)?.qty ?? 0;
  // the bottom bar shows the bill being filled, otherwise the latest one
  const shown = fresh ? undefined : current ?? cart.list[cart.list.length - 1];
  const extras = all.filter((i) => i.kind === 'extra' && i.price > 0);
  const add = (lines: Line[], own?: boolean) => { setFresh(false); cart.add(lines, own); };
  const amount = (lines: Line[]) => (lines.some((l) => !l.min) ? '?' : money(totals(lines).ask));
  const charge = (id: string) => { setSheet(null); nav.go({ name: 'charge', id }); };
  const close = () => setSheet(null);
  const price = (i: Item) => (i.price ? money(askPrice(i, markup)) : 'No price');

  return (
    <View style={{ flex: 1 }}>
      <View style={{ marginBottom: 12 }}><PageHead flush={0} title="New sale" sub={dateText(Date.now()).replace(/^[^,]+, /, '')} onBack={nav.back} right={<Row><Calculator /><NoteButton onPress={() => nav.go({ name: 'notes' })} /></Row>} /></View>
      <Row style={{ marginHorizontal: 20, alignItems: 'stretch' }}>
        <Pressable accessibilityRole="button" onPress={() => (wash.price ? setSheet('shower') : nav.go({ name: 'item', kind: 'shower', id: 'shower' }))} style={{ flex: 1 }}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 }}>
            <Icon name="drop" />
            <View style={{ flex: 1 }}>
              <T size={17} bold>Shower</T>
              <T size={14} color={C.muted}>{wash.price ? `${money(wash.price)} birr` : 'Tap to set the price'}</T>
            </View>
            <Icon name="plus" size={22} />
          </Card>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => (extras.length ? setSheet('extras') : nav.go({ name: 'list', kind: 'extra' }))}>
          <Card style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 16 }}>
            <T size={14} bold>Extras</T>
          </Card>
        </Pressable>
      </Row>
      <View style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: 6, gap: 8, backgroundColor: C.bg, zIndex: 1 }}>
        <Row style={{ gap: 8 }}>
          <View style={{ flex: 1 }}><SearchBox value={q} onChange={setQ} /></View>
          <Pressable accessibilityRole="button" accessibilityLabel={dense ? 'Show big cards' : 'Show a compact list'} onPress={() => { setDense(!dense); setMeta('dense', dense ? '0' : '1'); }} style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
            {dense ? <><View style={{ flexDirection: 'row', gap: 4 }}><View style={{ width: 11, height: 11, borderRadius: 3, backgroundColor: C.ink }} /><View style={{ width: 11, height: 11, borderRadius: 3, backgroundColor: C.ink }} /></View><View style={{ flexDirection: 'row', gap: 4 }}><View style={{ width: 11, height: 11, borderRadius: 3, backgroundColor: C.ink }} /><View style={{ width: 11, height: 11, borderRadius: 3, backgroundColor: C.ink }} /></View></> : <>{[0, 1, 2].map((n) => <View key={n} style={{ width: 22, height: 4, borderRadius: 2, backgroundColor: C.ink }} />)}</>}
          </Pressable>
        </Row>
        {!search && <Tabs options={[['flower', 'Flowers'], ['pot', 'Pots'], ['supply', 'Supplies']] as const} value={tab} onChange={setTab} />}
      </View>
      <ScrollView contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 14, paddingBottom: 12 }}>
        {list.length === 0 && (search
          ? <T color={C.muted} style={{ margin: 12 }}>Nothing found</T>
          : <Btn label={tab === 'flower' ? 'Add your first flower' : tab === 'pot' ? 'Add your first pot' : 'Add your first supply'} onPress={() => nav.go({ name: 'item', kind: tab })} style={{ margin: 6, flex: 1 }} />)}
        {list.map((i) => dense ? (
          <Pressable key={i.id} accessibilityRole="button" accessibilityLabel={`Add ${i.name}`} onPress={() => add([toLine(i, markup)])} onLongPress={() => nav.go({ name: 'item', kind: i.kind, id: i.id })} style={{ width: '100%', paddingHorizontal: 6, paddingVertical: 4 }}>
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, backgroundColor: C.soft, borderWidth: 2, borderColor: inCart(i.id) ? C.orange : C.soft }}>
              {i.photo ? <Image source={{ uri: i.photo }} style={{ width: 48, height: 48, borderRadius: 14 }} /> : <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: '#E8E8EC' }} />}
              <View style={{ flex: 1 }}>
                <T bold lines={1}>{i.name}</T>
                <T size={12} color={i.qty <= 0 ? C.red : C.muted}>{i.qty} left</T>
              </View>
              {inCart(i.id) > 0 && <T bold color={C.orangeText}>x{inCart(i.id)}</T>}
              <T size={20} bold>{price(i)}</T>
            </Card>
          </Pressable>
        ) : (
          <View key={i.id} style={{ width: '50%', padding: 6 }}>
            {/* tapping the card adds one; holding it edits the item */}
            <Pressable accessibilityRole="button" accessibilityLabel={`Add ${i.name}`} onPress={() => add([toLine(i, markup)])} onLongPress={() => nav.go({ name: 'item', kind: i.kind, id: i.id })} style={({ pressed }) => pressed && { opacity: 0.8 }}>
              <Card style={{ padding: 8, gap: 6, backgroundColor: C.soft, borderWidth: 2, borderColor: inCart(i.id) ? C.orange : C.soft }}>
                {i.photo
                  ? <Image source={{ uri: i.photo }} style={{ width: '100%', height: 128, borderRadius: 22 }} />
                  : <View style={{ width: '100%', height: 128, borderRadius: 22, backgroundColor: '#E8E8EC', alignItems: 'center', justifyContent: 'center' }}><T size={13} color={C.muted}>No photo</T></View>}
                <View style={{ paddingHorizontal: 8 }}>
                  <Row style={{ justifyContent: 'space-between', gap: 4 }}>
                    <T color={C.muted} lines={1} style={{ flexShrink: 1 }}>{i.name}</T>
                    <T size={12} color={i.qty <= 0 ? C.red : C.muted}>{i.qty} left</T>
                  </Row>
                  <Row style={{ justifyContent: 'space-between', alignItems: 'baseline', gap: 4 }}>
                    <T size={i.price ? 24 : 18} bold>{price(i)}</T>
                    {i.price > 0 && <T size={13} color={C.muted}>min {money(i.price)}</T>}
                  </Row>
                  {i.unit ? <T size={12} color={C.muted} lines={1}>{i.unit}</T> : null}
                </View>
                {inCart(i.id) > 0 && (
                  <Row style={{ justifyContent: 'space-between', backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 24, height: 48 }}>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Remove one ${i.name}`} onPress={() => cart.removeOne(current!.id, i.id)} style={STEP}><T size={24}>−</T></Pressable>
                    <T size={20} bold>{inCart(i.id)}</T>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Add one more ${i.name}`} onPress={() => add([toLine(i, markup)])} style={STEP}><T size={24}>+</T></Pressable>
                  </Row>
                )}
              </Card>
            </Pressable>
          </View>
        ))}
      </ScrollView>
      {cart.list.length > 0 && (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginTop: 4, padding: 8, borderRadius: 34 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Show all bills" onPress={() => setSheet('bills')} style={{ flex: 1, paddingHorizontal: 12, minHeight: 54, justifyContent: 'center' }}>
            <T size={shown ? 24 : 17} bold>{shown ? (shown.lines.some((l) => !l.min) ? '? birr' : <><Num value={totals(shown.lines).ask} size={24} bold /> birr</>) : 'New customer'}</T>
            <T size={13} color={C.muted} lines={1}>{shown ? `${shown.tag || `Bill ${cart.list.indexOf(shown) + 1} of ${cart.list.length}`} ▴ ${describe(shown.lines)}` : `Tap an item · ${cart.list.length} open ▴`}</T>
          </Pressable>
          {shown && <Btn kind="main" label="Charge" onPress={() => charge(shown.id)} style={{ paddingHorizontal: 26 }} />}
        </Card>
      )}
      {sheet === 'shower' && <Shower wash={wash} extras={extras} close={close} add={(lines) => add(lines, true)} />}
      {sheet === 'extras' && <Extras extras={extras} close={close} add={(lines) => add(lines, true)} />}
      {sheet === 'bills' && cart.list.length > 0 && (
        <Sheet close={close}>
          <Row style={{ justifyContent: 'space-between' }}><T size={20} bold>Open bills ({cart.list.length})</T><Btn label="Close" onPress={close} style={{ minHeight: 44 }} /></Row>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8 }}>
            {cart.list.map((b, n) => (
              <Card key={b.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderWidth: 2, borderColor: b.id === shown?.id ? C.ink : C.card }}>
                <Pressable accessibilityRole="button" accessibilityLabel={`Add items to bill ${n + 1}`} onPress={() => { setFresh(false); cart.select(b.id); close(); }} style={{ flex: 1, paddingHorizontal: 6, minHeight: 48 }}>
                  <T size={13} color={C.muted}>{b.tag || `Bill ${n + 1}`} · {describe(b.lines)}</T>
                  <T size={22} bold>{amount(b.lines)}</T>
                </Pressable>
                <Btn label="✕" onPress={() => cart.discard(b.id)} style={{ minHeight: 44 }} />
                <Btn kind="main" label="Charge" onPress={() => charge(b.id)} style={{ minHeight: 48 }} />
              </Card>
            ))}
          </ScrollView>
          <T size={13} color={C.muted}>Tap a bill to add items to it.</T>
          <Btn label="+ New customer" onPress={() => { setFresh(true); cart.select(null); close(); }} />
        </Sheet>
      )}
    </View>
  );
}

/** Things bought without taking a shower, e.g. a body scrubber after paying. */
function Extras({ extras, close, add }: { extras: Item[]; close: () => void; add: (l: Line[]) => void }) {
  const [qty, setQty] = useState<Record<string, number>>({});
  const lines = extras.filter((e) => qty[e.id] > 0).map((e) => toLine(e, 0, qty[e.id]));
  const step = (id: string, by: number) => setQty((q) => ({ ...q, [id]: Math.max(0, (q[id] ?? 0) + by) }));
  return (
    <Sheet close={close}>
      <T size={24} bold>Extras</T>
      <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8 }}>
        {extras.map((e) => (
          <Card key={e.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, paddingLeft: 16 }}>
            <View style={{ flex: 1 }}><T bold>{e.name}</T><T size={13} color={C.muted}>{money(e.price)} birr</T></View>
            <Round sign="−" label={`Remove one ${e.name}`} onPress={() => step(e.id, -1)} />
            <T size={18} bold style={{ minWidth: 24, textAlign: 'center' }}>{qty[e.id] ?? 0}</T>
            <Round sign="+" label={`Add one ${e.name}`} onPress={() => step(e.id, 1)} />
          </Card>
        ))}
      </ScrollView>
      <Btn kind="main" disabled={!lines.length} label={`Add · ${money(totals(lines).ask)} birr`} onPress={() => { add(lines); close(); }} />
    </Sheet>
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
    <Sheet close={close}>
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
    </Sheet>
  );
}
