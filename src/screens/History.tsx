import { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { all, useData } from '../db';
import { MONTHS, Sale, dateText, dayKey, describe, ethDate, howPaid, timeText } from '../logic';
import { Nav } from '../nav';
import { Cut, Entry, Paper } from '../receipt';
import { Btn, C, Card, Field, Row, T, money, num } from '../ui';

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
  last = { range, y, m, d };
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 6);

  const list = all('sales').filter((s) => {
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
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {([['today', 'Today'], ['week', '7 days'], ['month', MONTHS[e.month - 1]], ['date', 'Pick date']] as const).map(([k, label]) => <Btn key={k} label={label} kind={range === k ? 'on' : 'plain'} onPress={() => setRange(k)} />)}
          </View>
          {range === 'date' && <Row><Field label="Year" keyboardType="number-pad" value={y} onChangeText={setY} /><Field label="Month (1-13)" keyboardType="number-pad" value={m} onChangeText={setM} /><Field label="Day" keyboardType="number-pad" value={d} onChangeText={setD} /></Row>}
          {days.length > 1 && <Card><T size={13} color={C.muted}>Total</T><T size={34} bold>{money(sum(list))} birr</T></Card>}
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
                  <T size={12} color={s.cancelledAt ? C.red : C.muted}>{timeText(s.at)} · {howPaid(s)}</T>
                </View>
                <T bold style={s.cancelledAt ? { textDecorationLine: 'line-through' } : undefined}>{money(s.agreed)} ›</T>
              </Row>
            </Pressable>
          ))}
          <Cut />
          <Entry label="Total" value={money(sum(day))} />
        </Paper>
      )}
    />
  );
}
