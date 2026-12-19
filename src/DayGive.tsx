import { put, givenDays, all } from './db';
import { cashByDay, GivenDays, Sale } from './logic';
import { sync } from './sync';
import { C, GivenPill, Row, T, money } from './ui';

/** One line at the bottom of a day: the cash held that day and a tick for "given to the owner". Shows nothing when the day had no cash. */
export default function DayGive({ day, sales, given = givenDays() }: { day: string; sales: Sale[]; given?: GivenDays }) {
  const cash = cashByDay(sales).get(day) ?? 0;
  if (cash <= 0) return null;
  const done = given[day] ?? 0;
  const on = done >= cash;
  return (
    <Row style={{ justifyContent: 'space-between', paddingVertical: 5 }}>
      <T color={C.muted} style={{ flexShrink: 1 }}>Cash to owner {money(cash)}{done > 0 && !on ? ` (${money(cash - done)} more)` : ''}</T>
      <GivenPill on={on} onPress={() => { put('given', { id: day, at: Date.now(), amount: on ? 0 : cash }); sync(); }} />
    </Row>
  );
}
