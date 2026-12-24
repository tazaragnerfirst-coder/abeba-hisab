// All data lives on the phone (SQLite). Every change is saved at once and marked "dirty" until it reaches the cloud.
// Data is kept in "spaces": 'cat' = the shop's shared catalog and settings, 'own' = this phone's branch,
// and (owner app only) one space per branch id. Prices are shared; stock, sales and the rest belong to a branch.
import * as SQLite from 'expo-sqlite';
import { useSyncExternalStore } from 'react';
import { Item, Line, Move, Note, Sale, Settings, dayKey } from './logic';

type CatDoc = Pick<Item, 'id' | 'kind' | 'name' | 'price' | 'unit' | 'photo' | 'deleted' | 'only'>;
type StockDoc = { id: string; qty: number; sold: number; condition?: Item['condition']; since?: number; price?: number };
type Colls = { items: Item; catalog: CatDoc; stock: StockDoc; sales: Sale; moves: Move; notes: Note; days: { id: string; float: number }; given: { id: string; at: number; amount: number }; counts: { id: string; at: number; kind: string; rows: { name: string; expected: number; counted: number; condition?: string }[] }; settings: Settings };
export type Coll = keyof Colls;

const db = SQLite.openDatabaseSync('abeba.db');

const many = <T>(sql: string, ...params: (string | number | null)[]): T[] => db.getAllSync<T>(sql, ...params);
db.execSync(`PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS docs (space TEXT NOT NULL DEFAULT 'own', coll TEXT, id TEXT, json TEXT, updatedAt INTEGER, dirty INTEGER, PRIMARY KEY (space, coll, id));
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT);`);

// One-time upgrade of data saved by older versions: add the space column, split items into catalog + stock.
if (!db.getAllSync<{ name: string }>('PRAGMA table_info(docs)').some((c) => c.name === 'space')) {
  db.withTransactionSync(() => {
    db.execSync(`CREATE TABLE docs_new (space TEXT NOT NULL DEFAULT 'own', coll TEXT, id TEXT, json TEXT, updatedAt INTEGER, dirty INTEGER, PRIMARY KEY (space, coll, id));
INSERT INTO docs_new SELECT 'own', coll, id, json, updatedAt, dirty FROM docs;
DROP TABLE docs; ALTER TABLE docs_new RENAME TO docs;`);
  });
}
const perBranchPrice = (k: Item['kind']) => k === 'shower' || k === 'extra';
db.withTransactionSync(() => {
  for (const r of db.getAllSync<{ json: string; updatedAt: number; dirty: number }>("SELECT json, updatedAt, dirty FROM docs WHERE coll = 'items'")) {
    const i: Item = JSON.parse(r.json);
    const cat: CatDoc = { id: i.id, kind: i.kind, name: i.name, price: perBranchPrice(i.kind) ? 0 : i.price, ...(i.unit ? { unit: i.unit } : {}), ...(i.photo ? { photo: i.photo } : {}), ...(i.deleted ? { deleted: true } : {}) };
    const st: StockDoc = { id: i.id, qty: i.qty, sold: i.sold, ...(i.condition ? { condition: i.condition } : {}), ...(i.since ? { since: i.since } : {}), ...(perBranchPrice(i.kind) ? { price: i.price } : {}) };
    db.runSync('INSERT OR REPLACE INTO docs VALUES (?, ?, ?, ?, ?, ?)', 'cat', 'catalog', i.id, JSON.stringify(cat), r.updatedAt, r.dirty);
    db.runSync('INSERT OR REPLACE INTO docs VALUES (?, ?, ?, ?, ?, ?)', 'own', 'stock', i.id, JSON.stringify(st), r.updatedAt, r.dirty);
  }
  db.runSync("DELETE FROM docs WHERE coll = 'items'");
  db.runSync("UPDATE docs SET space = 'cat' WHERE coll = 'settings'");
});

db.runSync("UPDATE docs SET space = 'me' WHERE space = '' AND coll = 'notes'"); // owner notes written before they had a space of their own
let version = 0;
const listeners = new Set<() => void>();
const emit = () => { version++; listeners.forEach((l) => l()); };
export const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useData = () => useSyncExternalStore(subscribe, () => version);

