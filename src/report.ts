import { Linking, Share } from 'react-native';
import { all, floatFor, givenDays, items, settings } from './db';
import { changeOf, dateText, dayKey, figures, owed as owing, summary, timeText, toGive } from './logic';
import { money } from './ui';

export const lowStock = () => items().filter((i) => (i.kind === 'flower' || i.kind === 'pot' || i.kind === 'supply' || (i.kind === 'extra' && i.price > 0)) && i.qty <= settings().lowAt);

export function dayReport(now = Date.now()) {
  const sales = all('sales');
  const key = dayKey(now);
  const s = summary(sales, key, floatFor(now));
  const moves = all('moves').filter((m) => (m.type === 'in' || m.type === 'damaged') && dayKey(m.at) === key);
  const cancelled = sales.filter((x) => x.cancelledAt && dayKey(x.cancelledAt) === key);
  const owed = sales.filter((x) => !x.cancelledAt && x.change === 'forgot' && !x.returnedAt);
  const unpaid = sales.filter((x) => owing(x) > 0);
  return [
    `Report: ${dateText(now)} (${timeText(now)})`,
    ...figures(s).map(([k, v]) => `${k}: ${money(v)}`),
    `CASH IN HAND: ${money(s.cash)} birr`,
    toGive(sales, givenDays()) > 0 ? `Not given to the owner yet: ${money(toGive(sales, givenDays()))} birr` : '',
    owed.length ? `Still owed to customers: ${money(owed.reduce((a, x) => a + changeOf(x), 0))}` : '',
    ...unpaid.map((x) => `${x.credit ? 'Credit' : 'Not paid'}: ${money(owing(x))}${x.tag ? ` - ${x.tag}` : ''} (${dateText(x.at)}, ${timeText(x.at)})`),
    ...cancelled.map((x) => `Cancelled: ${money(x.agreed)} (${timeText(x.at)})`),
    ...moves.map((m) => `${m.type === 'in' ? 'New stock' : 'Dried/damaged'}: ${m.name} ${m.qty}`),
    lowStock().length ? `Running low: ${lowStock().map((i) => `${i.name} (${i.qty})`).join(', ')}` : '',
  ].filter(Boolean).join('\n');
}

export function handover() {
  return [`Handover list: ${dateText(Date.now())}`, ...items().filter((i) => i.kind === 'asset').map((i) => `${i.name}: ${i.qty} - ${i.condition ?? 'OK'}${i.since ? ` (since ${dateText(i.since)})` : ''}`)].join('\n');
}

export const share = (message: string) => Share.share({ message });
export const sms = (message: string) => Linking.openURL(`sms:?body=${encodeURIComponent(message)}`);
