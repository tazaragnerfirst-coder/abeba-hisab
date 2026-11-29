import { Pressable, ScrollView, View } from 'react-native';
import { all, floatFor, useData } from '../db';
import { dateText, dayKey, describe, figures, howPaid, summary, timeText } from '../logic';
import { Nav } from '../nav';
import { Cut, Entry, Paper } from '../receipt';
import { dayReport, share, sms } from '../report';
import { Btn, C, Row, T, money } from '../ui';

/** Today's full report, laid out as a receipt. Tapping a sale opens its receipt. */
export default function Report({ nav }: { nav: Nav }) {
  useData();
  const now = Date.now();
  const key = dayKey(now);
  const sales = all('sales');
  const s = summary(sales, key, floatFor(now));
  const list = sales.filter((x) => dayKey(x.at) === key).sort((a, b) => b.at - a.at);
  const rows = figures(s);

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
        {rows.length > 0 && <Cut />}
        {rows.map(([k, v]) => <Entry key={k} label={k} value={money(v)} />)}
        {list.length > 0 && <Cut />}
        {list.map((x) => (
          <Pressable key={x.id} accessibilityRole="button" onPress={() => nav.go({ name: 'saleView', id: x.id })}>
            <Row style={{ justifyContent: 'space-between', paddingVertical: 8 }}>
              <View style={{ flex: 1 }}>
                <T>{describe(x.lines)}</T>
                <T size={12} color={x.cancelledAt ? C.red : C.muted}>{timeText(x.at)} · {howPaid(x)}</T>
              </View>
              <T bold style={x.cancelledAt ? { textDecorationLine: 'line-through' } : undefined}>{money(x.agreed)} ›</T>
            </Row>
          </Pressable>
        ))}
      </Paper>
      <Btn kind="main" label="Send report" onPress={() => share(dayReport())} />
      <Btn label="Send by SMS (no internet)" onPress={() => sms(dayReport())} />
    </ScrollView>
  );
}
