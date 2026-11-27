import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { all, items, newId, put, useData } from '../db';
import { dateText } from '../logic';
import { Nav } from '../nav';
import { sync } from '../sync';
import { Btn, C, Card, Field, Row, T, num } from '../ui';

export default function Count({ nav, tab: first }: { nav: Nav; tab: 'sale' | 'asset' }) {
  useData();
  const [tab, setTab] = useState(first);
  const [counted, setCounted] = useState<Record<string, string>>({});
  const list = items().filter((i) => (tab === 'asset' ? i.kind === 'asset' : i.kind === 'flower' || i.kind === 'supply' || (i.kind === 'extra' && i.price > 0)));
  const history = all('counts').filter((c) => c.kind === tab).sort((a, b) => b.at - a.at).slice(0, 5);

  const save = () => {
    const done = list.filter((i) => counted[i.id]?.trim());
    if (!done.length) return Alert.alert('Nothing counted yet');
    put('counts', { id: newId(), at: Date.now(), kind: tab, rows: done.map((i) => ({ name: i.name, expected: i.qty, counted: num(counted[i.id]), condition: i.condition })) });
    // for sale items the shelf is the truth; assets keep the number that was handed over
    if (tab === 'sale') done.forEach((i) => put('items', { ...i, qty: num(counted[i.id]) }));
    setCounted({});
    sync();
    Alert.alert('Count saved');
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 12 }}>
      <Row style={{ justifyContent: 'space-between' }}><T size={26} bold>Stock count</T><Btn label="Back" onPress={nav.back} /></Row>
      <Row>
        <Btn style={{ flex: 1 }} label="For sale" kind={tab === 'sale' ? 'on' : 'plain'} onPress={() => { setTab('sale'); setCounted({}); }} />
        <Btn style={{ flex: 1 }} label="Shop assets" kind={tab === 'asset' ? 'on' : 'plain'} onPress={() => { setTab('asset'); setCounted({}); }} />
      </Row>
      {list.map((i) => {
        const diff = counted[i.id]?.trim() ? num(counted[i.id]) - i.qty : null;
        return (
          <Card key={i.id} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12, padding: 14 }}>
            <View style={{ flex: 1.4 }}>
              <T size={17} bold>{i.name}</T>
              <T size={13} color={diff ? C.red : C.muted}>Expected {i.qty}{diff === null ? '' : diff === 0 ? ' · matches' : diff < 0 ? ` · ${-diff} missing` : ` · ${diff} more`}</T>
            </View>
            <Field label="Counted" keyboardType="number-pad" value={counted[i.id] ?? ''} onChangeText={(v) => setCounted({ ...counted, [i.id]: v })} />
          </Card>
        );
      })}
      <Btn kind="main" label="Save count" onPress={save} />
      {history.map((c) => (
        <View key={c.id}>
          <T bold>{dateText(c.at)}</T>
          {c.rows.map((r, n) => <T key={n} size={13} color={r.counted !== r.expected ? C.red : C.muted}>{r.name}: expected {r.expected}, counted {r.counted}</T>)}
        </View>
      ))}
    </ScrollView>
  );
}
