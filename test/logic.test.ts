import { test } from 'node:test';
import assert from 'node:assert/strict';
import { askPrice, change, ethDate, inPeriod, lastDays, periodStats, summary, timeText, type Sale } from '../src/logic.ts';

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h, 32).getTime();

test('asking price', () => {
  assert.equal(askPrice({ kind: 'flower', price: 80 }, 25), 100);
  assert.equal(askPrice({ kind: 'flower', price: 60 }, 25), 80);
  assert.equal(askPrice({ kind: 'shower', price: 50 }, 25), 50);
});
test('Ethiopian date and time', () => {
  assert.deepEqual(ethDate(at(2026, 11, 27)), { year: 2019, month: 3, day: 18 });
  assert.deepEqual(ethDate(at(2026, 9, 11)), { year: 2019, month: 1, day: 1 });
  assert.deepEqual(ethDate(at(2027, 9, 11)), { year: 2019, month: 13, day: 6 });
  assert.deepEqual(ethDate(at(2027, 9, 12)), { year: 2020, month: 1, day: 1 });
  assert.equal(timeText(at(2026, 11, 27, 6)), '12:32 morning');
  assert.equal(timeText(at(2026, 11, 27, 17)), '11:32 day');
});
test('cash in hand', () => {
  const sale = (o: Partial<Sale>): Sale => ({ id: 'x', at: at(2026, 11, 27), lines: [], agreed: 0, received: 0, change: 'returned', method: 'cash', ...o });
  const s = summary([
    sale({ agreed: 1100, received: 1135, change: 'left' }),
    sale({ agreed: 400, received: 390, method: 'telebirr' }),
    sale({ agreed: 300, received: 300, method: 'bank' }),
    sale({ agreed: 180, received: 200, change: 'forgot' }),
    sale({ agreed: 999, received: 999, cancelledAt: 1 }),
    sale({ at: at(2026, 11, 26), agreed: 90, received: 100, change: 'forgot', returnedAt: at(2026, 11, 27) }),
  ], '2019-3-18', 200);
  assert.equal(s.total, 1980);
  assert.equal(s.telebirr, 390);
  assert.equal(s.bank, 300);
  assert.equal(s.cash, 200 + 1980 - 700 + 35 + 20 - 10);
});

test('transfer paid above the price: cash given back leaves the drawer', () => {
  const sale = (o: Partial<Sale>): Sale => ({ id: 'x', at: at(2026, 11, 27), lines: [], agreed: 0, received: 0, change: 'returned', method: 'cash', ...o });
  const s = summary([
    sale({ agreed: 300, received: 500, method: 'bank' }),
    sale({ agreed: 100, received: 150, method: 'telebirr', change: 'left' }),
    sale({ agreed: 100, received: 130, method: 'bank', change: 'forgot' }),
  ], '2019-3-18', 0);
  assert.equal(s.cash, -200);
});

test('owner figures', () => {
  const now = at(2026, 11, 27);
  const line = (name: string, qty: number) => ({ itemId: name, name, qty, ask: 100, min: 80 });
  const sale = (o: Partial<Sale>): Sale => ({ id: String(Math.random()), at: now, lines: [], agreed: 0, received: 0, change: 'returned', method: 'cash', ...o });
  const list = [
    sale({ agreed: 300, received: 300, lines: [line('Rose', 3)] }),
    sale({ agreed: 200, received: 190, method: 'telebirr', lines: [line('Rose', 1), line('Lily', 1)] }),
    sale({ agreed: 100, received: 100, method: 'bank', lines: [line('Lily', 1)] }),
    sale({ agreed: 999, cancelledAt: 1, lines: [line('Cactus', 9)] }),
    sale({ at: now - 20 * 86400000, agreed: 50, lines: [line('Old', 1)] }),
  ];
  const today = inPeriod(list, 'today', now);
  assert.equal(today.length, 3);
  const s = periodStats(today);
  assert.deepEqual([s.total, s.cash, s.telebirr, s.bank], [600, 300, 190, 100]);
  assert.deepEqual(s.top, [['Rose', 4], ['Lily', 2]]);
  assert.equal(inPeriod(list, 'week', now).length, 3);
  assert.equal(lastDays(list, 7, now)[6].total, 600);
  assert.equal(change(600, 300), 100);
  assert.equal(change(600, 0), null);
  assert.equal(change(0, 300), null);
});

import { authMessage, branchFor, branchesOf, cleanCode, emailFor, makeCode, phoneDigits, phoneShow, validPin, type Member } from '../src/account-logic.ts';

test('phone numbers and PINs', () => {
  for (const x of ['0911234567', '+251 911 23 45 67', '251911234567', '911 23 45 67', '0711234567']) assert.equal(phoneDigits(x).length, 9, x);
  for (const x of ['', '12345', '0811234567', '09112345']) assert.equal(phoneDigits(x), '', x);
  assert.equal(phoneShow('911234567'), '911 23 45 67');
  assert.equal(phoneShow('9112'), '911 2');
  assert.equal(emailFor('911234567'), '911234567@abeba.app');
  assert.ok(validPin('012345') && !validPin('12345') && !validPin('12345a'));
});

test('shop codes', () => {
  for (let i = 0; i < 50; i++) assert.match(makeCode(), /^[A-HJKMNP-Z2-9]{6}$/);
  assert.equal(cleanCode(' ab-7k29x '), 'AB7K29');
});

test('branches group approved workers', () => {
  const m = (uid: string, branch: string, branchName: string, status: Member['status']): Member => ({ uid, name: uid, phone: '9', branch, branchName, status });
  const list = [m('a', 'b1', 'Bole', 'approved'), m('b', 'b1', 'Bole', 'approved'), m('c', 'b2', 'Piassa', 'approved'), m('d', '', 'Mexico', 'pending'), m('e', 'b3', 'Old', 'removed')];
  const b = branchesOf(list);
  assert.deepEqual(b.map((x) => [x.name, x.members.length]), [['Bole', 2], ['Piassa', 1]]);
  assert.equal(branchFor(list, ' bole ', () => 'new'), 'b1');
  assert.equal(branchFor(list, 'Mexico', () => 'new'), 'new');
  assert.match(authMessage('EMAIL_EXISTS'), /already has an account/);
  assert.match(authMessage('INVALID_LOGIN_CREDENTIALS'), /Wrong number or PIN/);
});
