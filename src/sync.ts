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
    const r = await call(`${base()}?pageSize=20${page ? `&pageToken=${page}` : ''}`, { headers: auth });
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
