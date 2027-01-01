// Reads the shop's data from Firebase (REST), the same way the phones do. Read only.
import config from '../../config.json' with { type: 'json' };
import type { Sale } from '../../src/logic.ts';

export type CatDoc = { id: string; kind: 'flower' | 'pot' | 'supply' | 'shower' | 'extra' | 'asset'; name: string; price: number; deleted?: boolean; only?: string };
export type StockDoc = { id: string; qty: number; sold: number; price?: number };
export type Branch = { id: string; name: string };
export type BranchData = { stock: Record<string, StockDoc>; sales: Sale[]; given: Record<string, number> };
export type Shop = { branches: Branch[]; catalog: CatDoc[]; lowAt: number; data: Record<string, BranchData> };

const HOUR = 3600000;
const PROJECT = config.firebaseProjectId;
const ROOT = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const REF = `projects/${PROJECT}/databases/(default)/documents`;

type Kv = { get(k: string): Promise<string | null>; put(k: string, v: string): Promise<void> };
type Session = { refresh: string; id: string; exp: number };

async function post(url: string, body: BodyInit, headers: Record<string, string>) {
  const res = await fetch(url, { method: 'POST', headers, body });
  const data: any = await res.json();
  if (!res.ok) throw new Error(data?.error?.message ?? `HTTP ${res.status}`);
  return data;
}

/** A quiet (anonymous) sign-in, kept and renewed like a phone does. */
export async function idToken(kv: Kv, now = Date.now()): Promise<string> {
  const saved: Session | null = JSON.parse((await kv.get('session')) ?? 'null');
  if (saved && saved.exp > now + 60000) return saved.id;
  let s: Session;
  if (saved?.refresh) {
    try {
      const r = await post(`https://securetoken.googleapis.com/v1/token?key=${config.firebaseApiKey}`, `grant_type=refresh_token&refresh_token=${encodeURIComponent(saved.refresh)}`, { 'Content-Type': 'application/x-www-form-urlencoded' });
      s = { refresh: r.refresh_token, id: r.id_token, exp: now + Number(r.expires_in) * 1000 };
    } catch { s = await signUp(now); }
  } else s = await signUp(now);
  await kv.put('session', JSON.stringify(s));
  return s.id;
}
async function signUp(now: number): Promise<Session> {
  const r = await post(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${config.firebaseApiKey}`, JSON.stringify({ returnSecureToken: true }), { 'Content-Type': 'application/json' });
  return { refresh: r.refreshToken, id: r.idToken, exp: now + Number(r.expiresIn) * 1000 };
}

const auth = (t: string) => ({ Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' });
const str = (f: any, k: string): string => f?.[k]?.stringValue ?? '';

/** Does this shop code exist? Returns its branches (or null). */
export async function shopBranches(token: string, code: string): Promise<Branch[] | null> {
  const res = await fetch(`${ROOT}/shops/${code}`, { headers: auth(token) });
  if (res.status === 404) return null;
  const d: any = await res.json();
  if (!res.ok) throw new Error(d?.error?.message ?? `HTTP ${res.status}`);
  try { return JSON.parse(str(d.fields, 'branches') || '[]'); } catch { return []; }
}

async function query(token: string, parent: string, structuredQuery: object): Promise<{ name: string; fields: any }[]> {
  const r: any[] = await post(`${parent}:runQuery`, JSON.stringify({ structuredQuery }), auth(token));
  return r.filter((x) => x.document).map((x) => x.document);
}
/** Documents of a collection whose name starts with `prefix` (names are `coll__id`). */
const byPrefix = (token: string, parent: string, cid: string, parentRef: string, prefix: string) =>
  query(token, parent, {
    from: [{ collectionId: cid }],
    where: { compositeFilter: { op: 'AND', filters: [
      { fieldFilter: { field: { fieldPath: '__name__' }, op: 'GREATER_THAN_OR_EQUAL', value: { referenceValue: `${REF}/${parentRef}/${cid}/${prefix}` } } },
      { fieldFilter: { field: { fieldPath: '__name__' }, op: 'LESS_THAN', value: { referenceValue: `${REF}/${parentRef}/${cid}/${prefix.slice(0, -1)}\u0060` } } },
    ] } },
  });
const docId = (d: { name: string }) => d.name.split('/').pop()!.split('__');
const json = <T>(d: { fields: any }): T => JSON.parse(str(d.fields, 'j'));

/** Everything the bot reports on. Sales are read for the last `days` days. */
export async function loadShop(token: string, code: string, days = 40, now = Date.now()): Promise<Shop | null> {
  const branches = await shopBranches(token, code);
  if (!branches) return null;
  const shop = `${ROOT}/shops/${code}`;
  const cat = await query(token, shop, { from: [{ collectionId: 'catalog' }] });
  const catalog: CatDoc[] = [];
  let lowAt = 3;
  for (const d of cat) {
    const [coll] = docId(d);
    if (coll === 'catalog') catalog.push(json<CatDoc>(d));
    else if (coll === 'settings') lowAt = json<{ lowAt?: number }>(d).lowAt ?? 3;
  }
  const since = String(now - days * 24 * HOUR);
  const data: Record<string, BranchData> = {};
  await Promise.all(branches.map(async (b) => {
    const parent = `${shop}/branches/${b.id}`;
    const ref = `shops/${code}/branches/${b.id}`;
    const [stock, given, recent] = await Promise.all([
      byPrefix(token, parent, 'docs', ref, 'stock__'),
      byPrefix(token, parent, 'docs', ref, 'given__'),
      query(token, parent, { from: [{ collectionId: 'docs' }], where: { fieldFilter: { field: { fieldPath: 'u' }, op: 'GREATER_THAN', value: { integerValue: since } } } }),
    ]);
    data[b.id] = {
      stock: Object.fromEntries(stock.map((d) => [docId(d)[1], json<StockDoc>(d)])),
      given: Object.fromEntries(given.map((d) => { const g = json<{ id: string; amount: number }>(d); return [g.id, g.amount]; })),
      sales: recent.filter((d) => docId(d)[0] === 'sales').map((d) => json<Sale>(d)),
    };
  }));
  return { branches, catalog, lowAt, data };
}
