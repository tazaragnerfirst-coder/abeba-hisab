// Cloud copy through the Firebase REST API: sign in once, then unsent changes go up whenever there is internet.
import config from '../config.json';
import { backupDone, backupProgress } from './progress';
import { Coll, Row, dirtyRows, getMeta, markAllDirty, markClean, mergeRemote, setMeta } from './db';

export const cloudReady = !!(config.firebaseApiKey && config.firebaseProjectId);
const base = () => `https://firestore.googleapis.com/v1/projects/${config.firebaseProjectId}/databases/(default)/documents/users/${getMeta('uid')}/docs`;

async function call(url: string, init?: RequestInit) {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 20000);
  try {
    const res = await fetch(url, { ...init, signal: abort.signal });
    const body = await res.json();
    if (!res.ok) throw new Error(body?.error?.message ?? `HTTP ${res.status}`);
    return body;
  } finally { clearTimeout(timer); }
}

export async function signIn(email: string, password: string) {
  const r = await call(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${config.firebaseApiKey}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email.trim(), password, returnSecureToken: true }),
  });
  const otherAccount = getMeta('uid') !== r.localId;
  setMeta('uid', r.localId);
  setMeta('refresh', r.refreshToken);
  await restore();
  if (otherAccount) markAllDirty();
  await sync();
}

async function token(): Promise<string> {
  const r = await call(`https://securetoken.googleapis.com/v1/token?key=${config.firebaseApiKey}`, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(getMeta('refresh')!)}`,
  });
  return r.id_token;
}

export async function restore() {
  const auth = { Authorization: `Bearer ${await token()}` };
  let page = '';
  do {
    const r = await call(`${base()}?pageSize=300${page ? `&pageToken=${page}` : ''}`, { headers: auth });
    const rows: Row[] = (r.documents ?? []).map((d: any) => {
      const [coll, id] = d.name.split('/').pop().split('__');
      return { coll: coll as Coll, id, json: d.fields.j.stringValue, updatedAt: Number(d.fields.u.integerValue) };
    });
    mergeRemote(rows);
    page = r.nextPageToken ?? '';
  } while (page);
}

let running = false;
export async function sync() {
  if (running || !cloudReady || !getMeta('refresh')) return;
  running = true;
  let started = false;
  try {
    const rows = dirtyRows();
    if (rows.length) {
      const headers = { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' };
      const big = rows.length >= 5; // a single sale is too small to announce
      let n = 0;
      for (const row of rows) {
        await call(`${base()}/${row.coll}__${row.id}`, { method: 'PATCH', headers, body: JSON.stringify({ fields: { j: { stringValue: row.json }, u: { integerValue: String(row.updatedAt) } } }) });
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

/** Brings in what changed in the cloud since the last time (the other phone's work). Only changed rows are read, so it is cheap to repeat. */
export async function pull() {
  if (!cloudReady || !getMeta('refresh') || !getMeta('uid')) return;
  try {
    const since = Number(getMeta('pulledAt') ?? 0);
    const parent = base().replace(/\/docs$/, '');
    const r = await call(`${parent}:runQuery`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'docs' }], where: { fieldFilter: { field: { fieldPath: 'u' }, op: 'GREATER_THAN', value: { integerValue: String(since) } } } } }),
    });
    const rows: Row[] = (r as any[]).filter((x) => x.document).map((x) => {
      const d = x.document;
      const [coll, id] = d.name.split('/').pop().split('__');
      return { coll: coll as Coll, id, json: d.fields.j.stringValue, updatedAt: Number(d.fields.u.integerValue) };
    });
    if (rows.length) { mergeRemote(rows); setMeta('pulledAt', String(Math.max(since, ...rows.map((x) => x.updatedAt)))); }
  } catch { /* no internet: try again later */ }
}

/** Sends our changes first, then fetches the other phone's, so nothing of ours is overwritten. */
export async function syncAll() { await sync(); await pull(); }
