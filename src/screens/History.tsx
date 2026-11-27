import { useState } from 'react';
import { FlatList, View } from 'react-native';
import { all, useData } from '../db';
import { MONTHS, dateText, dayKey, ethDate } from '../logic';
import { Nav } from '../nav';
import { Btn, C, Card, Field, Row, T, money, num } from '../ui';
import SaleRow from './SaleRow';

export default function History({ nav }: { nav: Nav }) {
  useData();
  const [range, setRange] = useState<'today' | 'week' | 'month' | 'date'>('week');
  const now = Date.now();
  const e = ethDate(now);
  const [y, setY] = useState(String(e.year));
  const [m, setM] = useState(String(e.month));
  const [d, setD] = useState(String(e.day));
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
  const total = list.reduce((a, s) => a + (s.cancelledAt ? 0 : s.agreed), 0);

  return (
    <FlatList
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: 20 }}
      data={list}
      keyExtractor={(s) => s.id}
      ListHeaderComponent={
        <View style={{ gap: 12 }}>
          <Row style={{ justifyContent: 'space-between' }}><T size={26} bold>History</T><Btn label="Close" onPress={nav.back} /></Row>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {([['today', 'Today'], ['week', '7 days'], ['month', MONTHS[e.month - 1]], ['date', 'Pick date']] as const).map(([k, label]) => <Btn key={k} label={label} kind={range === k ? 'on' : 'plain'} onPress={() => setRange(k)} />)}
          </View>
          {range === 'date' && <Row><Field label="Year" keyboardType="number-pad" value={y} onChangeText={setY} /><Field label="Month (1-13)" keyboardType="number-pad" value={m} onChangeText={setM} /><Field label="Day" keyboardType="number-pad" value={d} onChangeText={setD} /></Row>}
          <Card><T size={34} bold>{money(total)} birr</T></Card>
          {list.length === 0 && <T color={C.muted}>No sales in this period.</T>}
        </View>
      }
      renderItem={({ item, index }) => (
        <View>
          {(index === 0 || dayKey(list[index - 1].at) !== dayKey(item.at)) && <T bold style={{ marginTop: 14 }}>{dateText(item.at)}</T>}
          <SaleRow sale={item} />
        </View>
      )}
    />
  );
}
