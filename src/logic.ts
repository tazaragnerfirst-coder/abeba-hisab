// Pure money / date rules. No React Native imports, so it can be tested with node.
export type Kind = 'flower' | 'pot' | 'supply' | 'shower' | 'extra' | 'asset';
export type Item = { id: string; kind: Kind; name: string; price: number; qty: number; sold: number; unit?: string; photo?: string; condition?: 'OK' | 'Damaged' | 'Missing'; since?: number; deleted?: boolean; only?: string };
export type Line = { itemId: string; name: string; qty: number; ask: number; min: number; note?: string; was?: number };
export type Sale = { id: string; at: number; lines: Line[]; agreed: number; received: number; change: 'returned' | 'left' | 'forgot'; method: 'cash' | 'telebirr' | 'bank'; returnedAt?: number; cancelledAt?: number; short?: number; shortPaidAt?: number; tag?: string; credit?: boolean; payments?: Payment[] };
/** Money a customer paid later for a sale that was not paid in full. */
export type Payment = { at: number; amount: number };
export type Move = { id: string; at: number; itemId: string; name: string; type: 'in' | 'out' | 'damaged' | 'adjust'; qty: number; photo?: string; note?: string }; // adjust: qty is the signed change
export type Note = { id: string; at: number; text: string; photo?: string; deleted?: boolean };
export type Settings = { id: string; markup: number; lowAt: number };

/** price = the lowest price. Flowers, pots and supplies are asked higher, rounded up to 10. */
export const askPrice = (item: Pick<Item, 'kind' | 'price'>, markup: number) =>
  item.kind === 'flower' || item.kind === 'pot' || item.kind === 'supply' ? Math.ceil((item.price * (100 + markup)) / 100 / 10) * 10 : item.price;

export const lineOf = (i: Item, markup: number, qty = 1): Line => ({ itemId: i.id, name: i.name, qty, ask: askPrice(i, markup), min: i.price });

/** Amounts a customer is likely to hand over: the bill rounded up to the next notes. */
export const cashOptions = (bill: number) =>
  bill > 0 ? [...new Set([50, 100, 200, 500, 1000].map((n) => Math.ceil(bill / n) * n))].filter((v) => v > bill).slice(0, 4) : [];

export const totals = (lines: Line[]) => ({
  ask: lines.reduce((s, l) => s + l.ask * l.qty, 0),
  min: lines.reduce((s, l) => s + l.min * l.qty, 0),
});
export const changeOf = (s: Pick<Sale, 'agreed' | 'received' | 'method'>) => Math.max(0, s.received - s.agreed); // what the customer gave above the price, by cash or by transfer

// ---- Money not paid yet, and cash handed to the owner ----
/** What the customer has paid later so far. An old sale marked "Paid" in one tap counts as fully paid. */
export const paidLater = (s: Sale) => (s.payments?.length ? s.payments.reduce((a, p) => a + p.amount, 0) : s.shortPaidAt ? s.short ?? 0 : 0);
/** What the customer still owes for this sale. */
export const owed = (s: Sale) => (s.cancelledAt ? 0 : Math.max(0, (s.short ?? 0) - paidLater(s)));
/** Adds a payment (never more than what is owed). */
export const addPayment = (s: Sale, amount: number, at: number): Sale => {
  const a = Math.min(Math.max(0, Math.round(amount)), owed(s));
  return a > 0 ? { ...s, payments: [...(s.payments ?? []), { at, amount: a }] } : s;
};
/** Cash from this sale that sits with the worker (a transfer or a credit sale has none). Change given back is not counted. */
export const kept = (s: Sale) => {
  if (s.cancelledAt || s.method !== 'cash') return 0;
  const over = Math.max(0, s.received - s.agreed);
  return Math.max(0, s.received - (s.change === 'returned' ? over : s.change === 'forgot' && s.returnedAt ? over : 0));
};
/** The cash the worker holds for each day: cash sales of that day plus payments received that day. */
export function cashByDay(sales: Sale[]): Map<string, number> {
  const by = new Map<string, number>();
  const add = (key: string, v: number) => v > 0 && by.set(key, (by.get(key) ?? 0) + v);
  for (const s of sales) {
    if (s.cancelledAt) continue;
    add(dayKey(s.at), kept(s));
    for (const p of s.payments ?? []) add(dayKey(p.at), p.amount);
  }
  return by;
}
/** What a day's tick says: how much cash was handed to the owner when it was ticked (0 = not given). */
export type GivenDays = Record<string, number>;
/** Cash not yet given to the owner: for each day, what was held minus what was ticked as given. */
export const toGive = (sales: Sale[], given: GivenDays) => [...cashByDay(sales)].reduce((a, [k, v]) => a + Math.max(0, v - (given[k] ?? 0)), 0);
/** Day keys that still wait for the tick, oldest first. */
export const daysNotGiven = (sales: Sale[], given: GivenDays) => [...cashByDay(sales)].filter(([k, v]) => v > (given[k] ?? 0)).map(([k]) => k).sort();
/** When the oldest cash that still waits for the tick was taken (for the warning when it waits for days). */
export function oldestNotGiven(sales: Sale[], given: GivenDays): number {
  const waiting = new Set(daysNotGiven(sales, given));
  const times = sales.filter((s) => !s.cancelledAt).flatMap((s) => [s.at, ...(s.payments ?? []).map((p) => p.at)]).filter((t) => waiting.has(dayKey(t)));
  return times.length ? Math.min(...times) : Infinity;
}
/** A sale whose day was handed to the owner can no longer be cancelled. */
export const isLocked = (s: Sale, given: GivenDays) => (given[dayKey(s.at)] ?? 0) > 0;

