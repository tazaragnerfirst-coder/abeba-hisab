import { usePull } from '../Pull';
import SyncStrip from '../SyncStrip';
import ClockWarning from '../ClockWarning';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Calculator from '../calculator';
import { all, floatFor, getMeta, givenDays, put, useData } from '../db';
import DayGive from '../DayGive';
import { addPayment, cashByDay, changeOf, dateText, dayKey, describe, figures, howPaid, owed as owing, summary, timeText, toGive } from '../logic';
import { Nav } from '../nav';
import { Cut, Entry, Paper } from '../receipt';
import { dayReport, lowStock, share, sms } from '../report';
import { sync } from '../sync';
import { Btn, C, Card, Field, Icon, NoteButton, Num, Row, T, WarmStrip, confirm, money, num } from '../ui';

export default function Today({ nav }: { nav: Nav }) {
  useData();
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

  const quick = [
    ['send', 'Report', () => share(dayReport())],
    ['sms', 'SMS', () => sms(dayReport())],
    ['clock', 'History', () => nav.go({ name: 'history' })],
    ['change', 'Change', () => setFloat(float === null ? String(s.float) : null)],
  ] as const;

  return (
    <ScrollView refreshControl={usePull()} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 14 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View><T size={14} color={C.muted}>{dateText(now)}</T><T size={26} bold>Today</T></View>
        <Row><Calculator /><NoteButton onPress={() => nav.go({ name: 'notes' })} /></Row>
      </Row>
      <ClockWarning />
      <SyncStrip />
      {open > 0 && <Btn label={`${open} bill(s) not charged yet`} onPress={nav.home} />}

      <Card style={{ padding: 10, paddingBottom: 16 }}>
        <WarmStrip>
          <T size={14} bold>Cash you should have</T>
          <T size={42} bold><Num value={s.cash} size={42} bold /> <T size={18}>birr</T></T>
          {s.float > 0 && <T size={13} color="#4A3A10">Starting change {money(s.float)}</T>}
        </WarmStrip>
        {s.total > 0 && (() => {
          const bank = s.bank, tele = s.telebirr, cash = Math.max(0, s.total - bank - tele);
          const part = [['Cash', cash, C.orange], ['Bank', bank, '#2E9E8F'], ['Telebirr', tele, '#7B6FD0']] as const;
          return (
            <View style={{ gap: 6, marginTop: 12, paddingHorizontal: 8 }}>
              <View style={{ flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: '#E4E4E9' }}>
                {part.map(([k, v, c]) => v > 0 ? <View key={k} style={{ flex: v, backgroundColor: c }} /> : null)}
              </View>
              <Row style={{ flexWrap: 'wrap', columnGap: 14 }}>
                {part.map(([k, v, c]) => v > 0 ? <Row key={k} style={{ gap: 5 }}><View style={{ width: 9, height: 9, borderRadius: 3, backgroundColor: c }} /><T size={12} color={C.muted}>{k} {money(v)}</T></Row> : null)}
              </Row>
            </View>
          );
        })()}
        <Row style={{ justifyContent: 'space-between', marginTop: 14, paddingHorizontal: 8 }}>
          {quick.map(([icon, label, press]) => (
            <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={press} style={({ pressed }) => [{ alignItems: 'center', gap: 6, minWidth: 56 }, pressed && { opacity: 0.5 }]}>
              <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={22} /></View>
              <T size={12}>{label}</T>
            </Pressable>
          ))}
        </Row>
      </Card>
      {float !== null && (
        <Row style={{ alignItems: 'flex-end' }}>
          <Field label="Starting change" keyboardType="number-pad" value={float} onChangeText={setFloat} autoFocus />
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

      {(cashByDay(sales).has(key) || toGive(sales, givenDays()) > 0) && <Card style={{ paddingVertical: 8 }}>
        <DayGive day={key} sales={sales} />
        {toGive(sales, givenDays()) > 0 && <T size={12} color={C.muted}>Not given to the owner so far (all days): {money(toGive(sales, givenDays()))} birr. Tick each day in History.</T>}
      </Card>}
      {unpaid.length > 0 && <T size={16} bold>Not paid yet</T>}
      {unpaid.map((x) => (
        <Card key={x.id} style={{ gap: 8 }}>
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
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.tint, alignItems: 'center', justifyContent: 'center' }}>
                {x.cancelledAt ? <Icon name="warn" size={20} color={C.red} /> : <Icon name={x.method === 'bank' ? 'bank' : x.method === 'telebirr' ? 'phone' : 'cash'} size={20} color={C.orangeText} />}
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
    </ScrollView>
  );
}
