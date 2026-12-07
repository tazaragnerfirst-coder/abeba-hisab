// All data lives on the phone (SQLite). Every change is saved at once and marked "dirty" until it reaches the cloud.
import * as SQLite from 'expo-sqlite';
import { useSyncExternalStore } from 'react';
import { Item, Line, Move, Note, Sale, Settings, dayKey } from './logic';

type Colls = { items: Item; sales: Sale; moves: Move; notes: Note; days: { id: string; float: number }; counts: { id: string; at: number; kind: string; rows: { name: string; expected: number; counted: number; condition?: string }[] }; settings: Settings };
export type Coll = keyof Colls;

const db = SQLite.openDatabaseSync('abeba.db');
db.execSync(`PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS docs (coll TEXT, id TEXT, json TEXT, updatedAt INTEGER, dirty INTEGER, PRIMARY KEY (coll, id));
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT);`);

let version = 0;
const listeners = new Set<() => void>();
const emit = () => { version++; listeners.forEach((l) => l()); };
export const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useData = () => useSyncExternalStore(subscribe, () => version);

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function all<C extends Coll>(coll: C): Colls[C][] {
  return db.getAllSync<{ json: string }>('SELECT json FROM docs WHERE coll = ?', coll).map((r) => JSON.parse(r.json));
}
export function get<C extends Coll>(coll: C, id: string): Colls[C] | undefined {
  const r = db.getFirstSync<{ json: string }>('SELECT json FROM docs WHERE coll = ? AND id = ?', coll, id);
  return r ? JSON.parse(r.json) : undefined;
}
function write<D extends { id: string }>(coll: Coll, doc: D, updatedAt = Date.now(), dirty = 1) {
  db.runSync('INSERT OR REPLACE INTO docs VALUES (?, ?, ?, ?, ?)', coll, doc.id, JSON.stringify(doc), updatedAt, dirty);
}
export function put<C extends Coll>(coll: C, doc: Colls[C]) { write(coll, doc); emit(); }

export const items = () => all('items').filter((i) => !i.deleted);
export const settings = (): Settings => get('settings', 'main') ?? { id: 'main', markup: 25, lowAt: 3 };

const tracksStock = (i: Item) => i.kind !== 'shower' && i.kind !== 'asset';
function moveStock(lines: Line[], dir: 1 | -1) {
  for (const l of lines) {
    const i = get('items', l.itemId);
    if (i) write('items', { ...i, qty: tracksStock(i) ? i.qty - dir * l.qty : i.qty, sold: i.sold + dir * l.qty });
  }
}
export function saveSale(sale: Sale) {
  db.withTransactionSync(() => { write('sales', sale); moveStock(sale.lines, 1); });
  emit();
}
export function cancelSale(id: string) {
  const s = get('sales', id);
  if (!s || s.cancelledAt) return;
  db.withTransactionSync(() => { write('sales', { ...s, cancelledAt: Date.now() }); moveStock(s.lines, -1); });
  emit();
}
/** Sets the stock to a counted or typed number and keeps a record of the change. */
export function adjustStock(item: Item, to: number, note: string) {
  if (to === item.qty) return;
  db.withTransactionSync(() => {
    write('moves', { id: newId(), at: Date.now(), itemId: item.id, name: item.name, type: 'adjust', qty: to - item.qty, note });
    write('items', { ...item, qty: to });
  });
  emit();
}
export function stockMove(item: Item, type: Exclude<Move['type'], 'adjust'>, qty: number, extra: Pick<Move, 'photo' | 'note'> = {}) {
  db.withTransactionSync(() => {
    write('moves', { id: newId(), at: Date.now(), itemId: item.id, name: item.name, type, qty, ...extra });
    write('items', { ...item, qty: item.qty + (type === 'in' ? qty : -qty) });
  });
  emit();
}

/** Starting change for a day; falls back to the last one entered. */
export function floatFor(at: number): number {
  const today = get('days', dayKey(at));
  if (today) return today.float;
  const last = db.getFirstSync<{ json: string }>("SELECT json FROM docs WHERE coll = 'days' ORDER BY updatedAt DESC LIMIT 1");
  return last ? JSON.parse(last.json).float : 0;
}

// Shower and its extras exist from the start; prices are 0 until entered. updatedAt 0 = the cloud copy always wins.
for (const [id, kind, name] of [['shower', 'shower', 'Shower'], ['soap', 'extra', 'Small soap'], ['vatex', 'extra', 'Vatex'], ['scrubber', 'extra', 'Body scrubber'], ['razor', 'extra', 'Razor']] as const) {
  const doc: Item = { id, kind, name, price: 0, qty: 0, sold: 0 };
  db.runSync('INSERT OR IGNORE INTO docs VALUES (?, ?, ?, 0, 0)', 'items', id, JSON.stringify(doc));
}

// ---- used by sync ----
export const getMeta = (k: string) => db.getFirstSync<{ v: string }>('SELECT v FROM meta WHERE k = ?', k)?.v;
export function setMeta(k: string, v: string) { db.runSync('INSERT OR REPLACE INTO meta VALUES (?, ?)', k, v); emit(); }
export type Row = { coll: Coll; id: string; json: string; updatedAt: number };
export const dirtyRows = () => db.getAllSync<Row>('SELECT coll, id, json, updatedAt FROM docs WHERE dirty = 1');
export const markClean = (r: Row) => db.runSync('UPDATE docs SET dirty = 0 WHERE coll = ? AND id = ? AND updatedAt = ?', r.coll, r.id, r.updatedAt);
export function mergeRemote(rows: Row[]) {
  db.withTransactionSync(() => {
    for (const r of rows) {
      const local = db.getFirstSync<{ updatedAt: number }>('SELECT updatedAt FROM docs WHERE coll = ? AND id = ?', r.coll, r.id);
      if (!local || r.updatedAt > local.updatedAt) write(r.coll, JSON.parse(r.json), r.updatedAt, 0);
    }
  });
  emit();
}
export const markAllDirty = () => db.runSync('UPDATE docs SET dirty = 1 WHERE updatedAt > 0');
