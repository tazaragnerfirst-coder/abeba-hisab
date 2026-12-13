import ClockWarning from '../ClockWarning';
import { ScrollView, View } from 'react-native';
import { all, floatFor, getMeta, useData } from '../db';
import { changeOf, change, dateText, dayKey, dayAt, lastDays, summary } from '../logic';
import { Nav } from '../nav';
import { lowStock } from '../report';
import { savedText } from '../screens/Manage';
import { membersCached } from '../account';
import { Btn, C, Card, NoteButton, Num, Row, T, money } from '../ui';

/** The owner's first screen: today at a glance, the last 7 days, and what needs attention. */
export default function OwnerHome({ nav }: { nav: Nav }) {
  useData();
  const now = Date.now();
  const sales = all('sales');
  const s = summary(sales, dayKey(now), floatFor(now));
  const before = summary(sales, dayKey(dayAt(1, now)), 0).total;
  const pct = change(s.total, before);
  const days = lastDays(sales, 7, now);
  const top = Math.max(1, ...days.map((d) => d.total));
  const low = lowStock();
  const unpaid = sales.filter((x) => !x.cancelledAt && x.short && !x.shortPaidAt);
  const owed = sales.filter((x) => !x.cancelledAt && x.change === 'forgot' && !x.returnedAt);
  const tiles: [string, number, boolean?][] = [
    ['Cash in drawer', s.cash], ['Telebirr', s.telebirr], ['Bank', s.bank], ['Not paid (short)', s.short, s.short > 0],
  ];

  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View><T size={14} color={C.muted}>{dateText(now)}</T><T size={26} bold>Today</T></View>
        <NoteButton onPress={() => nav.go({ name: 'notes' })} />
      </Row>
      {(() => {
        const waiting = membersCached().filter((m) => m.status === 'pending').length;
        return waiting > 0
          ? <Card style={{ gap: 8, borderWidth: 2, borderColor: C.orange }}><T bold>{waiting} worker{waiting > 1 ? 's' : ''} waiting for your approval</T><Btn kind="main" label="Review" onPress={() => nav.go({ name: 'branches' })} /></Card>
          : null;
      })()}
      <ClockWarning />
      <Card>
        <T size={14}>Sales today ({s.count})</T>
        <T size={40} bold><Num value={s.total} size={40} bold /> <T size={18}>birr</T></T>
        {pct !== null && <T size={13} bold color={pct >= 0 ? '#1E7A46' : C.red}>{pct >= 0 ? '▲' : '▼'} {Math.abs(pct)}% vs yesterday</T>}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          {tiles.map(([label, v, bad]) => (
            <View key={label} style={{ width: '48%', flexGrow: 1, backgroundColor: C.soft, borderRadius: 14, padding: 12 }}>
              <T size={13} color={C.muted}>{label}</T>
              <T size={19} bold color={bad ? C.red : C.ink}>{money(v)}</T>
            </View>
          ))}
        </View>
      </Card>
      <Card>
        <T bold>Last 7 days</T>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 90, marginTop: 10 }}>
          {days.map((d, i) => (
            <View key={d.at} style={{ flex: 1, alignItems: 'center', gap: 4, justifyContent: 'flex-end', height: '100%' }}>
              <View style={{ width: '100%', height: Math.max(4, (d.total / top) * 64), borderRadius: 6, backgroundColor: i === days.length - 1 ? C.orange : '#E4E4E9' }} />
              <T size={11} color={C.muted}>{d.day}</T>
            </View>
          ))}
        </View>
      </Card>
      <Card style={{ gap: 8 }}>
        <T bold>Needs attention</T>
        {low.length === 0 && unpaid.length === 0 && owed.length === 0 && <T color={C.muted}>Nothing right now.</T>}
        {low.slice(0, 6).map((i) => <Row key={i.id} style={{ justifyContent: 'space-between' }}><T>{i.name}</T><T bold color={C.red}>{i.qty} left</T></Row>)}
        {unpaid.length > 0 && <Row style={{ justifyContent: 'space-between' }}><T>Not paid · {unpaid.length} sale(s)</T><T bold>{money(unpaid.reduce((a, x) => a + (x.short ?? 0), 0))}</T></Row>}
        {owed.length > 0 && <Row style={{ justifyContent: 'space-between' }}><T>Change owed to customers</T><T bold>{money(owed.reduce((a, x) => a + changeOf(x), 0))}</T></Row>}
        <T size={13} color={C.muted}>{savedText()}</T>
      </Card>
      <Btn label="Branches" onPress={() => nav.go({ name: 'branches' })} />
      {getMeta('refresh') ? null : <T color={C.red}>Not signed in. Open Settings and sign in to get the shop's data.</T>}
    </ScrollView>
  );
}