export const describe = (lines: Line[]) => lines.map((l) => (l.qty > 1 ? `${l.name} x${l.qty}` : l.name)).join(' + ');

/** The day's figures for the screens and the report; empty (zero) ones are left out. */
export function figures(s: ReturnType<typeof summary>): [string, number][] {
  const rows: [string, number][] = [['Starting change', s.float], [`Sales (${s.count})`, s.total], ['Extra above minimum', s.extra], ['Change left by customers', s.left], ['Forgotten change', s.forgot], ['Returned to customers', s.returned], ['Telebirr', s.telebirr], ['Bank', s.bank], ['Short (not paid)', s.short], ['Short paid back', s.shortPaid]];
  return rows.filter(([, v]) => v !== 0);
}
export const howPaid = (s: Sale) => (s.cancelledAt ? 'Cancelled' : s.method === 'telebirr' ? 'Telebirr' : s.method === 'bank' ? 'Bank' : s.credit ? `Credit${owed(s) === 0 ? ' (paid)' : ''}` : s.short ? `Cash · short ${s.short}${owed(s) === 0 ? ' (paid)' : ''}` : 'Cash') + (s.tag ? ` · ${s.tag}` : '');

/** Damaged records of the same name, added up; newest first. */
export function groupDamaged(moves: Move[], nameOf: (m: Move) => string) {
  const groups = new Map<string, { name: string; qty: number; records: Move[] }>();
  for (const m of moves.filter((x) => x.type === 'damaged').sort((a, b) => b.at - a.at)) {
    const name = nameOf(m).trim();
    const key = name.toLowerCase();
    const g = groups.get(key) ?? { name, qty: 0, records: [] };
    g.qty += m.qty;
    g.records.push(m);
    groups.set(key, g);
  }
  return [...groups.values()];
}

