import { test } from 'node:test';
import assert from 'node:assert/strict';
import { askPrice, ethDate, summary, timeText, type Sale } from '../src/logic.ts';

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
