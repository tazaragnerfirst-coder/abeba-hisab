import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_BILLS, addLines, removeOne } from '../src/bills.ts';
import { calculate, press } from '../src/calc.ts';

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