// ---- Ethiopian calendar and clock ----
export const MONTHS = ['Meskerem', 'Tikimt', 'Hidar', 'Tahsas', 'Tir', 'Yekatit', 'Megabit', 'Miazia', 'Ginbot', 'Sene', 'Hamle', 'Nehase', 'Pagume'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export type EthDate = { year: number; month: number; day: number };
export function ethDate(at: number): EthDate {
  const d = new Date(at);
  const days = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  const jdn = days + 2440588;
  const r = (jdn - 1723856) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  return {
    year: 4 * Math.floor((jdn - 1723856) / 1461) + Math.floor(r / 365) - Math.floor(r / 1460),
    month: Math.floor(n / 30) + 1,
    day: (n % 30) + 1,
  };
}
export const dayKey = (at: number) => { const e = ethDate(at); return `${e.year}-${e.month}-${e.day}`; };
export const dateText = (at: number) => { const e = ethDate(at); return `${WEEKDAYS[new Date(at).getDay()]}, ${MONTHS[e.month - 1]} ${e.day}, ${e.year}`; };
const partOf = (h: number) => (h >= 6 && h < 12 ? 'morning' : h >= 12 && h < 18 ? 'day' : h >= 18 ? 'evening' : 'night');
export function timeText(at: number) {
  const d = new Date(at);
  const h = d.getHours();
  return `${((h + 6) % 12) || 12}:${String(d.getMinutes()).padStart(2, '0')} ${partOf(h)}`;
}
/** This moment, `daysAgo` days back (the clock time stays the same). */
export function dayAt(daysAgo: number, now = Date.now()) {
  const d = new Date(now);
  d.setDate(d.getDate() - daysAgo);
  return d.getTime();
}
/** Short day for a chip: Sat, Hidar 25 */
export const shortDay = (at: number) => { const e = ethDate(at); return `${WEEKDAYS[new Date(at).getDay()].slice(0, 3)}, ${MONTHS[e.month - 1]} ${e.day}`; };

// ---- Day summary ----
export function summary(sales: Sale[], key: string, float: number) {
  const live = sales.filter((s) => !s.cancelledAt);
  const today = live.filter((s) => dayKey(s.at) === key);
  const sum = (list: Sale[], f: (s: Sale) => number) => list.reduce((a, s) => a + f(s), 0);
  const total = sum(today, (s) => s.agreed);
  const extra = sum(today, (s) => Math.max(0, s.agreed - totals(s.lines).min));
  const left = sum(today, (s) => (s.change === 'left' ? changeOf(s) : 0));
  const forgot = sum(today, (s) => (s.change === 'forgot' ? changeOf(s) : 0));
  const returned = sum(live.filter((s) => s.change === 'forgot' && s.returnedAt && dayKey(s.returnedAt) === key), changeOf);
  // what arrived by transfer is the amount received; it is not in the drawer, whatever its size
  const telebirr = sum(today.filter((s) => s.method === 'telebirr'), (s) => s.received);
  const bank = sum(today.filter((s) => s.method === 'bank'), (s) => s.received);
  const transferred = sum(today.filter((s) => s.method !== 'cash'), (s) => s.agreed);
  // paid less than agreed: not in the drawer until the customer brings it
  const short = sum(today, (s) => s.short ?? 0);
  const shortPaid = sum(live, (s) => (s.payments ?? []).filter((p) => dayKey(p.at) === key).reduce((a, p) => a + p.amount, 0) + (!s.payments?.length && s.shortPaidAt && dayKey(s.shortPaidAt) === key ? s.short ?? 0 : 0));
  // money that really sat in the drawer: left / forgotten change of cash sales only; a transfer overpayment given back in cash leaves the drawer
  const heldLeft = sum(today.filter((s) => s.method === 'cash'), (s) => (s.change === 'left' ? changeOf(s) : 0));
  const heldForgot = sum(today.filter((s) => s.method === 'cash'), (s) => (s.change === 'forgot' ? changeOf(s) : 0));
  const refunded = sum(today.filter((s) => s.method !== 'cash' && s.change === 'returned'), changeOf);
  return { count: today.length, total, extra, left, forgot, returned, telebirr, bank, float, short, shortPaid, cash: float + total - transferred + heldLeft + heldForgot - refunded - returned - short + shortPaid };
}

// ---- Owner figures ----
export type Period = 'today' | 'week' | 'month';

/** Sales that fall inside the period (cancelled sales are left out). */
export function inPeriod(sales: Sale[], period: Period, now = Date.now()): Sale[] {
  const live = sales.filter((s) => !s.cancelledAt);
  if (period === 'today') return live.filter((s) => dayKey(s.at) === dayKey(now));
  if (period === 'week') {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - 6);
    return live.filter((s) => s.at >= start.getTime());
  }
  const e = ethDate(now);
  return live.filter((s) => { const x = ethDate(s.at); return x.year === e.year && x.month === e.month; });
}

/** What was sold in the period and how it was paid. `cash` is what was taken in cash, not what is in the drawer. */
export function periodStats(list: Sale[]) {
  const by = (m: Sale['method']) => list.filter((s) => s.method === m).reduce((a, s) => a + (m === 'cash' ? s.agreed : s.received), 0);
  const count = new Map<string, number>();
  for (const s of list) for (const l of s.lines) count.set(l.name, (count.get(l.name) ?? 0) + l.qty);
  const top = [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8);
  return { count: list.length, total: list.reduce((a, s) => a + s.agreed, 0), cash: by('cash'), telebirr: by('telebirr'), bank: by('bank'), top };
}

/** Total sales for each of the last `n` days, oldest first. */
export function lastDays(sales: Sale[], n: number, now = Date.now()) {
  return Array.from({ length: n }, (_, i) => {
    const at = dayAt(n - 1 - i, now);
    return { at, day: ethDate(at).day, total: summary(sales, dayKey(at), 0).total };
  });
}

/** Percent change from yesterday to today, or null when yesterday had nothing. */
// Only when both days had sales; comparing with nothing says nothing.
export const change = (today: number, yesterday: number) => (today > 0 && yesterday > 0 ? Math.round(((today - yesterday) / yesterday) * 100) : null);
