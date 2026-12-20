import { usePull } from '../Pull';
import SyncStrip from '../SyncStrip';
import ClockWarning from '../ClockWarning';
import { Pressable, ScrollView, View } from 'react-native';
import { all, floatFor, getMeta, spaceInfo, useData } from '../db';
import { changeOf, change, dateText, dayKey, dayAt, lastDays, oldestNotGiven, owed as owing, summary, toGive } from '../logic';
import { Nav } from '../nav';
import { lowStock } from '../report';
import { approve, membersCached, reject } from '../account';
import { signedIn } from '../sync';
import { Btn, C, Card, Icon, NoteButton, Num, Row, T, WarmStrip, confirm, money } from '../ui';

/** The owner's first screen: today at a glance, the last 7 days, and what needs attention. */
export default function OwnerHome({ nav }: { nav: Nav }) {
  useData();
  const now = Date.now();
  const sales = all('sales');
  const s = summary(sales, dayKey(now), floatFor(now));
  const before = summary(sales, dayKey(dayAt(1, now)), 0).total;
  const pct = change(s.total, before);
  const days = lastDays(sales, 7, now);
  const top = Math.max(1, ...days.map((d) => d.total));
  const low = lowStock();
  const unpaid = sales.filter((x) => owing(x) > 0);
  const owed = sales.filter((x) => !x.cancelledAt && x.change === 'forgot' && !x.returnedAt);
  let branchList: { id: string; name: string }[] = [];
  try { branchList = JSON.parse(getMeta('branches') ?? '[]'); } catch { /* none yet */ }
  const branchSales = branchList.map((b) => { const x = spaceInfo(b.id); return { ...b, sales: x.sales, given: x.given }; });
  const branchOf = (id: string) => branchSales.find((b) => b.sales.some((x) => x.id === id))?.name ?? '';
  const waitingCash = branchSales.map((b) => ({ name: b.name, give: toGive(b.sales, b.given), since: oldestNotGiven(b.sales, b.given) })).filter((b) => b.give > 0);
  const tiles: [string, number, boolean?][] = [
    ['Cash in drawer', s.cash], ['Telebirr', s.telebirr], ['Bank', s.bank], ['Not paid (short)', s.short, s.short > 0],
  ];

  return (
    <ScrollView refreshControl={usePull()} contentContainerStyle={{ padding: 20, gap: 14 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View><T size={14} color={C.muted}>{dateText(now)}</T><T size={26} bold>Today</T></View>
        <NoteButton onPress={() => nav.go({ name: 'notes' })} />
      </Row>
      {!signedIn() && (
        <Card style={{ gap: 8, borderWidth: 2, borderColor: C.orange, backgroundColor: '#FFF6EC' }}>
          <T bold>Not connected to your shop</T>
          <T color={C.muted}>Enter your shop code once to see your branches here.</T>
          <Btn kind="main" label="Connect" onPress={() => nav.go({ name: 'settings' })} />
        </Card>
      )}
      {(() => {
        const waiting = membersCached().filter((m) => m.status === 'pending').length;
        const pending = membersCached().filter((m) => m.status === 'pending');
        return waiting > 0
          ? (
            <Card style={{ gap: 10, borderWidth: 2, borderColor: C.orange, backgroundColor: '#FFF6EC' }}>
              <T bold>{waiting} worker{waiting > 1 ? 's' : ''} waiting for your approval</T>
              {pending.slice(0, 2).map((m) => (
                <View key={m.uid} style={{ gap: 6 }}>
                  <T size={13} color={C.muted}>{m.name || 'New worker'} · {m.phone ? `0${m.phone.slice(-9)}` : ''} · {m.branchName}</T>
                  <Row>
                    <Btn style={{ flex: 1 }} kind="on" label="Approve" onPress={() => { approve(m).catch(() => {}); }} />
                    <Btn style={{ flex: 1 }} label="Decline" onPress={() => confirm(`Decline ${m.name || 'this worker'}?`, () => { reject(m).catch(() => {}); })} />
                  </Row>
                </View>
              ))}
              {waiting > 2 && <Btn label="See all" onPress={() => nav.go({ name: 'branches' })} />}
            </Card>
          )
          : null;
      })()}
      <ClockWarning />
      <SyncStrip />
      <Card style={{ padding: 10, gap: 10 }}>
        <WarmStrip>
          <T size={14}>Sales today · {s.count}</T>
          <T size={40} bold><Num value={s.total} size={40} bold /> <T size={18}>birr</T></T>
          {pct !== null && <T size={13} bold color={pct >= 0 ? '#14633C' : C.red}>{pct >= 0 ? '▲' : '▼'} {Math.abs(pct)}% vs yesterday</T>}
        </WarmStrip>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {tiles.map(([label, v, bad]) => (
            <View key={label} style={{ width: '48%', flexGrow: 1, backgroundColor: C.soft, borderRadius: 16, padding: 12 }}>
              <T size={13} color={C.muted}>{label}</T>
              <T size={19} bold color={bad ? C.red : C.ink}>{money(v)}</T>
            </View>
          ))}
        </View>
      </Card>
      {(() => {
        let list: { id: string; name: string }[] = [];
        try { list = JSON.parse(getMeta('branches') ?? '[]'); } catch { /* none yet */ }
        if (list.length < 1) return null;
        const rows = list.map((b, n) => { const x = spaceInfo(b.id); const mine = summary(x.sales, dayKey(now), 0); return { ...b, total: mine.total, count: mine.count, lastAt: x.lastAt, color: ['#F39230', '#7B6FD0', '#2E9E8F', '#D9577A'][n % 4] }; });
        const most = Math.max(1, ...rows.map((r) => r.total));
        return (
          <View style={{ gap: 8 }}>
            <T bold size={17} style={{ marginLeft: 4 }}>Branches today</T>
            {rows.map((r) => {
              const quiet = r.lastAt > 0 && now - r.lastAt > 2 * 86400000;
              return (
                <Pressable key={r.id} accessibilityRole="button" onPress={() => nav.go({ name: 'branch', id: r.id })} style={{ gap: 6, backgroundColor: C.card, borderRadius: 22, padding: 14, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1 }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Row style={{ gap: 10 }}><View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: r.color, alignItems: 'center', justifyContent: 'center' }}><T bold color="#fff">{(r.name[0] ?? '?').toUpperCase()}</T></View><T bold>{r.name}</T></Row>
                    <T bold>{money(r.total)}</T>
                  </Row>
                  <View style={{ height: 8, borderRadius: 4, backgroundColor: '#E4E4E9', overflow: 'hidden' }}><View style={{ width: `${(r.total / most) * 100}%`, height: 8, backgroundColor: r.color }} /></View>
                  <T size={12} color={quiet ? C.red : C.muted}>{r.count} sale{r.count === 1 ? '' : 's'}{r.lastAt ? ` · last saved ${dateText(r.lastAt)}` : ' · nothing saved yet'}{quiet ? ' · quiet for days' : ''}</T>
                </Pressable>
              );
            })}
          </View>
        );
      })()}
      <Card>
        <T bold>Last 7 days</T>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 90, marginTop: 10 }}>
          {days.map((d, i) => (
            <View key={d.at} style={{ flex: 1, alignItems: 'center', gap: 4, justifyContent: 'flex-end', height: '100%' }}>
              <View style={{ width: '100%', height: Math.max(4, (d.total / top) * 64), borderRadius: 6, backgroundColor: i === days.length - 1 ? C.orange : '#E4E4E9' }} />
              <T size={11} color={C.muted}>{d.day}</T>
            </View>
          ))}
        </View>
      </Card>
      <Card style={{ gap: 8 }}>
        <T bold>Needs attention</T>
        {low.length === 0 && unpaid.length === 0 && owed.length === 0 && waitingCash.length === 0 && <T color={C.muted}>Nothing right now.</T>}
        {low.slice(0, 6).map((i) => <Row key={i.id} style={{ justifyContent: 'space-between' }}><Row style={{ gap: 10, flex: 1 }}><View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: C.tint, alignItems: 'center', justifyContent: 'center' }}><Icon name="low" size={18} color={C.orangeText} /></View><T>{i.name}</T></Row><T bold color={C.red}>{i.qty} left</T></Row>)}
        {waitingCash.map((b) => {
          const days = Math.floor((now - b.since) / 86400000);
          return <Row key={b.name} style={{ justifyContent: 'space-between' }}><View style={{ flex: 1 }}><T>Cash not given · {b.name}</T>{days >= 2 && <T size={12} bold color={C.red}>Oldest is {days} days old</T>}</View><T bold color={days >= 2 ? C.red : C.ink}>{money(b.give)}</T></Row>;
        })}
        {unpaid.length > 0 && <T bold style={{ marginTop: 4 }}>Customers owe · {money(unpaid.reduce((a, x) => a + owing(x), 0))}</T>}
        {unpaid.sort((a, b) => a.at - b.at).slice(0, 8).map((x) => {
          const old = now - x.at > 2 * 86400000;
          return (
            <Pressable key={x.id} accessibilityRole="button" onPress={() => nav.go({ name: 'saleView', id: x.id })}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}><T>{x.credit ? 'Credit · ' : ''}{x.tag || 'No name'}</T><T size={12} color={old ? C.red : C.muted}>{[branchOf(x.id), dateText(x.at)].filter(Boolean).join(' · ')}</T></View>
                <T bold color={C.red}>{money(owing(x))}</T>
              </Row>
            </Pressable>
          );
        })}
        {owed.length > 0 && <Row style={{ justifyContent: 'space-between' }}><T>Change owed to customers</T><T bold>{money(owed.reduce((a, x) => a + changeOf(x), 0))}</T></Row>}
      </Card>
      <Btn label="Branches" onPress={() => nav.go({ name: 'branches' })} />
      {getMeta('refresh') ? null : <T color={C.red}>Not signed in. Open Settings and sign in to get the shop's data.</T>}
    </ScrollView>
  );
}