// Which branches' data is shown, and where new records go. The worker app only ever has 'own'. The owner app writes to no branch ('').
let view: string[] = ['own'];
let home = 'own';
export function setScope(spaces: string[], writeTo: string) { view = spaces; home = writeTo; emit(); }
export const scope = () => ({ view, home });
const marks = () => view.map(() => '?').join(',');
// The owner's own notes live in their own space 'me', so no branch's notes mix in; a worker's notes stay in the branch.
const spaceOf = (coll: Coll) => (coll === 'settings' || coll === 'catalog' ? 'cat' : coll === 'notes' && home === '' ? 'me' : home);
const viewOf = (coll: Coll) => (coll === 'notes' && home === '' ? ['me'] : view);

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const mergeItem = (c: CatDoc, stocks: StockDoc[]): Item => {
  const one = stocks.length === 1 ? stocks[0] : undefined;
  return {
    id: c.id, kind: c.kind, name: c.name, unit: c.unit, photo: c.photo, deleted: c.deleted, only: c.only,
    price: perBranchPrice(c.kind) ? (stocks.find((x) => x.price)?.price ?? 0) : c.price,
    qty: stocks.reduce((a, x) => a + x.qty, 0), sold: stocks.reduce((a, x) => a + x.sold, 0), condition: one?.condition, since: one?.since,
  };
};
const stocksOf = (id?: string): Map<string, StockDoc[]> => {
  const m = new Map<string, StockDoc[]>();
  const rows = id
    ? db.getAllSync<{ json: string }>(`SELECT json FROM docs WHERE coll = 'stock' AND id = ? AND space IN (${marks()})`, id, ...view)
    : db.getAllSync<{ json: string }>(`SELECT json FROM docs WHERE coll = 'stock' AND space IN (${marks()})`, ...view);
  for (const r of rows) { const d: StockDoc = JSON.parse(r.json); m.set(d.id, [...(m.get(d.id) ?? []), d]); }
  return m;
};

/** An item made 'for this branch' is only seen in that branch (the owner sees it while that branch is in view). */
const seenHere = (c: CatDoc) => !c.only || view.includes(c.only) || (view.includes('own') && getMeta('branch') === c.only);

export function all<C extends Coll>(coll: C): Colls[C][] {
  if (coll === 'items') {
    const st = stocksOf();
    return many<{ json: string }>("SELECT json FROM docs WHERE coll = 'catalog'").map((r) => JSON.parse(r.json) as CatDoc).filter(seenHere).map((c) => mergeItem(c, st.get(c.id) ?? [])) as Colls[C][];
  }
  if (coll === 'settings' || coll === 'catalog') return many<{ json: string }>('SELECT json FROM docs WHERE coll = ?', coll).map((r) => JSON.parse(r.json));
  const v = viewOf(coll);
  return many<{ json: string }>(`SELECT json FROM docs WHERE coll = ? AND space IN (${v.map(() => '?').join(',')})`, coll, ...v).map((r) => JSON.parse(r.json));
}
export function get<C extends Coll>(coll: C, id: string): Colls[C] | undefined {
  if (coll === 'items') {
    const r = db.getFirstSync<{ json: string }>("SELECT json FROM docs WHERE coll = 'catalog' AND id = ?", id);
    return r ? (mergeItem(JSON.parse(r.json), stocksOf(id).get(id) ?? []) as Colls[C]) : undefined;
  }
  const r = coll === 'settings' || coll === 'catalog'
    ? db.getFirstSync<{ json: string }>('SELECT json FROM docs WHERE coll = ? AND id = ?', coll, id)
    : db.getFirstSync<{ json: string }>(`SELECT json FROM docs WHERE coll = ? AND id = ? AND space IN (${viewOf(coll).map(() => '?').join(',')}) ORDER BY space = ? DESC`, coll, id, ...viewOf(coll), home);
  return r ? JSON.parse(r.json) : undefined;
}
/** The space a record lives in (so the owner can change a sale of a branch). */
const spaceFor = (coll: Coll, id: string) => db.getFirstSync<{ space: string }>(`SELECT space FROM docs WHERE coll = ? AND id = ? AND space IN (${marks()})`, coll, id, ...view)?.space ?? home;

function write<D extends { id: string }>(space: string, coll: Coll, doc: D, updatedAt = Date.now(), dirty = 1) {
  db.runSync('INSERT OR REPLACE INTO docs VALUES (?, ?, ?, ?, ?, ?)', space, coll, doc.id, JSON.stringify(doc), updatedAt, dirty);
}
/** Writes only when something changed, so syncing is not triggered for nothing. */
function writeIfChanged<D extends { id: string }>(space: string, coll: Coll, doc: D) {
  const old = db.getFirstSync<{ json: string }>('SELECT json FROM docs WHERE space = ? AND coll = ? AND id = ?', space, coll, doc.id);
  if (old?.json !== JSON.stringify(doc)) write(space, coll, doc);
}
const clean = <T extends object>(o: T): T => JSON.parse(JSON.stringify(o));
export function put<C extends Coll>(coll: C, doc: Colls[C]) {
  if (coll === 'items') {
    const i = doc as Item;
    const per = perBranchPrice(i.kind);
    db.withTransactionSync(() => {
      writeIfChanged('cat', 'catalog', clean({ id: i.id, kind: i.kind, name: i.name, price: per ? 0 : i.price, unit: i.unit, photo: i.photo, deleted: i.deleted, only: i.only }));
      if (home) writeIfChanged(home, 'stock', clean({ id: i.id, qty: i.qty, sold: i.sold, condition: i.condition, since: i.since, price: per ? i.price : undefined }));
    });
  } else write(spaceOf(coll), coll, doc as { id: string });
  emit();
}

