import * as Updates from 'expo-updates';
import { ReactNode, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import app from '../../app.json';
import { OWNER } from '../variant';
import { getMeta, items, pendingCount, put, setMeta, settings, useData } from '../db';
import { dateText, timeText } from '../logic';
import { Nav, Route } from '../nav';
import { handover, share, sms } from '../report';
import { connectOwner, connectWorker, signOut } from '../account';
import { cleanCode } from '../account-logic';
import { cloudReady, pull, signedIn, sync } from '../sync';
import { updateNow } from '../update';
import { usePull } from '../Pull';
import { Btn, C, Card, F, Icon, PATHS, Row, T, confirm, num } from '../ui';

export function savedText() {
  const at = Number(getMeta('syncedAt'));
  if (!cloudReady) return 'Online backup is not set up yet';
  if (!signedIn()) return 'Online backup: not signed in';
  if (getMeta('role') === 'worker' && getMeta('status') !== 'approved') return 'Waiting for the owner to approve';
  if (getMeta('syncError')) return `Not saved online yet (${getMeta('syncError')})`;
  return at ? `Last saved online: ${dateText(at)}, ${timeText(at)}` : 'Not saved online yet';
}

const savedState = (): ['ok' | 'warn', string] => { const t = savedText(); return [t.startsWith('Last saved') ? 'ok' : 'warn', t]; };

const ICON: Record<string, keyof typeof PATHS> = { Flowers: 'sell', Pots: 'grid', Supplies: 'stockin', 'Shower prices': 'price', 'Stock count': 'count', 'Shop assets': 'doc', Damaged: 'warn', Settings: 'cog' };

export default function Manage({ nav, owner }: { nav: Nav; owner?: boolean }) {
  useData();
  const rows: [string, string, Route | null][] = [
    ['Flowers', 'Photo, name, price, quantity', { name: 'list', kind: 'flower' }],
    ['Pots', 'Flower pots and vases for sale', { name: 'list', kind: 'pot' }],
    ['Supplies', 'Soil, compost, marble', { name: 'list', kind: 'supply' }],
    ['Shower prices', 'Shower and extras', { name: 'list', kind: 'extra' }],
    ['Stock count', 'Check what is on the shelf', { name: 'count', tab: 'flower' }],
    ['Shop assets', 'Things in your care', { name: 'list', kind: 'asset' }],
    ['Damaged', 'Dried and broken items with photos', { name: 'damaged' }],
    ['Settings', 'Asking price, backup', { name: 'settings' }],
  ];
  // the owner has Settings as its own tab; counting, damage and asset checks belong to the branch workers; shower prices are set per branch
  const links = owner ? rows.filter(([t]) => !['Settings', 'Shower prices', 'Stock count', 'Damaged', 'Shop assets'].includes(t)) : rows;
  return (
    <ScrollView refreshControl={usePull()} contentContainerStyle={{ padding: 20, gap: 14 }}>
      <T size={26} bold>{owner ? 'Items' : 'Manage'}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {links.map(([title, sub, to]) => {
          const kind = to && to.name === 'list' ? to.kind : undefined;
          const count = kind ? items().filter((i) => i.kind === kind || (kind === 'extra' && i.kind === 'shower')).length : undefined;
          return (
            <Pressable key={title} accessibilityRole="button" onPress={() => to && nav.go(to)} style={{ width: '48%', flexGrow: 1 }}>
              <Card style={{ gap: 4, minHeight: 120, justifyContent: 'space-between' }}>
                <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: C.tint, alignItems: 'center', justifyContent: 'center' }}><Icon name={ICON[title] ?? 'grid'} size={19} color={C.orangeText} /></View>
                <T size={14} color={C.muted}>{title}</T>
                {count !== undefined ? <T size={30} bold>{count}</T> : <T size={13} color={C.muted}>{sub}</T>}
              </Card>
            </Pressable>
          );
        })}
      </View>
      {!owner && <Row><Btn style={{ flex: 1 }} label="Send handover list" onPress={() => share(handover())} /><Btn label="SMS" onPress={() => sms(handover())} /></Row>}
      <T size={13} color={C.muted}>{savedText()} · Version {app.expo.version}</T>
    </ScrollView>
  );
}

