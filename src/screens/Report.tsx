import { Pressable, ScrollView, View } from 'react-native';
import { all, cancelSale, floatFor, useData } from '../db';
import { dateText, dayKey, describe, summary, timeText } from '../logic';
import { Nav } from '../nav';
import { Cut, Entry, Paper } from '../receipt';
import { dayReport, share, sms } from '../report';
import { sync } from '../sync';
import { Btn, C, Row, T, confirm, money } from '../ui';

/** Today's full report, laid out as a receipt. Tapping a sale offers to cancel it. */
export default function Report({ nav }: { nav: Nav }) {
  useData();
  const now = Date.now();
  const key = dayKey(now);
  const sales = all('sales');
  const s = summary(sales, key, floatFor(now));
  const list = sales.filter((x) => dayKey(x.at) === key).sort((a, b) => b.at - a.at);
  const rows: [string, number][] = [['Starting change', s.float], [`Sales (${s.count})`, s.total], ['Extra above minimum', s.extra], ['Change left by customers', s.left], ['Forgotten change', s.forgot], ['Returned to customers', s.returned], ['Telebirr', s.telebirr]];

  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View><T size={14} color={C.muted}>{dateText(now)}</T><T size={26} bold>Daily report</T></View>
        <Btn label="Close" onPress={nav.back} />
      </Row>
      <Paper>
        <View style={{ alignItems: 'center' }}>
          <T size={13} color={C.muted}>Cash you should have</T>
          <T size={40} bold>{money(s.cash)}</T>
        </View>
        <Cut />
        {rows.map(([k, v]) => <Entry key={k} label={k} value={money(v)} />)}
        {list.length > 0 && <Cut />}
        {list.map((x) => (
          <Pressable key={x.id} accessibilityRole="button" disabled={!!x.cancelledAt}
            onPress={() => confirm('Cancel this sale?', () => { cancelSale(x.id); sync(); })}>
            <Row style={{ justifyContent: 'space-between', paddingVertical: 8 }}>
              <View style={{ flex: 1 }}>
                <T>{describe(x.lines)}</T>
                <T size={12} color={x.cancelledAt ? C.red : C.muted}>{timeText(x.at)} · {x.cancelledAt ? 'Cancelled' : x.method === 'cash' ? 'Cash' : 'Telebirr'}</T>
              </View>
              <T bold style={x.cancelledAt ? { textDecorationLine: 'line-through' } : undefined}>{money(x.agreed)}{x.cancelledAt ? '' : ' ›'}</T>
            </Row>
          </Pressable>
        ))}
      </Paper>
      {list.some((x) => !x.cancelledAt) && <T size={13} color={C.muted}>Tap a sale to cancel it.</T>}
      <Btn kind="main" label="Send report" onPress={() => share(dayReport())} />
      <Btn label="Send by SMS (no internet)" onPress={() => sms(dayReport())} />
    </ScrollView>
  );
}