export const items = () => all('items').filter((i) => !i.deleted);
export const settings = (): Settings => get('settings', 'main') ?? { id: 'main', markup: 25, lowAt: 3 };

const tracksStock = (k: Item['kind']) => k !== 'shower' && k !== 'asset';
/** Changes one branch's stock record for an item. */
function stockWrite(space: string, itemId: string, change: (s: StockDoc) => StockDoc) {
  const old = db.getFirstSync<{ json: string }>("SELECT json FROM docs WHERE space = ? AND coll = 'stock' AND id = ?", space, itemId);
  write(space, 'stock', clean(change(old ? JSON.parse(old.json) : { id: itemId, qty: 0, sold: 0 })));
}
function moveStock(space: string, lines: Line[], dir: 1 | -1) {
  for (const l of lines) {
    const c = db.getFirstSync<{ json: string }>("SELECT json FROM docs WHERE coll = 'catalog' AND id = ?", l.itemId);
    if (!c) continue;
    const kind: Item['kind'] = JSON.parse(c.json).kind;
    stockWrite(space, l.itemId, (s) => ({ ...s, qty: tracksStock(kind) ? s.qty - dir * l.qty : s.qty, sold: s.sold + dir * l.qty }));
  }
}
export function saveSale(sale: Sale) {
  db.withTransactionSync(() => { write(home, 'sales', sale); moveStock(home, sale.lines, 1); });
  emit();
}
export function cancelSale(id: string) {
  const space = spaceFor('sales', id);
  const r = db.getFirstSync<{ json: string }>("SELECT json FROM docs WHERE space = ? AND coll = 'sales' AND id = ?", space, id);
  const s: Sale | undefined = r ? JSON.parse(r.json) : undefined;
  if (!s || s.cancelledAt) return;
  db.withTransactionSync(() => { write(space, 'sales', { ...s, cancelledAt: Date.now() }); moveStock(space, s.lines, -1); });
  emit();
}
/** Sets the stock to a counted or typed number and keeps a record of the change. */
export function adjustStock(item: Item, to: number, note: string) {
  if (to === item.qty) return;
  db.withTransactionSync(() => {
    write(home, 'moves', { id: newId(), at: Date.now(), itemId: item.id, name: item.name, type: 'adjust', qty: to - item.qty, note });
    stockWrite(home, item.id, (s) => ({ ...s, qty: to }));
  });
  emit();
}
export function stockMove(item: Item, type: Exclude<Move['type'], 'adjust'>, qty: number, extra: Pick<Move, 'photo' | 'note'> = {}) {
  db.withTransactionSync(() => {
    write(home, 'moves', { id: newId(), at: Date.now(), itemId: item.id, name: item.name, type, qty, ...extra });
    stockWrite(home, item.id, (s) => ({ ...s, qty: s.qty + (type === 'in' ? qty : -qty) }));
  });
  emit();
}
/** Stock of one item in each branch (the owner reads these; only the branch's worker changes them). */
export const stockByBranch = (itemId: string): [string, number][] =>
  db.getAllSync<{ space: string; json: string }>("SELECT space, json FROM docs WHERE coll = 'stock' AND id = ?", itemId).map((r) => [r.space, (JSON.parse(r.json) as StockDoc).qty]);
/** The owner sets the shower (or extra) price of one branch. */
export function setBranchPrice(space: string, itemId: string, price: number) {
  stockWrite(space, itemId, (s) => ({ ...s, price }));
  emit();
}
export const branchPrice = (space: string, itemId: string) => {
  const r = db.getFirstSync<{ json: string }>("SELECT json FROM docs WHERE space = ? AND coll = 'stock' AND id = ?", space, itemId);
  return r ? ((JSON.parse(r.json) as StockDoc).price ?? 0) : 0;
};

/** Starting change for a day; falls back to the last one entered. Across branches the figures are added. */
export function floatFor(at: number): number {
  return view.reduce((sum, space) => {
    const today = db.getFirstSync<{ json: string }>("SELECT json FROM docs WHERE space = ? AND coll = 'days' AND id = ?", space, dayKey(at));
    if (today) return sum + JSON.parse(today.json).float;
    const last = db.getFirstSync<{ json: string }>("SELECT json FROM docs WHERE space = ? AND coll = 'days' ORDER BY updatedAt DESC LIMIT 1", space);
    return sum + (last ? JSON.parse(last.json).float : 0);
  }, 0);
}

