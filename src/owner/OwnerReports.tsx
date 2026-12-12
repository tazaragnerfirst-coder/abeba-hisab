import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { all, useData } from '../db';
import { MONTHS, Period, ethDate, inPeriod, periodStats } from '../logic';
import { Nav } from '../nav';
import { Cut, Entry, Paper } from '../receipt';
import { share } from '../report';
import { Tabs } from '../slide';
import { Btn, C, Num, Row, T, money } from '../ui';

/** Totals for today, the last 7 days or this month, with what sold most. */
export default function OwnerReports({ nav }: { nav: Nav }) {
  useData();
  const [period, setPeriod] = useState<Period>('week');
  const month = MONTHS[ethDate(Date.now()).month - 1];
  const s = periodStats(inPeriod(all('sales'), period));
  const label = period === 'today' ? 'Today' : period === 'week' ? 'Last 7 days' : month;
  const text = [`Report: ${label}`, `Sales (${s.count}): ${money(s.total)}`, `Cash: ${money(s.cash)}`, `Telebirr: ${money(s.telebirr)}`, `Bank: ${money(s.bank)}`, ...(s.top.length ? ['Top sold:', ...s.top.map(([n, q]) => `${n}: ${q}`)] : [])].join('\n');
  const most = s.top[0]?.[1] ?? 1;

  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
      <Row style={{ justifyContent: 'space-between' }}><T size={26} bold>Reports</T><Btn label="Back" onPress={nav.back} /></Row>
      <Tabs options={[['today', 'Today'], ['week', '7 days'], ['month', month]] as const} value={period} onChange={setPeriod} />
      <Paper>
        <View style={{ alignItems: 'center' }}>
          <T size={13} color={C.muted}>Total sales ({s.count})</T>
          <T size={40} bold><Num value={s.total} size={40} bold /></T>
        </View>
        <Cut />
        <Entry label="Cash" value={money(s.cash)} />
        <Entry label="Telebirr" value={money(s.telebirr)} />
        <Entry label="Bank" value={money(s.bank)} />
      </Paper>
      <Paper>
        <T bold>Top sold</T>
        {s.top.length === 0 && <T color={C.muted}>No sales in this period.</T>}
        {s.top.map(([name, qty]) => (
          <View key={name} style={{ gap: 4, paddingVertical: 4 }}>
            <Row style={{ justifyContent: 'space-between' }}><T>{name}</T><T color={C.muted}>{qty}</T></Row>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: '#E4E4E9', overflow: 'hidden' }}><View style={{ width: `${(qty / most) * 100}%`, height: 8, backgroundColor: C.orange }} /></View>
          </View>
        ))}
      </Paper>
      <Btn kind="main" label="Send report" onPress={() => share(text)} />
    </ScrollView>
  );
}