export function Settings({ nav }: { nav: Nav }) {
  useData();
  const current = settings();
  const [markup, setMarkup] = useState(String(current.markup));
  const [lowAt, setLowAt] = useState(String(current.lowAt));
  const [message, setMessage] = useState('');
  const [note, setNote] = useState('');
  const [, redraw] = useState(0);
  const [more, setMore] = useState(false);
  const [code, setCode] = useState('');
  const [who, setWho] = useState('');
  const [place, setPlace] = useState('');
  const { isUpdatePending } = Updates.useUpdates();
  const run = async (job: () => Promise<void>, ok: string) => {
    setMessage('Please wait...');
    try { await job(); setMessage(getMeta('syncError') || ok); } catch (e) { setMessage(e instanceof Error ? e.message : String(e)); }
  };
  const changed = num(markup) !== current.markup || num(lowAt) !== current.lowAt;
  const owner = OWNER;
  const online = cloudReady && signedIn();
  const [state, text] = savedState();
  const Line = ({ title, sub, right, onPress, red, last, icon }: { icon?: keyof typeof PATHS; title: string; sub?: string; right?: ReactNode; onPress?: () => void; red?: boolean; last?: boolean }) => (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} disabled={!onPress} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16, borderBottomWidth: last ? 0 : 1, borderBottomColor: C.line }}>
      {icon && <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: red ? '#FBE4E2' : C.tint, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={19} color={red ? C.red : C.orangeText} /></View>}
      <View style={{ flex: 1 }}>
        <T bold color={red ? C.red : C.ink}>{title}</T>
        {!!sub && <T size={13} color={C.muted}>{sub}</T>}
      </View>
      {right}
    </Pressable>
  );
  const Group = ({ title, children }: { title: string; children: ReactNode }) => (
    <View style={{ gap: 6 }}>
      <T size={12} bold color={C.muted} style={{ marginLeft: 6, letterSpacing: 0.8 }}>{title.toUpperCase()}</T>
      <Card style={{ padding: 0, overflow: 'hidden' }}>{children}</Card>
    </View>
  );
  const NumBox = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
    <TextInput accessibilityLabel="Number" keyboardType="number-pad" value={value} onChangeText={onChange} style={{ width: 72, flexGrow: 0, flexShrink: 0, textAlign: 'center', backgroundColor: C.soft, borderRadius: 12, borderWidth: 1.5, borderColor: C.line, paddingVertical: 8, paddingHorizontal: 12, fontSize: 18, color: C.ink, fontFamily: F.bold }} />
  );
  const field = (label: string, v: string, set: (t: string) => void, extra?: object, hint?: string) => (
    <View style={{ paddingVertical: 10, paddingHorizontal: 16, gap: 4, borderBottomWidth: 1, borderBottomColor: C.line }}>
      <T size={12} bold color={C.muted}>{label.toUpperCase()}</T>
      <TextInput accessibilityLabel={label} value={v} onChangeText={set} placeholder={hint} placeholderTextColor="#B8B8C0" style={{ fontSize: 17, color: C.ink, fontFamily: F.regular, paddingVertical: 4, ...extra }} />
    </View>
  );
  const connect = () => run(async () => { if (owner) await connectOwner(code, who || 'Owner'); else await connectWorker(code, place, who); redraw((n) => n + 1); }, 'Connected');
  const ready = owner ? code.length === 0 || code.length === 6 : code.length === 6 && !!place.trim() && !!who.trim();
  return (
    <ScrollView refreshControl={usePull()} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 16 }}>
      <Row style={{ justifyContent: 'space-between' }}><T size={26} bold>Settings</T><Btn label="Back" onPress={nav.back} /></Row>
      <Group title="Shop">
        {signedIn() ? (<>
          <Line icon="user" title={getMeta('name') || (owner ? 'Owner' : 'Worker')} sub={owner ? 'Owner' : getMeta('branchName') || 'No branch'} />
          <Line icon="link" title="Shop code" sub={getMeta('shop') ?? ''} />
          <Line title={more ? 'Less' : 'More'} last={!more} onPress={() => setMore(!more)} right={<T color={C.muted}>{more ? '˄' : '˅'}</T>} />
          {more && <Line icon="link" title="Disconnect from shop" red last onPress={() => confirm(pendingCount() > 0 ? `${pendingCount()} changes are not saved online yet. Tap "Save online now" first. Disconnect anyway?` : 'Disconnect? Data on this phone stays.', () => { signOut(); redraw((n) => n + 1); })} />}
        </>) : (<>
          {field(owner ? 'Shop code (leave empty for a new shop)' : 'Shop code', code, (t) => setCode(cleanCode(t)), { letterSpacing: 4, fontFamily: F.bold }, owner ? 'Empty = new shop' : 'AB7K29')}
          {field(owner ? 'Your name (optional)' : 'Your name', who, setWho)}
          {!owner && field('Branch name', place, setPlace)}
          <Line icon="link" title="Connect" sub={message || (owner && !code ? 'First owner phone: makes your shop and its code. Second owner: type the same code.' : ready ? undefined : 'Without a connection, everything is kept on this phone only')} onPress={ready ? connect : undefined} right={<T bold color={ready ? C.orangeText : C.muted}>›</T>} last />
        </>)}
      </Group>
      <Group title="Prices">
        <Line icon="price" title="Asking price: add" sub="On top of the item price" right={<NumBox value={markup} onChange={setMarkup} />} />
        <Line icon="low" title="Warn when left" sub="Low stock mark appears at this number" right={<NumBox value={lowAt} onChange={setLowAt} />} last />
      </Group>
      {changed && <Btn kind="main" label="Save changes" onPress={() => { put('settings', { id: 'main', markup: num(markup), lowAt: num(lowAt) }); sync(); nav.back(); }} />}
      <Group title="Online backup">
        <Line icon="cloud" title={text} sub={message || undefined} right={<View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: state === 'ok' ? '#1E7A4C' : C.orange }} />} last={!online} />
        {online && <Line icon="cloud" title="Save online now" onPress={() => run(sync, 'Saved')} right={<T color={C.muted}>›</T>} />}
        {online && <Line icon="change" title="Get the latest from the shop" onPress={() => run(pull, 'Done')} right={<T color={C.muted}>›</T>} last />}
      </Group>
      <Group title="App">
        <Line icon="app" title="Version" sub={note || (Updates.createdAt ? `From ${dateText(Updates.createdAt.getTime())}, ${timeText(Updates.createdAt.getTime())}` : `Version ${app.expo.version}`)}
          right={<T bold color={isUpdatePending ? C.orangeText : C.muted}>{isUpdatePending ? 'Restart now' : 'Check ›'}</T>}
          onPress={() => { setNote('Checking...'); updateNow(isUpdatePending).then(setNote, (e) => setNote(e instanceof Error ? `Could not update: ${e.message}` : 'Could not update')); }} />
      </Group>
    </ScrollView>
  );
}

const Pill = ({ ok, text }: { ok: boolean; text: string }) => (
  <View style={{ backgroundColor: ok ? '#E3F4EA' : '#FDEBD3', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 }}>
    <T size={12} bold color={ok ? '#1E7A4C' : '#7A4300'}>{text}</T>
  </View>
);
