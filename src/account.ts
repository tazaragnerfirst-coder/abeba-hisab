// Phone + PIN accounts, the shop, branches and the owner's approval. Everything is stored in Firebase through its REST API.
import config from '../config.json';
import { authMessage, branchFor, branchesOf, cleanCode, emailFor, makeCode, Member } from './account-logic';
import { getMeta, markAllDirty, newId, resetLocal, setMeta, stampStock } from './db';
import { call, root, signedIn, syncAll, token } from './sync';

const key = () => config.firebaseApiKey;
const json = { 'Content-Type': 'application/json' };
const str = (v: string) => ({ stringValue: v });
const fail = (e: unknown): never => { throw new Error(authMessage(e instanceof Error ? e.message : String(e))); };
const authed = async () => ({ ...json, Authorization: `Bearer ${await token()}` });

async function identity(endpoint: 'signUp' | 'signInWithPassword', digits: string, pin: string) {
  const r = await call(`https://identitytoolkit.googleapis.com/v1/accounts:${endpoint}?key=${key()}`, {
    method: 'POST', headers: json, body: JSON.stringify({ email: emailFor(digits), password: pin, returnSecureToken: true }),
  });
  setMeta('uid', r.localId); setMeta('refresh', r.refreshToken); setMeta('phone', digits);
}

/** Remembers whose data is on this phone. If another shop or branch signs in here, the old data is cleared first; otherwise the phone's data goes up. */
function claimData(tag: string, upload: boolean) {
  const old = getMeta('dataOf');
  if (old && old !== tag) resetLocal();
  else if (upload) markAllDirty();
  setMeta('dataOf', tag);
}

const field = (d: any, k: string): string => d?.fields?.[k]?.stringValue ?? '';

/** Creates the account. Returns nothing; the shop is created (owner) or joined (worker) next. */
export async function signUp(digits: string, pin: string) { try { await identity('signUp', digits, pin); } catch (e) { fail(e); } }

/** Signs in and finds out which shop this account belongs to. Returns where to go next. */
export async function signInPhone(digits: string, pin: string): Promise<'ready' | 'join' | 'create'> {
  try {
    await identity('signInWithPassword', digits, pin);
    const acc = await call(`${root()}/accounts/${getMeta('uid')}`, { headers: await authed() }).catch(() => null);
    if (!acc) return getMeta('shop') ? 'ready' : 'join';
    setMeta('shop', field(acc, 'shop')); setMeta('role', field(acc, 'role')); setMeta('name', field(acc, 'name'));
    if (field(acc, 'role') === 'worker') await checkStatus();
    else if (field(acc, 'role') === 'owner') claimData(`${field(acc, 'shop')}:owner`, false);
    return 'ready';
  } catch (e) { return fail(e); }
}

async function saveAccount(shop: string, role: 'owner' | 'worker', name: string) {
  await call(`${root()}/accounts/${getMeta('uid')}`, { method: 'PATCH', headers: await authed(), body: JSON.stringify({ fields: { shop: str(shop), role: str(role), name: str(name) } }) });
  setMeta('shop', shop); setMeta('role', role); setMeta('name', name);
}

// ---- owner ----
export async function createShop(name: string): Promise<string> {
  try {
    const h = await authed();
    for (let i = 0; i < 5; i++) {
      const code = makeCode();
      const res = await fetch(`${root()}/shops?documentId=${code}`, { method: 'POST', headers: h, body: JSON.stringify({ fields: { owner: str(getMeta('uid')!), name: str(name) } }) });
      if (res.status === 409) continue; // code taken: try another
      if (!res.ok) throw new Error((await res.json())?.error?.message ?? `HTTP ${res.status}`);
      await saveAccount(code, 'owner', name);
      claimData(`${code}:owner`, false);
      return code;
    }
    throw new Error('Could not make a shop code. Try again.');
  } catch (e) { return fail(e); }
}

const toMember = (d: any): Member => ({
  uid: d.name.split('/').pop(), name: field(d, 'name'), phone: field(d, 'phone'), branch: field(d, 'branch'), branchName: field(d, 'branchName'), status: (field(d, 'status') || 'pending') as Member['status'],
});
export const membersCached = (): Member[] => { try { return JSON.parse(getMeta('members') ?? '[]'); } catch { return []; } };

/** The owner reads who asked to join and who is in which branch. */
export async function refreshMembers() {
  if (getMeta('role') !== 'owner' || !getMeta('shop')) return;
  try {
    const r = await call(`${root()}/shops/${getMeta('shop')}/members?pageSize=300`, { headers: await authed() });
    const members: Member[] = (r.documents ?? []).map(toMember);
    setMeta('members', JSON.stringify(members));
    const list = branchesOf(members).map((b) => ({ id: b.id, name: b.name }));
    setMeta('branches', JSON.stringify(list));
    // workers read this list to find the id of the branch whose name they type
    await call(`${root()}/shops/${getMeta('shop')}?updateMask.fieldPaths=branches`, { method: 'PATCH', headers: await authed(), body: JSON.stringify({ fields: { branches: str(JSON.stringify(list)) } }) }).catch(() => {});
  } catch { /* no internet: keep the last list */ }
}

