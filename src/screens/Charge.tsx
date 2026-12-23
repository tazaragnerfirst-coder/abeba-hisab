import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, View } from 'react-native';
import { items, newId, saveSale, settings, useData } from '../db';
import { SlideButton } from '../slide';
import { Sale, askPrice, cashOptions, dayAt, lineOf, shortDay, totals } from '../logic';
import { Cart, Nav } from '../nav';
import { Btn, C, Card, Field, Num, Round, Row, Sheet, T, confirm, money, num } from '../ui';
import { sync } from '../sync';
import { PageHead } from '../wallet';

export default function Charge({ nav, cart, id }: { nav: Nav; cart: Cart; id: string }) {
  useData();
  const [adding, setAdding] = useState(false);
  const { markup } = settings();
  // everything that can still join this bill before it is paid
  const choices = items().filter((i) => i.kind === 'shower' || i.kind === 'extra' ? i.price > 0 : i.kind !== 'asset')
    .sort((a, b) => ['shower', 'extra', 'flower', 'pot', 'supply'].indexOf(a.kind) - ['shower', 'extra', 'flower', 'pot', 'supply'].indexOf(b.kind) || a.name.localeCompare(b.name));
  const bill = cart.list.find((b) => b.id === id)?.lines ?? [];
  // items saved without a price: the price they sold for is typed here
  const [typed, setTyped] = useState<Record<string, string>>({});
  const unpriced = bill.filter((l) => !l.min);
  // a price changed for this sale only, and a note for the line
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const lines = bill.map((l) => {
    let x = l.min ? l : { ...l, ask: num(typed[l.itemId] ?? ''), min: num(typed[l.itemId] ?? '') };
    const p = num(edits[l.itemId] ?? '');
    if (l.min && p > 0 && p !== l.ask) x = { ...x, ask: p, min: p, was: l.ask };
    const note = (notes[l.itemId] ?? '').trim();
    return note ? { ...x, note } : x;
  });
  // which day the sale belongs to: today, or a day in the past (same clock time as now)
  const [when, setWhen] = useState(false);
  const [ago, setAgo] = useState(0);
  const past = ago > 0 ? dayAt(ago) : null;
  const missing = lines.some((l) => !l.min);
  const t = totals(lines);
  const [price, setPrice] = useState<'ask' | 'min' | 'other'>('ask');
  const [otherPrice, setOtherPrice] = useState('');
  const [got, setGot] = useState<number | 'exact' | 'other'>('exact');
  const [otherGot, setOtherGot] = useState('');
  const [change, setChange] = useState<Sale['change']>('returned');
  const [paidIn, setPaidIn] = useState(''); // what arrived by transfer; empty = the agreed price
  const [way, setWay] = useState<'cash' | 'bank' | 'telebirr' | 'credit'>('cash');
  const [paid, setPaid] = useState<number | null>(null); // set when the sale is saved: shows the tick for a moment
  const saved = useRef(false);

  const agreed = price === 'ask' ? t.ask : price === 'min' ? t.min : num(otherPrice);
  const options = cashOptions(agreed);
  const picked = typeof got === 'number' && !options.includes(got) ? 'exact' : got; // the bill changed
  const received = picked === 'exact' ? agreed : picked === 'other' ? num(otherGot) : picked;
  const back = received - agreed;
  const over = paidIn.trim() ? Math.max(0, num(paidIn) - agreed) : 0; // sent by transfer above the price
  const priceOk = lines.length > 0 && !missing && agreed > 0;

  const tag = cart.list.find((b) => b.id === id)?.tag ?? '';
  // a short payment can be recorded only after the received amount is typed
  const canShort = priceOk && back < 0 && picked === 'other' && otherGot.trim() !== '';

  const needName = way === 'credit' && !tag.trim();
  const credit = () => {
    if (saved.current || needName) return;
    saved.current = true;
    saveSale({ id: newId(), at: past ?? Date.now(), lines, agreed, method: 'cash', received: 0, change: 'returned', short: agreed, credit: true, tag: tag.trim() });
    sync();
    setPaid(agreed);
    setTimeout(() => { cart.drop(id); nav.home(); }, 1000);
  };

  const done = (method: Sale['method'], short = 0) => {
    if (saved.current) return; // a double tap must not record the sale twice
    saved.current = true;
    saveSale({ id: newId(), at: past ?? Date.now(), lines, agreed, method, received: method === 'cash' ? received : paidIn.trim() ? num(paidIn) : agreed, change: method === 'cash' ? (back > 0 ? change : 'returned') : over > 0 ? change : 'returned', short: short || undefined, tag: tag.trim() || undefined });
    sync();
    setPaid(agreed);
    setTimeout(() => { cart.drop(id); nav.home(); }, 1000);
  };

  if (paid !== null) return <Done amount={paid} />;
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 12 }}>
      <PageHead title="Charge" onBack={nav.back} />
      {bill.length > 0 && <Row><Field label={way === 'credit' ? 'Who is it? (needed for credit)' : 'Who is it? (optional)'} placeholder="Red shirt" value={tag} onChangeText={(v) => cart.setTag(id, v)} maxLength={30} /></Row>}
      <Pressable accessibilityRole="button" onPress={() => setWhen(!when)}>
        <Card style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12 }}>
          <T color={C.muted}>When</T>
          <T bold>{ago === 0 ? 'Today' : ago === 1 ? 'Yesterday' : shortDay(dayAt(ago))} ✎</T>
        </Card>
      </Pressable>
      {when && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }} style={{ flexGrow: 0, marginHorizontal: -20 }}>
          {Array.from({ length: 14 }, (_, d) => (
            <Btn key={d} kind={ago === d ? 'on' : 'plain'} label={d === 0 ? 'Today' : d === 1 ? 'Yesterday' : shortDay(dayAt(d))} onPress={() => { setAgo(d); setWhen(false); }} style={{ paddingHorizontal: 18 }} />
          ))}
        </ScrollView>
      )}
      <Card style={{ paddingVertical: 10, paddingHorizontal: 14, gap: 8 }}>
        {bill.map((l, n) => (
          <View key={l.itemId}>
            <Row style={{ gap: 8 }}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Edit price of ${l.name}`} onPress={() => setEditing(editing === l.itemId ? null : l.itemId)} style={{ flex: 1 }}>
                <T bold>{l.name}</T>
                <T size={13} color={C.muted}>{l.qty} × {lines[n].ask ? money(lines[n].ask) : '?'} ✎{lines[n].note ? ` · ${lines[n].note}` : ''}</T>
                {lines[n].was !== undefined && lines[n].ask < l.min && <T size={12} color={C.red}>Below minimum ({money(l.min)})</T>}
              </Pressable>
              <T size={16} bold>{lines[n].ask ? money(lines[n].ask * l.qty) : '?'}</T>
              <Round sign="−" label={`Remove one ${l.name}`} onPress={() => cart.removeOne(id, l.itemId)} />
              <Round sign="+" label={`Add one ${l.name}`} onPress={() => cart.addTo(id, [{ ...l, qty: 1 }])} />
            </Row>
            {editing === l.itemId && (
              <View style={{ gap: 8, paddingVertical: 8 }}>
                {l.min > 0 && <Row><Field label="Price of one, this sale only" keyboardType="number-pad" value={edits[l.itemId] ?? String(l.ask)} onChangeText={(v) => setEdits({ ...edits, [l.itemId]: v })} /></Row>}
                <Row><Field label="Note (optional)" value={notes[l.itemId] ?? ''} onChangeText={(v) => setNotes({ ...notes, [l.itemId]: v })} maxLength={60} /></Row>
                <Row>
                  {l.min > 0 && <Btn style={{ flex: 1 }} label="Original price" onPress={() => setEdits((e) => { const { [l.itemId]: _, ...rest } = e; return rest; })} />}
                  <Btn style={{ flex: 1 }} kind="on" label="Done" onPress={() => setEditing(null)} />
                </Row>
              </View>
            )}
          </View>
        ))}
        {bill.length > 0 && <Btn label="+ Add item" onPress={() => setAdding(true)} style={{ minHeight: 44, backgroundColor: '#FFF1E2', borderColor: '#FFF1E2' }} />}
      </Card>
      {adding && (
        <Sheet close={() => setAdding(false)}>
          <T size={24} bold>Add item</T>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8 }}>
            {choices.map((i) => {
              const have = bill.find((l) => l.itemId === i.id)?.qty;
              return (
                <Pressable key={i.id} accessibilityRole="button" onPress={() => cart.addTo(id, [lineOf(i, markup)])}>
                  <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 }}>
                    <View style={{ flex: 1 }}><T bold>{i.name}</T><T size={13} color={C.muted}>{i.price ? `${money(askPrice(i, markup))} birr` : 'No price'}</T></View>
                    {have ? <T bold color={C.orangeText}>× {have}</T> : null}
                    <T size={22}>+</T>
                  </Card>
                </Pressable>
              );
            })}
          </ScrollView>
          <Btn kind="on" label="Done" onPress={() => setAdding(false)} />
        </Sheet>
      )}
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
      {missing && lines.length > 0 && <T color={C.red}>Enter the missing price.</T>}
      {!missing && agreed > 0 && agreed < t.min && <T color={C.muted}>Below minimum ({money(t.min)})</T>}
      <Row style={{ backgroundColor: '#E4E4E9', borderRadius: 16, padding: 3 }}>
        {(['cash', 'bank', 'telebirr', 'credit'] as const).map((w) => (
          <Pressable key={w} accessibilityRole="button" onPress={() => { setWay(w); setChange('returned'); }} style={{ flex: 1, alignItems: 'center', paddingVertical: 11, borderRadius: 13, backgroundColor: way === w ? '#FFFFFF' : 'transparent', ...(way === w ? { elevation: 2 } : null) }}>
            <T bold={way === w} color={way === w ? C.ink : C.muted}>{w === 'cash' ? 'Cash' : w === 'bank' ? 'Bank' : w === 'telebirr' ? 'Telebirr' : 'Credit'}</T>
          </Pressable>
        ))}
      </Row>
      {way === 'cash' && (
      <>
      <T size={14} color={C.muted}>Money received (cash)</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {(['exact', ...options, 'other'] as const).map((v) => (
          <Btn key={v} kind={picked === v ? 'on' : 'plain'} label={v === 'exact' ? `${money(agreed)} exact` : v === 'other' ? 'Other' : money(v)} onPress={() => setGot(v)} style={{ flexGrow: 1, flexBasis: '30%', paddingHorizontal: 6 }} />
        ))}
      </View>
      {picked === 'other' && <Row><Field label="Received" keyboardType="number-pad" value={otherGot} onChangeText={setOtherGot} /></Row>}
      <Card style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 }}>
        <T size={14} color={C.muted}>{back < 0 ? 'Still needed' : 'Give back'}</T>
        <Num value={Math.abs(back)} size={40} bold color={back < 0 ? C.red : C.ink} />
      </Card>
      {back > 0 && (
        <Row>
          <Btn style={{ flex: 1 }} kind={change === 'left' ? 'on' : 'plain'} label="Left it for us" onPress={() => setChange(change === 'left' ? 'returned' : 'left')} />
          <Btn style={{ flex: 1 }} kind={change === 'forgot' ? 'on' : 'plain'} label="Forgot it" onPress={() => setChange(change === 'forgot' ? 'returned' : 'forgot')} />
        </Row>
      )}
      {canShort && <Btn kind="on" label={`Accept as short · ${money(-back)}`} onPress={() => confirm(`Record ${money(-back)} birr as not paid?`, () => done('cash', -back))} />}
      <SlideButton label="Slide: Done · Cash" color={C.orange} disabled={!priceOk || back < 0} onDone={() => done('cash')} />
      </>
      )}
      {way === 'credit' && (
      <>
      <Card style={{ gap: 4 }}>
        <T bold>Pay later (ዱቤ)</T>
        <T size={14} color={C.muted}>The customer takes it now and pays later, all at once or in parts. No cash comes in today.</T>
        {needName && <T size={14} bold color={C.red}>Write who it is above.</T>}
      </Card>
      <SlideButton label="Slide: Done · Credit" color={C.ink} disabled={!priceOk || needName} onDone={credit} />
      </>
      )}
      {(way === 'bank' || way === 'telebirr') && (
      <>
      <Row><Field label="Transfer received (only if not the full price)" keyboardType="number-pad" value={paidIn} onChangeText={setPaidIn} placeholder={money(agreed)} /></Row>
      {over > 0 && (
        <>
          <Card style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 }}>
            <T size={14} color={C.muted}>Give back (cash)</T>
            <Num value={over} size={40} bold color={C.ink} />
          </Card>
          <Row>
            <Btn style={{ flex: 1 }} kind={change === 'left' ? 'on' : 'plain'} label="Left it for us" onPress={() => setChange(change === 'left' ? 'returned' : 'left')} />
            <Btn style={{ flex: 1 }} kind={change === 'forgot' ? 'on' : 'plain'} label="Owe it to them" onPress={() => setChange(change === 'forgot' ? 'returned' : 'forgot')} />
          </Row>
        </>
      )}
      <SlideButton label={way === 'bank' ? 'Slide: Done · Bank' : 'Slide: Done · Telebirr'} color={C.ink} disabled={!priceOk} onDone={() => done(way)} />
      </>
      )}
    </ScrollView>
  );
}

/** The tick that grows and settles when a sale is saved. */
function Done({ amount }: { amount: number }) {
  const grow = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(grow, { toValue: 1, duration: 450, easing: Easing.out(Easing.back(1.8)), useNativeDriver: true }).start(); }, [grow]);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
      <Animated.View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: '#1E7A4C', alignItems: 'center', justifyContent: 'center', opacity: grow, transform: [{ scale: grow }] }}>
        <T size={52} bold color="#FFFFFF">✓</T>
      </Animated.View>
      <Animated.View style={{ opacity: grow }}><T size={28} bold>+ {money(amount)} birr</T></Animated.View>
    </View>
  );
}
