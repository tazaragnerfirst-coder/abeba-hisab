import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { branchPrice, getMeta, items, scope, settings, stockByBranch, useData } from '../db';
import { Item, timeText } from '../logic';
import { Nav } from '../nav';
import { usePull } from '../Pull';
import { C, T } from '../ui';
import { PageHead, W } from '../wallet';

/** Things that are counted: not the shower itself (a service) and not assets. */
const tracked = (i: Item) => i.kind === 'flower' || i.kind === 'pot' || i.kind === 'supply' || i.kind === 'extra';
const FILTERS = ['All', 'Low', 'Out', 'Flowers', 'Pots', 'Supplies', 'Extras'] as const;
const KIND: Record<string, Item['kind']> = { Flowers: 'flower', Pots: 'pot', Supplies: 'supply', Extras: 'extra' };

/** Owner: what is left of everything, with each branch's number one tap away. Read only. */
export default function Stock({ nav }: { nav: Nav }) {
  useData();
  const lowAt = settings().lowAt;
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  const [openId, setOpenId] = useState<string>();
  const names: Record<string, string> = (() => { try { return Object.fromEntries((JSON.parse(getMeta('branches') ?? '[]') as { id: string; name: string }[]).map((b) => [b.id, b.name])); } catch { return {}; } })();
  // where each item is counted: its own branch only if it was made for one, and an extra only where that branch has set its price
  const spaces = scope().view.filter((sp) => names[sp]);
  const cells = (i: Item): [string, number | null][] => {
    const have = Object.fromEntries(stockByBranch(i.id));
    return spaces.filter((sp) => !i.only || i.only === sp).map((sp): [string, number | null] => [sp, i.kind === 'extra' && !branchPrice(sp, i.id) ? null : have[sp] ?? 0]);
  };
  const counted = new Map<string, number>();
  const all = items().filter(tracked).filter((i) => {
    const c = cells(i).filter(([, q]) => q !== null);
    counted.set(i.id, c.reduce((a, [, q]) => a + (q as number), 0));
    return i.kind !== 'extra' || c.length > 0;
  }).map((i) => ({ ...i, qty: counted.get(i.id) ?? 0 }));
  const out = all.filter((i) => i.qty <= 0), low = all.filter((i) => i.qty > 0 && i.qty <= lowAt);
  const rank = (i: Item) => (i.qty <= 0 ? 0 : i.qty <= lowAt ? 1 : 2);
  const shown = all
    .filter((i) => (filter === 'All' ? true : filter === 'Low' ? i.qty > 0 && i.qty <= lowAt : filter === 'Out' ? i.qty <= 0 : i.kind === KIND[filter]))
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  const at = Number(getMeta('syncedAt'));
  const box = (n: number, label: string, color: string) => (
    <View style={{ flex: 1, backgroundColor: W.tile, borderRadius: 20, paddingVertical: 12, paddingHorizontal: 14 }}>
      <T size={12} bold color={W.mute}>{label}</T>
      <T size={28} bold color={color}>{n}</T>
    </View>
  );
  return (
    <ScrollView refreshControl={usePull()} contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 12 }}>
      <PageHead title="Stock" onBack={nav.back} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {box(low.length, 'Running low', '#B35C00')}
        {box(out.length, 'Out of stock', C.red)}
        {box(all.reduce((a, i) => a + Math.max(0, i.qty), 0), 'Items left', W.dark)}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginHorizontal: -20 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
        {FILTERS.map((f) => (
          <Pressable key={f} accessibilityRole="button" onPress={() => setFilter(f)} style={{ borderRadius: 18, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: filter === f ? W.dark : W.tile }}>
            <T size={14} bold color={filter === f ? '#FFFFFF' : W.dark}>{f}</T>
          </Pressable>
        ))}
      </ScrollView>
      {shown.length === 0 && <T color={W.mute}>Nothing in this view.</T>}
      {shown.map((i) => {
        const open = openId === i.id;
        const by = open ? cells(i) : [];
        const tag = i.qty <= 0 ? ['Out', '#FBE4E2', C.red] : i.qty <= lowAt ? ['Low', '#FBE3C2', '#6B3A00'] : null;
        return (
          <Pressable key={i.id} accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpenId(open ? undefined : i.id)} style={{ backgroundColor: W.row, borderRadius: 22, padding: 10, borderBottomWidth: 2, borderBottomColor: W.shade }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: W.chip, alignItems: 'center', justifyContent: 'center' }}><T size={15} bold>{i.name.slice(0, 1).toUpperCase()}</T></View>
              <T size={15} bold lines={1} style={{ flex: 1 }}>{i.name}</T>
              {tag && <View style={{ backgroundColor: tag[1], borderRadius: 9, paddingHorizontal: 8, paddingVertical: 3 }}><T size={11} bold color={tag[2]}>{tag[0]}</T></View>}
              <T size={17} bold style={{ minWidth: 34, textAlign: 'right' }}>{Math.max(0, i.qty)}</T>
            </View>
            {open && (
              <View style={{ flexDirection: 'row', gap: 6, marginTop: 8, paddingLeft: 50 }}>
                {by.length === 0 && <T size={13} color={W.mute}>No branch has this yet.</T>}
                {by.map(([space, qty]) => (
                  <View key={space} style={{ flex: 1, backgroundColor: '#FFFFFF', borderRadius: 12, paddingVertical: 6, paddingHorizontal: 8 }}>
                    <T size={10} bold color={W.mute} lines={1}>{names[space]}</T>
                    {qty === null ? <T size={15} bold color={W.mute}>—</T> : <T size={15} bold color={qty <= 0 ? C.red : qty <= lowAt ? '#B35C00' : W.dark}>{Math.max(0, qty)}</T>}
                  </View>
                ))}
              </View>
            )}
          </Pressable>
        );
      })}
      <T size={12} color={W.mute} style={{ textAlign: 'center', marginTop: 4 }}>Read only · counted by the branch workers{at ? ` · saved ${timeText(at)}` : ''}</T>
    </ScrollView>
  );
}
