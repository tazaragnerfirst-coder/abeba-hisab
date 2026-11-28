import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Calculator from '../calculator';
import { all, floatFor, getMeta, put, useData } from '../db';
import { changeOf, dayKey, summary, timeText } from '../logic';
import { Nav } from '../nav';
import { dayReport, lowStock, share, sms } from '../report';
import { sync } from '../sync';
import { Btn, C, Card, Field, NoteButton, Row, T, confirm, money, num } from '../ui';
import SaleRow from './SaleRow';

export default function Today({ nav }: { nav: Nav }) {
  useData();
  const now = Date.now();
  const key = dayKey(now);
  const sales = all('sales');
  const s = summary(sales, key, floatFor(now));
  const [float, setFloat] = useState<string | null>(null);
  const owed = sales.filter((x) => !x.cancelledAt && x.change === 'forgot' && !x.returnedAt);
  const recent = sales.filter((x) => dayKey(x.at) === key).sort((a, b) => b.at - a.at).slice(0, 5);
  const low = lowStock();
  let open = 0;
  try { open = JSON.parse(getMeta('bills') ?? '').list.length; } catch { /* none yet */ }
  const rows: [string, number][] = [['Sales', s.total], ['Extra above minimum', s.extra], ['Change left by customers', s.left], ['Forgotten change', s.forgot], ['Returned to customers', s.returned], ['Telebirr', s.telebirr]];

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 14 }}>
      <Row style={{ justifyContent: 'space-between' }}><T size={26} bold>Today</T><Row><Btn label="History" onPress={() => nav.go({ name: 'history' })} /><Calculator /><NoteButton onPress={() => nav.go({ name: 'notes' })} /></Row></Row>
      {open > 0 && <Btn label={`${open} bill(s) not charged yet`} onPress={nav.home} />}
      <Card>
        <T size={14} color={C.muted}>Cash you should have</T>
        <T size={40} bold>{money(s.cash)} birr</T>
        <T size={13} color={C.muted}>Starting change {money(s.float)}</T>
      </Card>
      {float === null
        ? <Btn label="Change starting money" onPress={() => setFloat(String(s.float))} />
        : <Row style={{ alignItems: 'flex-end' }}>
            <Field label="Starting change" keyboardType="number-pad" value={float} onChangeText={setFloat} />
            <Btn kind="on" label="Save" onPress={() => { put('days', { id: key, float: num(float) }); setFloat(null); sync(); }} />
          </Row>}
      <Card>
        {rows.map(([k, v]) => <Row key={k} style={{ justifyContent: 'space-between', paddingVertical: 7 }}><T>{k}</T><T bold>{money(v)}</T></Row>)}
      </Card>
      {owed.length > 0 && <T size={16} bold>Change to give back</T>}
      {owed.map((x) => (
        <Row key={x.id} style={{ justifyContent: 'space-between' }}>
          <T>{timeText(x.at)} · {money(changeOf(x))} birr</T>
          <Btn label="Returned" onPress={() => confirm('Was the change given back?', () => { put('sales', { ...x, returnedAt: Date.now() }); sync(); })} />
        </Row>
      ))}
      {recent.length > 0 && <T size={16} bold>Recent sales</T>}
      <View>{recent.map((x) => <SaleRow key={x.id} sale={x} />)}</View>
      {low.length > 0 && <T size={14} color={C.orangeText}>Running low: {low.map((i) => `${i.name} (${i.qty})`).join(', ')}</T>}
      <Btn kind="main" label="Send report" onPress={() => share(dayReport())} />
      <Btn label="Send by SMS (no internet)" onPress={() => sms(dayReport())} />
    </ScrollView>
  );
}
