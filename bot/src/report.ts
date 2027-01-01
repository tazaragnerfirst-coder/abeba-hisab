// The texts the bot sends. Pure functions: the same money rules as the app (src/logic.ts), no network.
import { dateText, dayKey, summary, toGive, type Sale } from '../../src/logic.ts';
import type { BranchData, CatDoc, Shop } from './cloud.ts';

/** The shop works on East Africa Time (UTC+3); the phones' day rules read the local clock, so times are moved by 3 hours first. */
const EAT = 3 * 3600000;
const shiftSale = (s: Sale): Sale => ({
  ...s, at: s.at + EAT,
  ...(s.returnedAt ? { returnedAt: s.returnedAt + EAT } : {}),
  ...(s.cancelledAt ? { cancelledAt: s.cancelledAt + EAT } : {}),
  ...(s.shortPaidAt ? { shortPaidAt: s.shortPaidAt + EAT } : {}),
  ...(s.payments ? { payments: s.payments.map((p) => ({ ...p, at: p.at + EAT })) } : {}),
});
const money = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const salesOf = (d: BranchData) => d.sales.map(shiftSale);
const LIMIT = 3800; // Telegram stops a message at 4096 characters
const fit = (lines: string[]) => { const t = lines.join('\n'); return t.length <= LIMIT ? t : `${t.slice(0, LIMIT)}\n...`; };

export function todayText(shop: Shop, now = Date.now()): string {
  const at = now + EAT, key = dayKey(at);
  const every = shop.branches.flatMap((b) => salesOf(shop.data[b.id] ?? { sales: [], stock: {}, given: {} }));
  const s = summary(every, key, 0);
  const lines = [`Today, ${dateText(at)}`, '', `Sales ${money(s.total)} (${s.count})`, `Cash ${money(s.cash)}  Telebirr ${money(s.telebirr)}  Bank ${money(s.bank)}`];
  if (s.short > 0) lines.push(`Not paid (short) ${money(s.short)}`);
  return fit(lines);
}

export function branchesText(shop: Shop, now = Date.now()): string {
  const at = now + EAT, key = dayKey(at);
  const lines = [`Branches today, ${dateText(at)}`];
  if (!shop.branches.length) lines.push('', 'No branches yet.');
  for (const b of shop.branches) {
    const d = shop.data[b.id] ?? { sales: [], stock: {}, given: {} };
    const sales = salesOf(d);
    const s = summary(sales, key, 0);
    const give = toGive(sales, d.given);
    lines.push('', `${b.name}: ${money(s.total)} (${s.count} sales)`, `  Cash ${money(s.cash)}  Telebirr ${money(s.telebirr)}  Bank ${money(s.bank)}${s.short > 0 ? `  Not paid ${money(s.short)}` : ''}`);
    if (give > 0) lines.push(`  Cash waiting to be handed over: ${money(give)}`);
  }
  return fit(lines);
}

export type StockRow = { item: CatDoc; qty: number; cells: [string, number][] };
const tracked = (k: CatDoc['kind']) => k === 'flower' || k === 'pot' || k === 'supply' || k === 'extra';

/** What is left of each item, added up over the branches that count it (as the Stock page of the owner app does). */
export function stockRows(shop: Shop): StockRow[] {
  const rows: StockRow[] = [];
  for (const item of shop.catalog) {
    if (item.deleted || !tracked(item.kind)) continue;
    const cells: [string, number][] = [];
    for (const b of shop.branches) {
      if (item.only && item.only !== b.id) continue;
      const st = shop.data[b.id]?.stock[item.id];
      if (item.kind === 'extra' && !(st?.price && st.price > 0)) continue; // an extra is sold only where the branch set its price
      cells.push([b.name, st?.qty ?? 0]);
    }
    if (item.kind === 'extra' && !cells.length) continue;
    rows.push({ item, qty: cells.reduce((a, [, q]) => a + q, 0), cells });
  }
  return rows.sort((a, b) => a.item.name.localeCompare(b.item.name));
}
const isOut = (r: StockRow) => r.qty <= 0;
const isLow = (r: StockRow, lowAt: number) => r.qty > 0 && r.qty <= lowAt;
const where = (r: StockRow) => r.cells.map(([n, q]) => `${n} ${q}`).join(', ');

export function stockText(shop: Shop): string {
  const rows = stockRows(shop);
  const out = rows.filter(isOut), low = rows.filter((r) => isLow(r, shop.lowAt));
  const lines = ['Stock', '', `Out of stock: ${out.length}   Running low: ${low.length}`];
  if (out.length) lines.push('', 'Out of stock', ...out.map((r) => `- ${r.item.name}${r.cells.length > 1 ? ` (${where(r)})` : ''}`));
  if (low.length) lines.push('', 'Running low', ...low.map((r) => `- ${r.item.name}: ${r.qty} left (${where(r)})`));
  if (!out.length && !low.length) lines.push('', 'All fine.');
  return fit(lines);
}

// ---- alerts ----
export type AlertState = { out: string[]; low: string[]; given: Record<string, number> };
export function alertState(shop: Shop): AlertState {
  const rows = stockRows(shop);
  return {
    out: rows.filter(isOut).map((r) => r.item.id),
    low: rows.filter((r) => isLow(r, shop.lowAt)).map((r) => r.item.id),
    given: Object.fromEntries(shop.branches.map((b) => [b.id, Object.values(shop.data[b.id]?.given ?? {}).reduce((a, n) => a + n, 0)])),
  };
}

/** What is new since the last look: items that just ran out or low, and cash a worker just handed over. Empty when nothing changed. */
export function alertTexts(prev: AlertState, next: AlertState, shop: Shop): string[] {
  const rows = new Map(stockRows(shop).map((r) => [r.item.id, r]));
  const name = (id: string) => rows.get(id)?.item.name ?? id;
  const out: string[] = [];
  const newOut = next.out.filter((id) => !prev.out.includes(id));
  const newLow = next.low.filter((id) => !prev.low.includes(id) && !prev.out.includes(id));
  if (newOut.length) out.push(`Out of stock:\n${newOut.map((id) => `- ${name(id)}`).join('\n')}`);
  if (newLow.length) out.push(`Running low:\n${newLow.map((id) => `- ${name(id)}: ${rows.get(id)?.qty} left`).join('\n')}`);
  for (const b of shop.branches) {
    const d = (next.given[b.id] ?? 0) - (prev.given[b.id] ?? 0);
    if (d > 0) out.push(`${b.name} handed over cash: ${money(d)}`);
  }
  return out;
}
