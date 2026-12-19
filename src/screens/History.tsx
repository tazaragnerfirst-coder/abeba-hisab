import { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { all, getMeta, givenDays, spaceInfo, useData } from '../db';
import DayGive from '../DayGive';
import { OWNER } from '../variant';
import { MONTHS, Sale, dateText, dayKey, describe, ethDate, howPaid, timeText } from '../logic';
import { Nav } from '../nav';
import { Cut, Entry, Paper } from '../receipt';
import { Tabs } from '../slide';
import { Btn, C, Card, Field, Num, Row, T, money, num } from '../ui';

type Range = 'today' | 'week' | 'month' | 'date';
// remembered while the app is open, so coming back from a sale keeps the same period
let last: { range: Range; y?: string; m?: string; d?: string } = { range: 'week' };

const sum = (list: Sale[]) => list.reduce((a, s) => a + (s.cancelledAt ? 0 : s.agreed), 0);

export default function History({ nav }: { nav: Nav }) {
  useData();
  const now = Date.now();
  const e = ethDate(now);
  const [range, setRange] = useState<Range>(last.range);
  const [y, setY] = useState(last.y ?? String(e.year));
  const [m, setM] = useState(last.m ?? String(e.month));
  const [d, setD] = useState(last.d ?? String(e.day));
  const [way, setWay] = useState<'all' | 'cash' | 'bank' | 'telebirr'>('all');
  last = { range, y, m, d };
  // the owner sees which branch made each sale
  const branchOf = new Map<string, string>();
  if (OWNER) { try { for (const b of JSON.parse(getMeta('branches') ?? '[]') as { id: string; name: string }[]) for (const x of spaceInfo(b.id).sales) branchOf.set(x.id, b.name); } catch { /* none */ } }
  const given = givenDays();
  const allSales = all('sales');
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 6);

  const list = allSales.filter((s) => (way === 'all' || (s.method ?? 'cash') === way)).filter((s) => {
    if (range === 'today') return dayKey(s.at) === dayKey(now);
    if (range === 'week') return s.at >= start.getTime();
    const x = ethDate(s.at);
    if (range === 'month') return x.year === e.year && x.month === e.month;
    return x.year === num(y) && x.month === num(m) && x.day === num(d);
  }).sort((a, b) => b.at - a.at);
  // one receipt for each day
  const days: Sale[][] = [];
  for (const s of list) {
    const day = days[days.length - 1];
    if (day && dayKey(day[0].at) === dayKey(s.at)) day.push(s);
    else days.push([s]);
  }

  return (
    <FlatList
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: 20, gap: 14 }}
      data={days}
      keyExtractor={(day) => dayKey(day[0].at)}
      ListHeaderComponent={
        <View style={{ gap: 12 }}>
          <Row style={{ justifyContent: 'space-between' }}><T size={26} bold>History</T><Btn label="Close" onPress={nav.back} /></Row>
          <Tabs options={[['today', 'Today'], ['week', '7 days'], ['month', MONTHS[e.month - 1]], ['date', 'Pick date']] as const} value={range} onChange={setRange} />
          {range === 'date' && <Row><Field label="Year" keyboardType="number-pad" value={y} onChangeText={setY} /><Field label="Month (1-13)" keyboardType="number-pad" value={m} onChangeText={setM} /><Field label="Day" keyboardType="number-pad" value={d} onChangeText={setD} /></Row>}
          <Row>{(['all', 'cash', 'bank', 'telebirr'] as const).map((k) => <Btn key={k} kind={way === k ? 'on' : 'plain'} label={k === 'all' ? 'All' : k === 'cash' ? 'Cash' : k === 'bank' ? 'Bank' : 'Telebirr'} onPress={() => setWay(k)} style={{ flex: 1, paddingHorizontal: 6 }} />)}</Row>
          {days.length > 1 && <Card><T size={13} color={C.muted}>Total</T><T size={34} bold><Num value={sum(list)} size={34} bold /> birr</T></Card>}
          {list.length === 0 && <T color={C.muted}>No sales in this period.</T>}
        </View>
      }
      renderItem={({ item: day }) => (
        <Paper>
          <View style={{ alignItems: 'center' }}><T bold>{dateText(day[0].at)}</T></View>
          <Cut />
          {day.map((s) => (
            <Pressable key={s.id} accessibilityRole="button" onPress={() => nav.go({ name: 'saleView', id: s.id })}>
              <Row style={{ justifyContent: 'space-between', paddingVertical: 8 }}>
                <View style={{ flex: 1 }}>
                  <T>{describe(s.lines)}</T>
                  <T size={12} color={s.cancelledAt ? C.red : C.muted}>{timeText(s.at)} · {howPaid(s)}{branchOf.get(s.id) ? ` · ${branchOf.get(s.id)}` : ''}</T>
                </View>
                <T bold style={s.cancelledAt ? { textDecorationLine: 'line-through' } : undefined}>{money(s.agreed)} ›</T>
              </Row>
            </Pressable>
          ))}
          <Cut />
          <Entry label="Total" value={money(sum(day))} />
          {!OWNER && <DayGive day={dayKey(day[0].at)} sales={allSales} given={given} />}
        </Paper>
      )}
    />
  );
}
