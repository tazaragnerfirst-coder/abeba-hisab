import SyncStrip from '../SyncStrip';
import ClockWarning from '../ClockWarning';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Calculator from '../calculator';
import { all, floatFor, getMeta, givenDays, put, useData } from '../db';
import DayGive from '../DayGive';
import { addPayment, cashByDay, change, changeOf, dateText, dayKey, describe, figures, howPaid, lastDays, owed as owing, summary, timeText, toGive } from '../logic';
import { Cart, Nav } from '../nav';
import { Cut, Entry, Paper } from '../receipt';
import { dayReport, handover, lowStock, share, sms } from '../report';
import { sync } from '../sync';
import { Btn, C, Card, Field, Icon, Popup, Row, T, confirm, money, num } from '../ui';
import { usePill } from '../status';
import { moneyC, Band, ChartCard, Chip, DropMenu, Ico, ItemsBlock, ListRow, Sheet2, SplitPage, StatusPill, Tile, W, WalletTop } from '../wallet';

export default function Today({ nav, cart }: { nav: Nav; cart: Cart }) {
  useData();
  // bills that were started but not charged yet: those with a shower count on Shower, the rest on New sale
  const showerBills = cart.list.filter((b) => b.lines.some((l) => l.itemId === 'shower'));
  const otherBills = cart.list.length - showerBills.length;
  const now = Date.now();
  const key = dayKey(now);
  const sales = all('sales');
  const [part, setPart] = useState<string | null>(null);
  const [partAmt, setPartAmt] = useState('');
  const s = summary(sales, key, floatFor(now));
  const [float, setFloat] = useState<string | null>(null);
  const owed = sales.filter((x) => !x.cancelledAt && x.change === 'forgot' && !x.returnedAt);
  const unpaid = sales.filter((x) => owing(x) > 0);
  const brief = figures(s).filter(([k]) => k.startsWith('Sales') || ['Telebirr', 'Bank', 'Change left by customers', 'Short (not paid)'].includes(k));
  const recent = sales.filter((x) => dayKey(x.at) === key).sort((a, b) => b.at - a.at).slice(0, 3);
  const low = lowStock();
  let open = 0;
  try { open = JSON.parse(getMeta('bills') ?? '').list.length; } catch { /* none yet */ }

  const [menu, setMenu] = useState(false);
  const [hand, setHand] = useState(false);
  const [viaSms, setViaSms] = useState(false);
  const pill = usePill();
  const name = getMeta('name');
  const two = lastDays(sales, 14, now);
  const week = two.slice(7).map((d) => d.total);
  const weekTotal = week.reduce((x, y) => x + y, 0), lastWeek = two.slice(0, 7).reduce((x, y) => x + y.total, 0);
  const tiles: Tile[] = [
    { key: 'notes', label: 'Notes', icon: 'note', bg: '#F7E2A6', fg: '#4A3500', onPress: () => nav.go({ name: 'notes' }) },
    { key: 'calc', label: 'Calculator', icon: 'calc', bg: '#E4E0F2', fg: '#2A2540', wrap: (make) => <Calculator trigger={(show) => make(show)} /> },
    { key: 'manage', label: 'Manage', icon: 'sliders', bg: '#CFE0F0', fg: '#1B2F44', onPress: () => nav.go({ name: 'manage' }) },
    { key: 'stockin', label: 'Stock in', icon: 'stock', bg: '#FBE3C2', fg: '#6B3A00', onPress: () => nav.go({ name: 'stockIn' }) },
    { key: 'count', label: 'Count', icon: 'count', bg: '#DCEBD0', fg: '#1F3A12', onPress: () => nav.go({ name: 'count', tab: 'flower' }) },
    { key: 'damaged', label: 'Damaged', icon: 'warn', bg: '#FBE4E2', fg: '#B3261E', onPress: () => nav.go({ name: 'damaged' }) },
    { key: 'change', label: 'Cash start', icon: 'coin', bg: '#D3E9EC', fg: '#12363B', onPress: () => setFloat(float === null ? String(s.float) : null) },
  ];

  const live = sales.filter((x) => !x.cancelledAt && dayKey(x.at) === key);
  const byWay = (m: string) => live.filter((x) => x.method === m).reduce((a, x) => a + x.agreed, 0);
  const parts = [{ label: 'Cash', amount: byWay('cash'), color: '#8F5FDB' }, { label: 'Bank', amount: byWay('bank'), color: '#DD3A22' }, { label: 'Telebirr', amount: byWay('telebirr'), color: '#FA9433' }];
  return (
    <SplitPage menu={() => setMenu(true)} plus={() => nav.go({ name: 'sale' })} amount={moneyC(s.total)} forceFull={float !== null} top={<>
      <WalletTop hideMenu
        hello={`Hi ${name || 'there'}!`} line="Here are today's sales" amount={s.total} parts={parts} menu={() => setMenu(true)}
        pill={pill.mode ? <StatusPill mode={pill.mode} pct={pill.pct} onPress={pill.press} /> : null}
        chips={<>
          <Chip><View style={{ width: 20, height: 20, borderRadius: 6, backgroundColor: W.dark, alignItems: 'center', justifyContent: 'center' }}><T size={11} bold color="#FFFFFF">Br</T></View><T size={13} bold color={W.soft}>ETB</T></Chip>
          {s.float > 0 && <Chip><T size={13} bold color={W.soft} style={{ marginLeft: 6 }}>Cash start {money(s.float)}</T></Chip>}
        </>}
      />
      <Band left={{ label: 'Shower', icon: 'shower', badge: showerBills.length, onPress: () => nav.go({ name: 'sale', shower: Date.now() }) }} mid={{ label: 'New sale', icon: 'plus', badge: otherBills, onPress: () => nav.go({ name: 'sale' }) }} right={{ label: 'History', icon: 'clock', onPress: () => nav.go({ name: 'history' }) }} />
    </>} overlays={<>
      <DropMenu visible={menu} close={() => setMenu(false)} rows={[{ key: 'handover', title: 'Handover', sub: 'List, day report, SMS', icon: 'send', onPress: () => { setViaSms(false); setHand(true); } }, { key: 'settings', title: 'Settings', sub: 'Shop, backup, alerts', icon: 'gear', onPress: () => nav.go({ name: 'settings' }) }]} />
      <Popup visible={hand} close={() => setHand(false)}>
        <T size={22} bold>{viaSms ? 'Send by SMS' : 'Handover'}</T>
        {(viaSms
          ? [['Handover list', 'As a text message', 'sms', () => sms(handover())], ['Day report', 'As a text message', 'sms', () => sms(dayReport())]]
          : [['Handover list', 'Items to pass on to the next shift', 'send', () => share(handover())], ['Day report', "Today's sales, to share", 'note', () => share(dayReport())], ['Send by SMS', 'Choose what to send', 'sms', () => setViaSms(true)]]
        ).map(([title, sub, icon, go]) => (
          <ListRow key={title as string} title={title as string} sub={sub as string} icon={<Ico name={icon as string} size={22} sw={1.9} />} onPress={() => { if (title === 'Send by SMS') (go as () => void)(); else { setHand(false); setTimeout(go as () => void, 250); } }}><Ico name="right" size={18} color={W.mute} sw={2.4} /></ListRow>
        ))}
        <Btn label={viaSms ? 'Back' : 'Close'} onPress={() => (viaSms ? setViaSms(false) : setHand(false))} />
      </Popup>
    </>}>
      <Sheet2 enter>
        {cart.list.length > 0 && (
          <Card enter={0.8} style={{ gap: 6, borderWidth: 2, borderColor: C.orange, backgroundColor: '#FFF6EC' }}>
            <Pressable accessibilityRole="button" onPress={() => nav.go({ name: 'sale' })}>
              <Row style={{ justifyContent: 'space-between' }}><T bold>Not charged yet ({cart.list.length})</T><T size={13} color={C.muted}>Open ▸</T></Row>
            </Pressable>
            {cart.list.slice(0, 5).map((b, n) => (
              <Pressable key={b.id} accessibilityRole="button" onPress={() => { cart.select(b.id); nav.go({ name: 'sale' }); }} style={{ borderTopWidth: 1, borderTopColor: C.soft, paddingTop: 6 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <View style={{ flex: 1 }}><T lines={1}>{b.tag || `Bill ${n + 1}`}</T><T size={12} color={C.muted} lines={1}>{b.lines.map((l) => `${l.qty > 1 ? `${l.qty}× ` : ''}${l.name}`).join(', ')}</T></View>
                  <T bold>{money(b.lines.reduce((a, l) => a + l.ask * l.qty, 0))}</T>
                </Row>
              </Pressable>
            ))}
            {cart.list.length > 5 && <T size={12} color={C.muted}>+{cart.list.length - 5} more</T>}
          </Card>
        )}
        <ItemsBlock tiles={tiles} side={(w) => <ChartCard width={w} title="This Week" sub={`Today ${moneyC(s.total)}`} big={moneyC(weekTotal)} pct={change(weekTotal, lastWeek)} values={week} />} />
        <ClockWarning />
        <SyncStrip issuesOnly />
        {open > 0 && <Btn label={`${open} bill(s) not charged yet`} onPress={() => nav.go({ name: 'sale' })} />}
      {float !== null && (
        <Row style={{ alignItems: 'flex-end' }}>
          <Field label="Cash start" keyboardType="number-pad" value={float} onChangeText={setFloat} autoFocus />
          <Btn kind="on" label="Save" onPress={() => { put('days', { id: key, float: num(float) }); setFloat(null); sync(); }} />
        </Row>
      )}

      {owed.length > 0 && <T size={16} bold>Change to give back</T>}
      {owed.map((x) => (
        <Row key={x.id} style={{ justifyContent: 'space-between' }}>
          <T>{timeText(x.at)} · {money(changeOf(x))} birr</T>
          <Btn label="Returned" onPress={() => confirm('Was the change given back?', () => { put('sales', { ...x, returnedAt: Date.now() }); sync(); })} />
        </Row>
      ))}

      {(cashByDay(sales).has(key) || toGive(sales, givenDays()) > 0) && <Card enter={1.5} style={{ paddingVertical: 8 }}>
        <DayGive day={key} sales={sales} />
        {toGive(sales, givenDays()) > 0 && <T size={12} color={C.muted}>Not given to the owner so far (all days): {money(toGive(sales, givenDays()))} birr. Tick each day in History.</T>}
      </Card>}
      {unpaid.length > 0 && <T size={16} bold>Not paid yet</T>}
      {unpaid.map((x, i) => (
        <Card enter={1.7 + Math.min(i, 5) * 0.15} key={x.id} style={{ gap: 8 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <T bold>{x.credit ? 'Credit · ' : ''}{x.tag || describe(x.lines)}</T>
              <T size={12} color={C.muted}>{dateText(x.at)}, {timeText(x.at)}{x.credit ? ` · total ${money(x.agreed)}` : ''}</T>
            </View>
            <T bold size={18} color={C.red}>{money(owing(x))}</T>
          </Row>
          {part === x.id ? (
            <Row>
              <Field label="Paid now" keyboardType="number-pad" value={partAmt} onChangeText={setPartAmt} autoFocus />
              <Btn kind="on" label="Save" disabled={num(partAmt) <= 0} onPress={() => { put('sales', addPayment(x, num(partAmt), Date.now())); setPart(null); setPartAmt(''); sync(); }} />
            </Row>
          ) : (
            <Row>
              <Btn style={{ flex: 1 }} label="Paid part" onPress={() => { setPart(x.id); setPartAmt(''); }} />
              <Btn style={{ flex: 1 }} kind="on" label={`Paid all ${money(owing(x))}`} onPress={() => confirm(`Did they pay the ${money(owing(x))} birr in cash?`, () => { put('sales', addPayment(x, owing(x), Date.now())); sync(); })} />
            </Row>
          )}
        </Card>
      ))}

      <Paper>
        {brief.length ? brief.map(([k, v]) => <Entry key={k} label={k} value={money(v)} />) : <Entry label="No sales yet" value="" />}
        <Cut />
        <Pressable accessibilityRole="button" onPress={() => nav.go({ name: 'report' })} style={{ height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <T bold color={C.orangeText}>View all ›</T>
        </Pressable>
      </Paper>

      {recent.length > 0 && <T size={16} bold>Recent sales</T>}
      {recent.length === 0 && (
        <Card style={{ alignItems: 'center', paddingVertical: 26, gap: 4 }}>
          <T bold>No sales yet today</T>
          <T size={13} color={C.muted}>Your first sale will show here</T>
        </Card>
      )}
      <View style={{ gap: 8 }}>
        {recent.map((x) => (
          <Pressable key={x.id} accessibilityRole="button" onPress={() => nav.go({ name: 'saleView', id: x.id })}>
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 14 }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}>
                {x.cancelledAt ? <T color={C.red}>✕</T> : <Icon name="check" size={20} color={C.orangeText} />}
              </View>
              <View style={{ flex: 1 }}>
                <T bold lines={1}>{describe(x.lines)}</T>
                <T size={12} color={x.cancelledAt ? C.red : C.muted}>{timeText(x.at)} · {howPaid(x)}</T>
              </View>
              <T bold style={x.cancelledAt ? { textDecorationLine: 'line-through' } : undefined}>{money(x.agreed)}</T>
            </Card>
          </Pressable>
        ))}
      </View>
      {low.length > 0 && (
        <View style={{ backgroundColor: '#FDEBD3', borderRadius: 18, padding: 14 }}>
          <T size={13} color="#7A4300">Running low: {low.map((i) => `${i.name} (${i.qty})`).join(', ')}</T>
        </View>
      )}
      </Sheet2>
    </SplitPage>
  );
}