// Shower and its extras exist from the start; prices are 0 until entered. updatedAt 0 = the cloud copy always wins.
for (const [id, kind, name] of [['shower', 'shower', 'Shower'], ['soap', 'extra', 'Small soap'], ['vatex', 'extra', 'Vatex'], ['scrubber', 'extra', 'Body scrubber'], ['razor', 'extra', 'Razor']] as const) {
  db.runSync('INSERT OR IGNORE INTO docs VALUES (?, ?, ?, ?, 0, 0)', 'cat', 'catalog', id, JSON.stringify({ id, kind, name, price: 0 }));
  db.runSync('INSERT OR IGNORE INTO docs VALUES (?, ?, ?, ?, 0, 0)', 'own', 'stock', id, JSON.stringify({ id, qty: 0, sold: 0 }));
}

// ---- used by sync ----
export const getMeta = (k: string) => db.getFirstSync<{ v: string }>('SELECT v FROM meta WHERE k = ?', k)?.v;
export function setMeta(k: string, v: string) { db.runSync('INSERT OR REPLACE INTO meta VALUES (?, ?)', k, v); emit(); }
export type Row = { space: string; coll: Coll; id: string; json: string; updatedAt: number };
export const dirtyRows = () => many<Row>('SELECT space, coll, id, json, updatedAt FROM docs WHERE dirty = 1');
export const markClean = (r: Row) => db.runSync('UPDATE docs SET dirty = 0 WHERE space = ? AND coll = ? AND id = ? AND updatedAt = ?', r.space, r.coll, r.id, r.updatedAt);
export function mergeRemote(rows: Row[]) {
  db.withTransactionSync(() => {
    for (const r of rows) {
      const local = db.getFirstSync<{ updatedAt: number }>('SELECT updatedAt FROM docs WHERE space = ? AND coll = ? AND id = ?', r.space, r.coll, r.id);
      if (!local || r.updatedAt > local.updatedAt) write(r.space, r.coll, JSON.parse(r.json), r.updatedAt, 0);
    }
  });
  emit();
}
/** Everything on this phone is sent again (after joining a different shop or branch). */
/** Stock records that were never changed have updatedAt 0, so the owner's "newer than" fetch skipped them. Give those with a count a real time and send them. */
export const stampStock = () => db.runSync("UPDATE docs SET updatedAt = ?, dirty = 1 WHERE space = 'own' AND coll = 'stock' AND updatedAt = 0 AND json_extract(json, '$.qty') > 0", Date.now());
/** Another shop or branch is about to use this phone: drop what belongs to the old one (sales, stock, catalog) so it never reaches the new one. */
export function resetLocal() {
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM docs WHERE updatedAt > 0');
    db.runSync("DELETE FROM meta WHERE k LIKE 'pulledAt:%' OR k IN ('members', 'branches', 'syncedAt', 'syncError')");
  });
  emit();
}
/** One space's sales and when anything in it last changed (for the owner's branch list). */
/** Days whose cash was handed to the owner: day key -> amount at the tick. */
export const givenDays = (docs: { id: string; amount: number }[] = all('given')): Record<string, number> => Object.fromEntries(docs.map((g) => [g.id, g.amount]));
export const spaceInfo = (space: string): { sales: Sale[]; given: Record<string, number>; lastAt: number } => ({
  given: givenDays(many<{ json: string }>("SELECT json FROM docs WHERE space = ? AND coll = 'given'", space).map((r) => JSON.parse(r.json))),
  sales: many<{ json: string }>("SELECT json FROM docs WHERE space = ? AND coll = 'sales'", space).map((r) => JSON.parse(r.json)),
  lastAt: db.getFirstSync<{ m: number | null }>('SELECT MAX(updatedAt) AS m FROM docs WHERE space = ?', space)?.m ?? 0,
});
/** Pending (unsent) changes on this phone. */
export const pendingCount = () => db.getFirstSync<{ n: number }>('SELECT COUNT(*) AS n FROM docs WHERE dirty = 1')?.n ?? 0;
export const markAllDirty = () => { stampStock(); db.runSync("UPDATE docs SET dirty = 1 WHERE updatedAt > 0 AND space IN ('own', 'cat')"); emit(); };

export const syncedSaleIds = (space: string) => db.getAllSync<{ id: string }>("SELECT id FROM docs WHERE space = ? AND coll = 'sales' AND dirty = 0", space).map((r) => r.id);
export function dropSales(space: string, ids: string[]) {
  for (const id of ids) db.runSync("DELETE FROM docs WHERE space = ? AND coll = 'sales' AND id = ? AND dirty = 0", space, id);
  if (ids.length) emit();
}
