// Connecting a phone to the shop (code, name, branch), branches, and the owner's member list. Everything is stored in Firebase through its REST API.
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

/** Worker: connect this phone with the shop code, a name and a branch name. */
export async function connectWorker(codeInput: string, branchName: string, name: string) {
  const code = cleanCode(codeInput);
  try {
    await ensureAnon();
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
    setMeta('shop', code); setMeta('role', 'worker'); setMeta('name', name.trim());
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

/** There are no sign-in screens: the app always opens straight to work. */
export const needsAuth = (_owner: boolean) => false;

/** Quiet Firebase sign-in so the phone may read and write the shop's data. Nobody sees or types anything. */
async function ensureAnon() {
  if (getMeta('refresh')) return;
  const r = await call(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${key()}`, { method: 'POST', headers: json, body: JSON.stringify({ returnSecureToken: true }) });
  setMeta('uid', r.localId); setMeta('refresh', r.refreshToken); setMeta('phone', '');
}

/** Owner: connect to the shop with its code; with no code a new shop is made. A second owner phone types the same code. */
export async function connectOwner(codeInput: string, name: string) {
  let code = cleanCode(codeInput);
  try {
    await ensureAnon();
    const h = await authed();
    // no code typed: this is the first owner phone, so a new shop is made with a new code
    for (let i = 0; i < 5; i++) {
      const fresh = code.length < 6;
      if (fresh) code = makeCode();
      const res = await fetch(`${root()}/shops/${code}`, { headers: h });
      if (res.status === 404) {
        if (!fresh && code.length === 6) throw new Error('NOT_FOUND');
        await call(`${root()}/shops?documentId=${code}`, { method: 'POST', headers: h, body: JSON.stringify({ fields: { name: str(name.trim()) } }) });
        break;
      }
      if (!res.ok) throw new Error((await res.json())?.error?.message ?? `HTTP ${res.status}`);
      if (!fresh) break;
    }
    setMeta('shop', code); setMeta('role', 'owner'); setMeta('name', name.trim());
    claimData(`${code}:owner`, false);
    await refreshAll();
  } catch (e) { fail(e); }
}

// One time: send stock counts that were never uploaded because their time was 0.
if (getMeta('stockStamped') !== '1') { stampStock(); setMeta('stockStamped', '1'); }
