import { usePull } from '../Pull';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { approve, membersCached, refreshAll, reject, removeMember } from '../account';
import { branchesOf, Member } from '../account-logic';
import { branchPrice, getMeta, items, setBranchPrice, useData } from '../db';
import { Nav } from '../nav';
import { Btn, C, Card, Field, Row, T, confirm, notify, num } from '../ui';

const phoneOf = (m: Member) => `+251 ${m.phone}`;

/** Requests to join, and the shop's branches. */
export default function Branches({ nav }: { nav: Nav }) {
  useData();
  const members = membersCached();
  const pending = members.filter((m) => m.status === 'pending');
  const branches = branchesOf(members);
  const [busy, setBusy] = useState('');
  const act = async (id: string, job: () => Promise<void>) => { setBusy(id); try { await job(); await refreshAll(); } catch (e) { notify(e instanceof Error ? e.message : String(e)); } setBusy(''); };

  return (
    <ScrollView refreshControl={usePull()} contentContainerStyle={{ padding: 20, gap: 12 }}>
      <Row style={{ justifyContent: 'space-between' }}><T size={26} bold>Branches</T><Btn label="Back" onPress={nav.back} /></Row>
      <Card style={{ gap: 4 }}><T size={13} color={C.muted}>Shop code (give it to a new worker)</T><T size={30} bold style={{ letterSpacing: 4 }}>{getMeta('shop') ?? ''}</T></Card>
      {pending.map((m) => (
        <Card key={m.uid} style={{ gap: 8, borderWidth: 2, borderColor: C.orange }}>
          <T bold>New request</T>
          <View><T size={17} bold>{m.branchName}</T><T color={C.muted}>{`${m.name} · ${phoneOf(m)}`}</T></View>
          <Row><Btn style={{ flex: 1 }} kind="main" label="Approve" disabled={busy === m.uid} onPress={() => act(m.uid, () => approve(m))} /><Btn style={{ flex: 1 }} label="Reject" disabled={busy === m.uid} onPress={() => confirm(`Reject ${m.name}?`, () => act(m.uid, () => reject(m)))} /></Row>
        </Card>
      ))}
      {branches.length === 0 && pending.length === 0 && <T color={C.muted}>No branches yet. A worker joins with the shop code above and you approve here.</T>}
      {branches.map((b) => (
        <Card key={b.id} style={{ gap: 2 }}>
          <Btn label={`${b.name}  ·  ${b.members.length} worker${b.members.length > 1 ? 's' : ''}`} onPress={() => nav.go({ name: 'branch', id: b.id })} />
        </Card>
      ))}
      <Btn label="Refresh" onPress={() => act('refresh', async () => {})} />
    </ScrollView>
  );
}

/** One branch: its workers, and its own shower and extras prices. */
export function Branch({ nav, id }: { nav: Nav; id: string }) {
  useData();
  const b = branchesOf(membersCached()).find((x) => x.id === id);
  const priced = items().filter((i) => i.kind === 'shower' || i.kind === 'extra');
  const [prices, setPrices] = useState<Record<string, string>>(() => Object.fromEntries(priced.map((i) => [i.id, String(branchPrice(id, i.id) || '')])));
  const save = () => {
    for (const i of priced) if (num(prices[i.id] ?? '') !== branchPrice(id, i.id)) setBranchPrice(id, i.id, num(prices[i.id] ?? ''));
    refreshAll();
    nav.back();
  };
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 12 }}>
      <Row style={{ justifyContent: 'space-between' }}><T size={26} bold>{b?.name ?? 'Branch'}</T><Btn label="Back" onPress={nav.back} /></Row>
      <T size={18} bold>Shower and extras prices</T>
      <T color={C.muted}>Only for this branch.</T>
      {priced.map((i) => <Row key={i.id}><Field label={i.name} keyboardType="number-pad" value={prices[i.id] ?? ''} onChangeText={(v) => setPrices((p) => ({ ...p, [i.id]: v }))} /></Row>)}
      <Btn kind="main" label="Save prices" onPress={save} />
      <T size={18} bold style={{ marginTop: 8 }}>Workers</T>
      {b?.members.map((m) => (
        <Card key={m.uid} style={{ gap: 8 }}>
          <T bold>{m.name}</T><T color={C.muted}>{phoneOf(m)}</T>
          <Btn label="Remove" onPress={() => confirm(`Remove ${m.name} from ${b.name}?`, () => removeMember(m).then(() => refreshAll()))} />
        </Card>
      ))}
    </ScrollView>
  );
}
