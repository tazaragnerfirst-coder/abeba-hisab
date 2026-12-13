// Phone + PIN accounts. Pure helpers (no React Native), so they can be tested with node.

/** The 9 digits of an Ethiopian mobile number (9xxxxxxxx or 7xxxxxxxx), or '' when it is not one. Accepts 0911..., +251911..., 251911... and spaces. */
export function phoneDigits(input: string): string {
  let d = input.replace(/\D/g, '');
  if (d.startsWith('251')) d = d.slice(3);
  if (d.startsWith('0')) d = d.slice(1);
  return /^[79]\d{8}$/.test(d) ? d : '';
}
/** 911234567 -> "911 23 45 67" while typing. */
export const phoneShow = (digits: string) => digits.replace(/(\d{3})(\d{0,2})(\d{0,2})(\d{0,2})/, (_, a, b, c, d) => [a, b, c, d].filter(Boolean).join(' '));
/** Firebase signs in with an email, so the phone number is turned into one (it is never shown or used for mail). */
export const emailFor = (digits: string) => `${digits}@abeba.app`;
export const validPin = (pin: string) => /^\d{6}$/.test(pin);

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I/L
export const makeCode = (rand: () => number = Math.random) => Array.from({ length: 6 }, () => LETTERS[Math.floor(rand() * LETTERS.length)]).join('');
export const cleanCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

export type Member = { uid: string; name: string; phone: string; branch: string; branchName: string; status: 'pending' | 'approved' | 'rejected' | 'removed' };
/** Branches of the shop: the approved workers grouped by branch id. */
export function branchesOf(members: Member[]) {
  const by = new Map<string, { id: string; name: string; members: Member[] }>();
  for (const m of members) {
    if (m.status !== 'approved' || !m.branch) continue;
    const b = by.get(m.branch) ?? { id: m.branch, name: m.branchName, members: [] };
    b.members.push(m);
    by.set(m.branch, b);
  }
  return [...by.values()].sort((a, b) => a.name.localeCompare(b.name));
}
/** The branch a new approved worker joins: one with the same name if it exists, otherwise a new one. */
export const branchFor = (members: Member[], name: string, fresh: () => string) =>
  branchesOf(members).find((b) => b.name.trim().toLowerCase() === name.trim().toLowerCase())?.id ?? fresh();

/** Plain words for what Firebase says when sign-in or sign-up fails. */
export function authMessage(code: string): string {
  if (code.startsWith('EMAIL_EXISTS')) return 'This number already has an account. Sign in instead.';
  if (code.startsWith('INVALID_LOGIN_CREDENTIALS') || code.startsWith('INVALID_PASSWORD') || code.startsWith('EMAIL_NOT_FOUND')) return 'Wrong number or PIN.';
  if (code.startsWith('TOO_MANY_ATTEMPTS')) return 'Too many tries. Wait a few minutes and try again.';
  if (code.startsWith('PERMISSION_DENIED')) return 'Not allowed. The shop rules may not be set up yet.';
  if (code.startsWith('NOT_FOUND')) return 'Shop code not found.';
  if (code.includes('abort') || code.includes('Network') || code.includes('fetch')) return 'No internet. Try again when connected.';
  return code;
}
