// Cloud copy through the Firebase REST API. Data goes under the shop: shops/{code}/catalog (shared) and shops/{code}/branches/{id}/docs (one branch).
import config from '../config.json';
import { backupDone, backupProgress } from './progress';
import { prune } from './prune';
import { Coll, Row, dirtyRows, getMeta, markClean, mergeRemote, setMeta } from './db';

const HOUR = 3600000;
export const cloudReady = !!(config.firebaseApiKey && config.firebaseProjectId);
export const root = () => `https://firestore.googleapis.com/v1/projects/${config.firebaseProjectId}/databases/(default)/documents`;
export const shopPath = () => `${root()}/shops/${getMeta('shop')}`;
export const signedIn = () => !!(cloudReady && getMeta('refresh') && getMeta('shop'));
/** Whether this phone may send and fetch data: the owner always, a worker once approved. */
export const allowed = () => signedIn() && (getMeta('role') === 'owner' || getMeta('status') === 'approved');

export async function call(url: string, init?: RequestInit) {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 20000);
  try {
    const res = await fetch(url, { ...init, signal: abort.signal });
    const server = Date.parse(res.headers.get('date') ?? ''); // the server's clock tells whether this phone's date is wrong
    if (server) { const skew = Math.round((Date.now() - server) / 60000); if (String(skew) !== getMeta('skewMin')) setMeta('skewMin', String(skew)); }
    const body = await res.json();
    if (!res.ok) throw new Error(body?.error?.message ?? `HTTP ${res.status}`);
    return body;
  } finally { clearTimeout(timer); }
}

export async function token(): Promise<string> {
  const r = await call(`https://securetoken.googleapis.com/v1/token?key=${config.firebaseApiKey}`, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(getMeta('refresh')!)}`,
  });
  return r.id_token;
}

/** Where a space lives in the cloud: the collection that holds its documents, and the parent used for queries. */
export function spacePath(space: string) {
  if (space === 'cat') return { parent: shopPath(), cid: 'catalog' };
  const branch = space === 'own' ? getMeta('branch') : space;
  return { parent: `${shopPath()}/branches/${branch}`, cid: 'docs' };
}

// how many sends/fetches are running right now (the status pill on the home page shows it)
let working = 0;
const workWatchers = new Set<() => void>();
const work = (d: number) => { working += d; workWatchers.forEach((f) => f()); };
export const watchWork = (f: () => void) => { workWatchers.add(f); return () => { workWatchers.delete(f); }; };
export const isWorking = () => working > 0;

/** What the status pill shows while data moves: which way, and how far (0 to 1). null when nothing is moving. */
export type Progress = { dir: 'send' | 'receive'; pct: number } | null;
let progress: Progress = null;
const setProgress = (p: Progress) => { progress = p; workWatchers.forEach((f) => f()); };
const endProgress = (dir: 'send' | 'receive') => { if (progress?.dir === dir) setProgress(null); };
export const getProgress = () => progress;

let running = false;
export async function sync() {
  if (running || !allowed()) return;
  running = true;
  work(1);
  let started = false;
  try {
    const rows = dirtyRows().filter((r) => r.space === 'cat' || r.space === 'own' ? true : getMeta('role') === 'owner');
    if (rows.length) {
      const headers = { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' };
      const big = rows.length >= 5; // a single sale is too small to announce
      let n = 0;
      setProgress({ dir: 'send', pct: 0 });
      for (const row of rows) {
        const { parent, cid } = spacePath(row.space);
        await call(`${parent}/${cid}/${row.coll}__${row.id}`, { method: 'PATCH', headers, body: JSON.stringify({ fields: { j: { stringValue: row.json }, u: { integerValue: String(row.updatedAt) } } }) });
        markClean(row);
        n++;
        setProgress({ dir: 'send', pct: n / rows.length });
        if (big && (n % 5 === 0 || n === rows.length)) { started = true; backupProgress(n, rows.length); }
      }
      if (big) backupDone(true);
    }
    setMeta('syncedAt', String(Date.now()));
    setMeta('syncError', '');
  } catch (e) {
    if (started) backupDone(false);
    setMeta('syncError', e instanceof Error ? e.message : String(e)); // data stays on the phone and is retried
  } finally { running = false; endProgress('send'); work(-1); }
}

/** Fetches what changed in one space since the last time. Only changed rows are read, so it is cheap to repeat. */
async function pullSpace(space: string, headers: Record<string, string>) {
  const key = `pulledAt:${space}`;
  const now = Date.now();
  // Once in a while look further back: a phone that was offline sends changes older than what we have already seen.
  const fullKey = `pulledFull:${space}`;
  const full = now - Number(getMeta(fullKey) ?? 0) > 12 * HOUR;
  const seen = Math.min(Number(getMeta(key) ?? 0), now);
  const since = full ? Math.max(0, seen - 7 * 24 * HOUR) : seen;
  const { parent, cid } = spacePath(space);
  const r = await call(`${parent}:runQuery`, {
    method: 'POST', headers,
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: cid }], where: { fieldFilter: { field: { fieldPath: 'u' }, op: 'GREATER_THAN', value: { integerValue: String(since) } } } } }),
  });
  const rows: Row[] = (r as any[]).filter((x) => x.document).map((x) => {
    const d = x.document;
    const [coll, id] = d.name.split('/').pop().split('__');
    return { space, coll: coll as Coll, id, json: d.fields.j.stringValue, updatedAt: Number(d.fields.u.integerValue) };
  });
  if (rows.length) mergeRemote(rows);
  if (full) setMeta(fullKey, String(now));
  // a row stamped in the future (a phone with a wrong date) must not push "seen" past now, or later changes would be skipped
  setMeta(key, String(Math.min(now, Math.max(seen, ...rows.map((x) => x.updatedAt)))));
}

/** Spaces this phone reads: the catalog and its own branch; the owner also reads every branch. */
export function spacesToPull(): string[] {
  if (getMeta('role') !== 'owner') return ['cat', 'own'];
  let ids: string[] = [];
  try { ids = (JSON.parse(getMeta('branches') ?? '[]') as { id: string }[]).map((b) => b.id); } catch { /* none yet */ }
  return ['cat', 'me', ...ids];
}

export async function pull() {
  if (!allowed()) return;
  work(1);
  try {
    const headers = { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' };
    const spaces = spacesToPull();
    setProgress({ dir: 'receive', pct: 0 });
    for (let i = 0; i < spaces.length; i++) { await pullSpace(spaces[i], headers); setProgress({ dir: 'receive', pct: (i + 1) / (spaces.length + 1) }); }
    await prune(headers);
  } catch { /* no internet: try again later */ } finally { endProgress('receive'); work(-1); }
}

/** Sends our changes first, then fetches the other phones', so nothing of ours is overwritten. */
export async function syncAll() { await sync(); await pull(); }

/** True when this phone's clock is more than a day away from the server's, so its sales would not reach the others. */
export const clockOff = () => Math.abs(Number(getMeta('skewMin') ?? 0)) > 24 * 60;
