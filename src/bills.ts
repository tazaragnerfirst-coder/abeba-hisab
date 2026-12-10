// Each customer has an own open bill. Rules are pure so they can be tested.
import type { Line } from './logic';

/** tag = the worker's own mark for the customer, e.g. "red shirt". */
export type Bill = { id: string; lines: Line[]; tag?: string };
/** active = the bill that item taps go into; pinned = the worker chose it with "Add here". */
export type Bills = { list: Bill[]; active: string | null; pinned: boolean };
export const NO_BILLS: Bills = { list: [], active: null, pinned: false };

const merge = (lines: Line[], more: Line[]) =>
  more.reduce((list, l) => (list.some((x) => x.itemId === l.itemId) ? list.map((x) => (x.itemId === l.itemId ? { ...x, qty: x.qty + l.qty } : x)) : [...list, l]), lines);

/** own = a shower entry: a bill of its own unless the worker chose a bill. */
export function addLines(b: Bills, lines: Line[], newId: string, own = false): Bills {
  const target = b.list.find((x) => x.id === b.active && (!own || b.pinned));
  if (target) return { ...b, list: b.list.map((x) => (x === target ? { ...x, lines: merge(x.lines, lines) } : x)) };
  return { list: [...b.list, { id: newId, lines: merge([], lines) }], active: own ? null : newId, pinned: false };
}
/** Adds to one chosen bill, e.g. from the Charge page. */
export const addTo = (b: Bills, billId: string, lines: Line[]): Bills =>
  ({ ...b, list: b.list.map((x) => (x.id === billId ? { ...x, lines: merge(x.lines, lines) } : x)) });
export const setTag = (b: Bills, billId: string, tag: string): Bills =>
  ({ ...b, list: b.list.map((x) => (x.id === billId ? { ...x, tag } : x)) });
export const dropBill = (b: Bills, id: string): Bills =>
  ({ list: b.list.filter((x) => x.id !== id), active: b.active === id ? null : b.active, pinned: b.active === id ? false : b.pinned });
/** Puts a removed bill (or an earlier version of it) back where it was, without touching other bills. */
export function restoreBill(b: Bills, bill: Bill, index: number): Bills {
  const list = b.list.some((x) => x.id === bill.id)
    ? b.list.map((x) => (x.id === bill.id ? bill : x))
    : [...b.list.slice(0, index), bill, ...b.list.slice(index)];
  return { ...b, list };
}
export function removeOne(b: Bills, billId: string, itemId: string): Bills {
  const list = b.list.map((x) => (x.id !== billId ? x : { ...x, lines: x.lines.flatMap((l) => (l.itemId !== itemId ? [l] : l.qty > 1 ? [{ ...l, qty: l.qty - 1 }] : [])) }));
  const empty = list.find((x) => x.id === billId && !x.lines.length);
  return empty ? dropBill({ ...b, list }, billId) : { ...b, list };
}
