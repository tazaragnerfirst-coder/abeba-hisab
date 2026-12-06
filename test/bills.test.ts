import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_BILLS, addLines, addTo, removeOne } from '../src/bills.ts';
import { calculate, press } from '../src/calc.ts';
import { atFor, timeText, cashOptions, dayKey, figures, summary, groupDamaged, type Sale } from '../src/logic.ts';

const line = (itemId: string, qty = 1) => ({ itemId, name: itemId, qty, ask: 10, min: 10 });

test('each customer has an own bill', () => {
  let b = addLines(NO_BILLS, [line('shower', 2)], 'a', true);
  b = addLines(b, [line('shower')], 'b', true);
  assert.equal(b.list.length, 2); // two shower entries never merge
  b = addLines(b, [line('rose')], 'c');
  b = addLines(b, [line('rose')], 'unused');
  assert.equal(b.list.length, 3);
  assert.equal(b.list[2].lines[0].qty, 2);
  b = addLines(b, [line('shower')], 'd', true); // a shower does not join an item bill by itself
  assert.equal(b.list.length, 4);
  b = addLines({ ...b, active: 'c', pinned: true }, [line('shower')], 'e', true); // "Add here"
  assert.equal(b.list.length, 4);
  assert.equal(b.list[2].lines.length, 2);
  b = removeOne(b, 'a', 'shower');
  b = removeOne(b, 'a', 'shower');
  assert.equal(b.list.length, 3);
});
test('calculator', () => {
  assert.equal(calculate('4×6+3'), 27);
  assert.equal(calculate('10−4÷2'), 8);
  assert.equal(calculate('12+'), 12);
  assert.equal(calculate('5÷0'), null);
  assert.equal(calculate(''), null);
  assert.equal(['1', '+', '×', '0', '5'].reduce(press, ''), '1×5');
});
test('adding from the Charge page and cash amounts', () => {
  let b = addLines(NO_BILLS, [line('shower')], 'a', true);
  b = addTo(b, 'a', [line('scrubber')]);
  b = addTo(b, 'a', [line('shower')]);
  assert.deepEqual(b.list[0].lines.map((l) => l.qty), [2, 1]);
  assert.equal(addTo(b, 'gone', [line('rose')]).list.length, 1);
  assert.deepEqual(cashOptions(5050), [5100, 5200, 5500, 6000]);
  assert.deepEqual(cashOptions(135), [150, 200, 500, 1000]);
  assert.deepEqual(cashOptions(0), []);
  assert.equal(press('4×6+3', '='), '27');
  assert.equal(press('3−9', '='), '3−9');
});
test('short payment is not in the drawer until paid, and zero figures are hidden', () => {
  const now = Date.now();
  const sale: Sale = { id: '1', at: now, lines: [line('shower', 10)], agreed: 100, received: 80, change: 'returned', method: 'cash', short: 20 };
  let s = summary([sale], dayKey(now), 0);
  assert.equal(s.cash, 80);
  assert.deepEqual(figures(s).map(([k]) => k), ['Sales (1)', 'Short (not paid)']);
  s = summary([{ ...sale, shortPaidAt: now }], dayKey(now), 0);
  assert.equal(s.cash, 100);
  const nextDay = now + 86400000;
  assert.equal(summary([{ ...sale, shortPaidAt: nextDay }], dayKey(nextDay), 0).cash, 20);
});
test('damaged records of the same item are added up under its current name', () => {
  const move = (id: string, at: number, itemId: string, name: string, qty: number) => ({ id, at, itemId, name, type: 'damaged' as const, qty });
  const g = groupDamaged([move('1', 1, 'r', 'Old name', 2), move('2', 2, 'r', 'Rose', 1), move('3', 3, 'p', 'Palm', 1)], (m) => (m.itemId === 'r' ? 'Rose' : 'Palm'));
  assert.deepEqual(g.map((x) => [x.name, x.qty]), [['Palm', 1], ['Rose', 3]]);
});
test('a typed Ethiopian time becomes the right moment', () => {
  const now = new Date(2026, 11, 6, 15, 0).getTime();
  const y = atFor(1, 3, 30, 'morning', now)!; // 3:30 morning = 9:30, yesterday
  assert.equal(timeText(y), '3:30 morning');
  assert.equal(new Date(y).getDate(), 5);
  assert.equal(new Date(y).getHours(), 9);
  assert.equal(new Date(atFor(0, 12, 0, 'evening', now)!).getHours(), 18);
  assert.equal(atFor(0, 13, 0, 'day', now), null);
  assert.equal(atFor(0, 1, 0, 'night', now), null);
  assert.equal(new Date(atFor(0, 8, 0, 'night', now)!).getHours(), 2);
});
