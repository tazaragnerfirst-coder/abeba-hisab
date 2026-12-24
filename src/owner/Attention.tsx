import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { getMeta, setMeta } from '../db';
import { changeOf, dateText, owed as owing } from '../logic';
import { Nav } from '../nav';
import { C, Card, Row, T, money } from '../ui';
import { Ico } from '../wallet';

// level: how bad it is. A hidden line comes back when its level goes up.
type Line = { key: string; kind: 'low' | 'cash' | 'owe' | 'change'; level: number; amount: number; title: string; sub?: string; alert?: boolean; right: string; color: string; open?: () => void };
type Props = {
  nav: Nav; pick: string; branchOf: (id: string) => string;
  low: { id: string; name: string; qty: number }[];
  cash: { name: string; give: number; since: number }[];
  unpaid: any[]; owed: any[];
};
const OVERDUE = 1e9;

function readHidden(): Record<string, number> {
  try { return JSON.parse(getMeta('attnHidden') ?? '{}'); } catch { return {}; }
}

/** "Needs attention": folded until tapped, and each line can be hidden on its own. */
export default function Attention({ nav, pick, branchOf, low, cash, unpaid, owed }: Props) {
  const [open, setOpen] = useState(false);
  const now = Date.now();
  const change = owed.reduce((a, x) => a + changeOf(x), 0);
  const lines: Line[] = [
    ...low.map((i): Line => ({ key: `low:${i.id}`, kind: 'low', level: -i.qty, amount: 0, title: i.name, right: `${i.qty} left`, color: i.qty > 0 ? C.orangeText : C.red })),
    ...cash.map((b): Line => {
      const days = Math.floor((now - b.since) / 86400000);
      return { key: `cash:${b.name}`, kind: 'cash', level: b.give + (days >= 2 ? OVERDUE : 0), amount: b.give, title: `Cash not given · ${b.name}`, sub: days >= 2 ? `Oldest is ${days} days old` : undefined, alert: true, right: money(b.give), color: days >= 2 ? C.red : C.ink };
    }),
    ...[...unpaid].sort((a, b) => a.at - b.at).map((x): Line => {
      const old = now - x.at > 2 * 86400000;
      return { key: `owe:${x.id}`, kind: 'owe', level: owing(x) + (old ? OVERDUE : 0), amount: owing(x), title: `${x.credit ? 'Credit · ' : ''}${x.tag || 'No name'}`, sub: [branchOf(x.id), dateText(x.at)].filter(Boolean).join(' · '), alert: old, right: money(owing(x)), color: C.red, open: () => nav.go({ name: 'saleView', id: x.id }) };
    }),
    ...(change > 0 ? [{ key: 'change', kind: 'change', level: change, amount: change, title: 'Change owed to customers', right: money(change), color: C.ink } as Line] : []),
  ];

  const hidden = readHidden();
  const id = (l: Line) => `${pick}|${l.key}`;
  const isHidden = (l: Line) => hidden[id(l)] !== undefined && l.level <= hidden[id(l)];
  const shown = lines.filter((l) => !isHidden(l));
  const hiddenCount = lines.length - shown.length;
  const of = (k: Line['kind']) => shown.filter((l) => l.kind === k);
  const debt = of('owe').reduce((a, l) => a + l.amount, 0);
  const summary = [
    of('low').length ? `${of('low').length} low stock` : '',
    of('cash').length ? 'cash not given' : '',
    debt ? `owed ${money(debt)}` : '',
    of('change').length ? 'change owed' : '',
  ].filter(Boolean).join(' · ') || 'Nothing right now.';
  const visible = [...of('low').slice(0, 6), ...of('cash'), ...of('owe').slice(0, 8), ...of('change')];
  const more = shown.length - visible.length;

  // forget a hide once its line is gone or has got worse; wait so a branch switch can finish first
  useEffect(() => {
    const t = setTimeout(() => {
      if (!lines.length) return;
      const now_ = readHidden();
      const stale = Object.keys(now_).filter((k) => k.startsWith(`${pick}|`) && !lines.some((l) => id(l) === k && l.level <= now_[k]));
      if (!stale.length) return;
      stale.forEach((k) => delete now_[k]);
      setMeta('attnHidden', JSON.stringify(now_));
    }, 1000);
    return () => clearTimeout(t);
  });

  const hide = (l: Line) => setMeta('attnHidden', JSON.stringify({ ...readHidden(), [id(l)]: l.level }));
  const showAll = () => setMeta('attnHidden', JSON.stringify(Object.fromEntries(Object.entries(readHidden()).filter(([k]) => !k.startsWith(`${pick}|`)))));

  return (
    <View style={{ gap: 8 }}>
      <Card enter={1.9} style={{ gap: 8 }}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}><T bold>Needs attention</T><T size={13} color={C.muted}>{summary}</T></View>
            <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}><Ico name="down" size={20} color={C.muted} sw={2.4} /></View>
          </Row>
        </Pressable>
        {open && visible.map((l) => (
          <Row key={l.key} style={{ justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: C.soft, paddingTop: 8 }}>
            <Pressable style={{ flex: 1 }} disabled={!l.open} onPress={l.open}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}><T>{l.title}</T>{!!l.sub && <T size={12} color={l.alert ? C.red : C.muted}>{l.sub}</T>}</View>
                <T bold color={l.color}>{l.right}</T>
              </Row>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={`Hide ${l.title}`} hitSlop={10} onPress={() => hide(l)} style={{ width: 28, alignItems: 'center' }}>
              <T color={C.muted}>✕</T>
            </Pressable>
          </Row>
        ))}
        {open && more > 0 && <T size={12} color={C.muted}>+{more} more</T>}
      </Card>
      {hiddenCount > 0 && (
        <Pressable accessibilityRole="button" onPress={showAll} style={{ backgroundColor: C.card, borderRadius: 14, paddingVertical: 10, alignItems: 'center' }}>
          <T size={13} color={C.muted}>{hiddenCount} hidden · Show</T>
        </Pressable>
      )}
    </View>
  );
}
