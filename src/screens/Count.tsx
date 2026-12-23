import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Calculator from '../calculator';
import { adjustStock, all, items, newId, put, useData } from '../db';
import { dateText } from '../logic';
import { Nav } from '../nav';
import { sync } from '../sync';
import { Btn, C, Card, Field, Round, Row, T, notify, num } from '../ui';
import { PageHead } from '../wallet';

export default function Count({ nav, tab: first }: { nav: Nav; tab: 'flower' | 'pot' | 'supply' | 'extra' | 'asset' }) {
  useData();
  const [tab, setTab] = useState(first);
  const [counted, setCounted] = useState<Record<string, string>>({});
  const [focus, setFocus] = useState<string>(); // the item whose box the calculator fills
  const list = items().filter((i) => (tab === 'extra' ? i.kind === 'extra' && i.price > 0 : i.kind === tab));
  const history = all('counts').filter((c) => c.kind === tab).sort((a, b) => b.at - a.at).slice(0, 5);

  const save = () => {
    const done = list.filter((i) => counted[i.id]?.trim());
    if (!done.length) return notify('Nothing counted yet');
    put('counts', { id: newId(), at: Date.now(), kind: tab, rows: done.map((i) => ({ name: i.name, expected: i.qty, counted: num(counted[i.id]), condition: i.condition })) });
    // for sale items the shelf is the truth; assets keep the number that was handed over
    if (tab !== 'asset') done.forEach((i) => adjustStock(i, num(counted[i.id]), 'Stock count'));
    setCounted({});
    sync();
    notify('Count saved');
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 12 }}>
      <PageHead title="Stock count" onBack={nav.back} right={<Calculator use={list.some((i) => i.id === focus) ? (n) => setCounted((c) => ({ ...c, [focus!]: String(n) })) : undefined} />} />
      <T size={13} color={C.muted}>{list.find((i) => i.id === focus) ? `Calculator result goes to: ${list.find((i) => i.id === focus)!.name}` : 'Tap a Counted box, then the calculator, to fill it.'}</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }} style={{ flexGrow: 0, marginHorizontal: -20 }}>
        {([['flower', 'Flowers'], ['pot', 'Pots'], ['supply', 'Supplies'], ['extra', 'Shower'], ['asset', 'Assets']] as const).map(([k, label]) => (
          <Btn key={k} label={label} kind={tab === k ? 'on' : 'plain'} onPress={() => { setTab(k); setCounted({}); setFocus(undefined); }} style={{ paddingHorizontal: 20 }} />
        ))}
      </ScrollView>
      {list.length === 0 && <T color={C.muted}>Nothing here yet.</T>}
      {list.map((i) => {
        const diff = counted[i.id]?.trim() ? num(counted[i.id]) - i.qty : null;
        return (
          <Card key={i.id} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12, padding: 14 }}>
            <View style={{ flex: 1.4 }}>
              <T size={17} bold>{i.name}</T>
              <T size={13} color={diff ? C.red : C.muted}>Expected {i.qty}{diff === null ? '' : diff === 0 ? ' · matches' : diff < 0 ? ` · ${-diff} missing` : ` · ${diff} more`}</T>
            </View>
            <Round sign="−" label={`One less ${i.name}`} onPress={() => setCounted((c) => ({ ...c, [i.id]: String(Math.max(0, num(c[i.id]?.trim() ? c[i.id] : String(i.qty)) - 1)) }))} />
            <View style={{ width: 72 }}><Field label="Counted" onFocus={() => setFocus(i.id)} keyboardType="number-pad" value={counted[i.id] ?? ''} onChangeText={(v) => setCounted({ ...counted, [i.id]: v })} /></View>
            <Round sign="+" label={`One more ${i.name}`} onPress={() => setCounted((c) => ({ ...c, [i.id]: String(num(c[i.id]?.trim() ? c[i.id] : String(i.qty)) + 1) }))} />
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
