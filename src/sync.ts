// Cloud copy through the Firebase REST API. Data goes under the shop: shops/{code}/catalog (shared) and shops/{code}/branches/{id}/docs (one branch).
import config from '../config.json';
import { backupDone, backupProgress } from './progress';
import { Coll, Row, dirtyRows, getMeta, markClean, mergeRemote, setMeta } from './db';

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
function spaceUrl(space: string) {
  if (space === 'cat') return { parent: shopPath(), cid: 'catalog' };
  const branch = space === 'own' ? getMeta('branch') : space;
  return { parent: `${shopPath()}/branches/${branch}`, cid: 'docs' };
}

let running = false;
export async function sync() {
  if (running || !allowed()) return;
  running = true;
  let started = false;
  try {
    const rows = dirtyRows().filter((r) => r.space === 'cat' || r.space === 'own' ? true : getMeta('role') === 'owner');
    if (rows.length) {
      const headers = { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' };
      const big = rows.length >= 5; // a single sale is too small to announce
      let n = 0;
      for (const row of rows) {
        const { parent, cid } = spaceUrl(row.space);
        await call(`${parent}/${cid}/${row.coll}__${row.id}`, { method: 'PATCH', headers, body: JSON.stringify({ fields: { j: { stringValue: row.json }, u: { integerValue: String(row.updatedAt) } } }) });
        markClean(row);
        n++;
        if (big && (n % 5 === 0 || n === rows.length)) { started = true; backupProgress(n, rows.length); }
      }
      if (big) backupDone(true);
    }
    setMeta('syncedAt', String(Date.now()));
    setMeta('syncError', '');
  } catch (e) {
    if (started) backupDone(false);
    setMeta('syncError', e instanceof Error ? e.message : String(e)); // data stays on the phone and is retried
  } finally { running = false; }
}

/** Fetches what changed in one space since the last time. Only changed rows are read, so it is cheap to repeat. */
async function pullSpace(space: string, headers: Record<string, string>) {
  const key = `pulledAt:${space}`;
  const since = Number(getMeta(key) ?? 0);
  const { parent, cid } = spaceUrl(space);
  const r = await call(`${parent}:runQuery`, {
    method: 'POST', headers,
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: cid }], where: { fieldFilter: { field: { fieldPath: 'u' }, op: 'GREATER_THAN', value: { integerValue: String(since) } } } } }),
  });
  const rows: Row[] = (r as any[]).filter((x) => x.document).map((x) => {
    const d = x.document;
    const [coll, id] = d.name.split('/').pop().split('__');
    return { space, coll: coll as Coll, id, json: d.fields.j.stringValue, updatedAt: Number(d.fields.u.integerValue) };
  });
  if (rows.length) { mergeRemote(rows); setMeta(key, String(Math.max(since, ...rows.map((x) => x.updatedAt)))); }
}

/** Spaces this phone reads: the catalog and its own branch; the owner also reads every branch. */
export function spacesToPull(): string[] {
  if (getMeta('role') !== 'owner') return ['cat', 'own'];
  let ids: string[] = [];
  try { ids = (JSON.parse(getMeta('branches') ?? '[]') as { id: string }[]).map((b) => b.id); } catch { /* none yet */ }
  return ['cat', ...ids];
}

export async function pull() {
  if (!allowed()) return;
  try {
    const headers = { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' };
    for (const space of spacesToPull()) await pullSpace(space, headers);
  } catch { /* no internet: try again later */ }
}

/** Sends our changes first, then fetches the other phones', so nothing of ours is overwritten. */
export async function syncAll() { await sync(); await pull(); }