async function setMember(uid: string, fields: Record<string, { stringValue: string }>) {
  const mask = Object.keys(fields).map((k) => `updateMask.fieldPaths=${k}`).join('&');
  await call(`${root()}/shops/${getMeta('shop')}/members/${uid}?${mask}`, { method: 'PATCH', headers: await authed(), body: JSON.stringify({ fields }) });
  await refreshMembers();
}
export const approve = (m: Member) => setMember(m.uid, { status: str('approved'), branch: str(branchFor(membersCached(), m.branchName, newId)) });
export const reject = (m: Member) => setMember(m.uid, { status: str('rejected') });
export const removeMember = (m: Member) => setMember(m.uid, { status: str('removed') });

// ---- worker ----
export async function joinShop(codeInput: string, branchName: string, name: string) {
  const code = cleanCode(codeInput);
  try {
    const h = await authed();
    const shop = await call(`${root()}/shops/${code}`, { headers: h });
    if (!shop) throw new Error('NOT_FOUND');
    await call(`${root()}/shops/${code}/members/${getMeta('uid')}`, {
      method: 'PATCH', headers: h,
      body: JSON.stringify({ fields: { status: str('pending'), branch: str(''), branchName: str(branchName.trim()), name: str(name.trim()), phone: str(getMeta('phone') ?? '') } }),
    });
    await saveAccount(code, 'worker', name.trim());
    setMeta('status', 'pending');
  } catch (e) { fail(e); }
}

/** A worker joins with the shop code, a name and a branch name: no account, no waiting. The phone gets an anonymous sign-in. */
export async function joinNow(codeInput: string, branchName: string, name: string) {
  const code = cleanCode(codeInput);
  try {
    if (!getMeta('refresh')) {
      const r = await call(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${key()}`, { method: 'POST', headers: json, body: JSON.stringify({ returnSecureToken: true }) });
      setMeta('uid', r.localId); setMeta('refresh', r.refreshToken); setMeta('phone', '');
    }
    const h = await authed();
    const shop = await call(`${root()}/shops/${code}`, { headers: h });
    if (!shop) throw new Error('NOT_FOUND');
    let known: { id: string; name: string }[] = [];
    try { known = JSON.parse(field(shop, 'branches') || '[]'); } catch { /* none yet */ }
    const wanted = branchName.trim();
    const branch = known.find((b) => norm(b.name) === norm(wanted))?.id ?? `b${norm(wanted).split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36)}`;
    await call(`${root()}/shops/${code}/members/${getMeta('uid')}`, {
      method: 'PATCH', headers: h,
      body: JSON.stringify({ fields: { status: str('approved'), branch: str(branch), branchName: str(wanted), name: str(name.trim()), phone: str('') } }),
    });
    await saveAccount(code, 'worker', name.trim());
    setMeta('status', 'approved'); setMeta('branch', branch); setMeta('branchName', wanted);
    claimData(`${code}:${branch}`, true);
    syncAll();
  } catch (e) { fail(e); }
}
const norm = (n: string) => n.toLowerCase().replace(/\s+/g, ' ').trim();

/** The worker asks whether the owner has decided. When approved for the first time, everything already on this phone goes up to the branch. */
export async function checkStatus() {
  if (getMeta('role') !== 'worker' || !getMeta('shop')) return;
  try {
    const m = await call(`${root()}/shops/${getMeta('shop')}/members/${getMeta('uid')}`, { headers: await authed() });
    const status = field(m, 'status') || 'pending';
    const branch = field(m, 'branch');
    const first = status === 'approved' && (getMeta('status') !== 'approved' || getMeta('branch') !== branch);
    setMeta('status', status);
    if (status === 'approved') { setMeta('branch', branch); setMeta('branchName', field(m, 'branchName')); }
    if (first) claimData(`${getMeta('shop')}:${branch}`, true);
  } catch { /* no internet: ask again later */ }
}

export function signOut() {
  for (const k of ['uid', 'refresh', 'shop', 'role', 'status', 'branch', 'branchName', 'phone', 'name', 'members', 'branches']) setMeta(k, '');
}

/** One round: ask for approval (worker), read the member list (owner), then send and fetch data. */
export async function refreshAll() {
  await checkStatus();
  await refreshMembers();
  await syncAll();
}

/** Whether the sign-in screens must be shown. The worker can skip them and sell offline; the owner needs the shop's data. */
export function needsAuth(owner: boolean): boolean {
  const ok = signedIn() && (owner ? getMeta('role') === 'owner' : getMeta('role') === 'worker' && getMeta('status') === 'approved');
  return !ok && (owner || !getMeta('skipAuth'));
}

// Older versions signed in with an email. That sign-in is dropped once, so the phone + PIN sign-in starts clean; data on the phone stays.
if (getMeta('refresh') && !getMeta('phone')) { setMeta('refresh', ''); setMeta('uid', ''); }

// One time: send stock counts that were never uploaded because their time was 0.
if (getMeta('stockStamped') !== '1') { stampStock(); setMeta('stockStamped', '1'); }
