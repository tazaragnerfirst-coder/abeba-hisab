import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alertState, alertTexts, branchesText, stockRows, stockText, todayText } from '../src/report.ts';
import type { Shop } from '../src/cloud.ts';
import type { Sale } from '../../src/logic.ts';

// 12:00 East Africa Time on some day = 09:00 UTC
const NOW = Date.UTC(2026, 11, 30, 9, 0);
const sale = (id: string, at: number, agreed: number, method: Sale['method'], extra: Partial<Sale> = {}): Sale =>
  ({ id, at, lines: [{ itemId: 'rose', name: 'Rose', qty: 1, ask: agreed, min: agreed }], agreed, received: agreed, change: 'left', method, ...extra });

const shop = (over: Partial<Shop> = {}): Shop => ({
  branches: [{ id: 'b1', name: 'Bole' }, { id: 'b2', name: 'Piassa' }],
  catalog: [
    { id: 'rose', kind: 'flower', name: 'Rose', price: 100 },
    { id: 'pot', kind: 'pot', name: 'Clay pot', price: 200 },
    { id: 'soap', kind: 'extra', name: 'Small soap', price: 0 },
    { id: 'shower', kind: 'shower', name: 'Shower', price: 0 },
    { id: 'old', kind: 'flower', name: 'Old', price: 1, deleted: true },
    { id: 'only2', kind: 'supply', name: 'Piassa only', price: 5, only: 'b2' },
  ],
  lowAt: 3,
  data: {
    b1: { stock: { rose: { id: 'rose', qty: 2, sold: 0 }, pot: { id: 'pot', qty: 10, sold: 0 }, soap: { id: 'soap', qty: 5, sold: 0, price: 20 } }, given: {},
      sales: [sale('s1', NOW - 3600000, 300, 'cash'), sale('s2', NOW - 7200000, 150, 'telebirr'), sale('old', NOW - 5 * 86400000, 999, 'cash')] },
    b2: { stock: { rose: { id: 'rose', qty: 0, sold: 0 }, pot: { id: 'pot', qty: 1, sold: 0 } }, given: {}, sales: [sale('s3', NOW - 1800000, 50, 'bank')] },
  },
  ...over,
});

test('today adds all branches and splits by way of payment', () => {
  const t = todayText(shop(), NOW);
  assert.match(t, /Sales 500 \(3\)/);
  assert.match(t, /Cash 300 {2}Telebirr 150 {2}Bank 50/);
});

test('the day follows East Africa Time, not UTC', () => {
  // 23:30 UTC is already the next day in Addis: a sale at 22:30 UTC the day before belongs to yesterday there
  const lateUtc = Date.UTC(2026, 11, 30, 22, 30);
  const s = shop({ data: { b1: { stock: {}, given: {}, sales: [sale('x', lateUtc, 70, 'cash')] }, b2: { stock: {}, given: {}, sales: [] } } });
  assert.match(todayText(s, lateUtc + 3600000), /Sales 70 \(1\)/); // 23:30 UTC = 02:30 next day in Addis, the sale (01:30 Addis) is on that same Addis day
  assert.match(todayText(s, lateUtc - 4 * 3600000), /Sales 0 \(0\)/); // 18:30 UTC = 21:30 the day before in Addis
});

test('branches list each branch', () => {
  const t = branchesText(shop(), NOW);
  assert.match(t, /Bole: 450 \(2 sales\)/);
  assert.match(t, /Piassa: 50 \(1 sales\)/);
});

test('stock adds the branches, leaves out deleted items, the shower, and extras without a price', () => {
  const rows = stockRows(shop());
  assert.deepEqual(rows.map((r) => r.item.id).sort(), ['only2', 'pot', 'rose', 'soap']);
  assert.equal(rows.find((r) => r.item.id === 'rose')!.qty, 2);
  assert.deepEqual(rows.find((r) => r.item.id === 'soap')!.cells, [['Bole', 5]]); // Piassa has no price for it
  assert.deepEqual(rows.find((r) => r.item.id === 'only2')!.cells, [['Piassa', 0]]); // counted only where it was made for
});

test('stock text names what is out and low', () => {
  const t = stockText(shop());
  assert.match(t, /Out of stock: 1 {3}Running low: 1/);
  assert.match(t, /- Piassa only/);
  assert.match(t, /- Rose: 2 left \(Bole 2, Piassa 0\)/);
});

test('alerts: only what is new, and the first look sends nothing', () => {
  const before = shop();
  const prev = alertState(before);
  assert.deepEqual(alertTexts(prev, alertState(before), before), []);
  const after = shop();
  after.data.b1.stock.pot.qty = 0; after.data.b2.stock.pot.qty = 0; // pot runs out in both branches
  after.data.b1.stock.soap.qty = 2; // soap runs low
  after.data.b1.given = { '2019-4-20': 300 };
  const t = alertTexts(prev, alertState(after), after);
  assert.equal(t.length, 3);
  assert.match(t[0], /Out of stock:\n- Clay pot/);
  assert.match(t[1], /Running low:\n- Small soap: 2 left/);
  assert.match(t[2], /Bole handed over cash: 300/);
});

test('an item that goes from out to low (restocked) gives no alert', () => {
  const before = shop();
  const after = shop();
  after.data.b2.stock.rose.qty = 1; // total 3 = low, was 2 = low already
  after.data.b1.stock.rose.qty = 0; after.data.b2.stock.rose.qty = 0;
  const prev = alertState(after); // out
  const restocked = shop();
  restocked.data.b1.stock.rose.qty = 1; // out -> low
  assert.deepEqual(alertTexts(prev, alertState(restocked), restocked).filter((x) => x.includes('Rose')), []);
  void before;
});
