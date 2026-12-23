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
import { Btn, C, Card, Row, T, confirm, money } from '../ui';
import Calculator from '../calculator';
import { usePill } from '../status';
import { moneyC, Band, ChartCard, Chip, DropMenu, ItemsBlock, Sheet2, StatusPill, Tile, W, WalletTop, Ico } from '../wallet';
import { useState } from 'react';

/** The owner's first screen: today at a glance, the last 7 days, and what needs attention. */
export default function OwnerHome({ nav, pick, setPick, branches }: { nav: Nav; pick: string; setPick: (id: string) => void; branches: { id: string; name: string }[] }) {
  useData();
  const [menu, setMenu] = useState(false);
  const [picker, setPicker] = useState(false);
  const pill = usePill();
  const now = Date.now();
  const sales = all('sales');
  const s = summary(sales, dayKey(now), floatFor(now));
  const two = lastDays(sales, 14, now);
  const days = two.slice(7);
  const weekTotal = days.reduce((a, d) => a + d.total, 0);
  const lastWeek = two.slice(0, 7).reduce((a, d) => a + d.total, 0);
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
    <ScrollView style={{ backgroundColor: W.dark }} refreshControl={usePull()} contentContainerStyle={{ flexGrow: 1 }}>
      <WalletTop
        hello={`Hi ${getMeta('name') || 'there'}!`} line="Here are today's sales of all branches" amount={s.total} menu={() => setMenu(true)}
        pill={pill.mode ? <StatusPill mode={pill.mode} onPress={pill.press} /> : null}
        chips={<>
          <Chip><View style={{ width: 20, height: 20, borderRadius: 6, backgroundColor: W.dark, alignItems: 'center', justifyContent: 'center' }}><T size={11} bold color="#FFFFFF">Br</T></View><T size={13} bold color={W.soft}>ETB</T></Chip>
          {branches.length > 1 && <Chip onPress={() => setPicker(true)}><T size={13} bold color={W.soft} style={{ marginLeft: 6 }}>{pick === 'all' ? 'All branches' : branches.find((x) => x.id === pick)?.name ?? 'All branches'}</T><Ico name="down" size={14} color={W.soft} sw={2.6} /></Chip>}
        </>}
      />
      <Band left={{ label: 'Branches', icon: 'store', badge: membersCached().filter((m) => m.status === 'pending').length, onPress: () => nav.go({ name: 'branches' }) }} mid={{ label: 'Reports', icon: 'bars', onPress: () => nav.go({ name: 'ownerReports' }) }} right={{ label: 'History', icon: 'clock', onPress: () => nav.go({ name: 'history' }) }} />
      <DropMenu visible={menu} close={() => setMenu(false)} rows={[{ key: 'settings', title: 'Settings', sub: 'Shop, backup, alerts', icon: 'gear', onPress: () => nav.go({ name: 'settings' }) }]} />
      <DropMenu visible={picker} close={() => setPicker(false)} right={false} rows={[{ id: 'all', name: 'All branches' }, ...branches].map((x) => ({ key: x.id, title: x.name, on: pick === x.id, onPress: () => setPick(x.id) }))} />
      <Sheet2>
        <ItemsBlock
          tiles={[
            { key: 'notes', label: 'Notes', icon: 'note', bg: '#F7E2A6', fg: '#4A3500', onPress: () => nav.go({ name: 'notes' }) },
            { key: 'calc', label: 'Calculator', icon: 'calc', bg: '#E4E0F2', fg: '#2A2540', wrap: (make) => <Calculator trigger={(show) => make(show)} /> },
            { key: 'manage', label: 'Manage', icon: 'sliders', bg: '#CFE0F0', fg: '#1B2F44', onPress: () => nav.go({ name: 'manage' }) },
          ] as Tile[]}
          side={(w) => <ChartCard width={w} title="This Week" sub={`Today ${moneyC(s.total)}`} big={moneyC(weekTotal)} pct={change(weekTotal, lastWeek)} values={days.map((d) => d.total)} />}
        />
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
      <SyncStrip issuesOnly />
      <Card>
        <T bold>Money today</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          {tiles.map(([label, v, bad]) => (
            <View key={label} style={{ width: '48%', flexGrow: 1, backgroundColor: C.soft, borderRadius: 14, padding: 12 }}>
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
          <Card style={{ gap: 10 }}>
            <T bold>Branches today</T>
            {rows.map((r) => {
              const quiet = r.lastAt > 0 && now - r.lastAt > 2 * 86400000;
              return (
                <Pressable key={r.id} accessibilityRole="button" onPress={() => nav.go({ name: 'branch', id: r.id })} style={{ gap: 5 }}>
                  <Row style={{ justifyContent: 'space-between' }}><T bold>{r.name}</T><T bold>{money(r.total)}</T></Row>
                  <View style={{ height: 8, borderRadius: 4, backgroundColor: '#E4E4E9', overflow: 'hidden' }}><View style={{ width: `${(r.total / most) * 100}%`, height: 8, backgroundColor: r.color }} /></View>
                  <T size={12} color={quiet ? C.red : C.muted}>{r.count} sale{r.count === 1 ? '' : 's'}{r.lastAt ? ` · last saved ${dateText(r.lastAt)}` : ' · nothing saved yet'}{quiet ? ' · quiet for days' : ''}</T>
                </Pressable>
              );
            })}
          </Card>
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
        {low.slice(0, 6).map((i) => <Row key={i.id} style={{ justifyContent: 'space-between' }}><T>{i.name}</T><T bold color={C.red}>{i.qty} left</T></Row>)}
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
      {getMeta('refresh') ? null : <T color={C.red}>Not signed in. Open Settings and sign in to get the shop's data.</T>}
      </Sheet2>
    </ScrollView>
  );
}
