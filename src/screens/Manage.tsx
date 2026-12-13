import * as Updates from 'expo-updates';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import app from '../../app.json';
import { getMeta, items, pendingCount, put, setMeta, settings, useData } from '../db';
import { dateText, timeText } from '../logic';
import { Nav, Route } from '../nav';
import { handover, share, sms } from '../report';
import { signOut } from '../account';
import { cloudReady, pull, signedIn, sync } from '../sync';
import { updateNow } from '../update';
import { Btn, C, Card, Field, Row, T, confirm, num } from '../ui';

export function savedText() {
  const at = Number(getMeta('syncedAt'));
  if (!cloudReady) return 'Online backup is not set up yet';
  if (!signedIn()) return 'Online backup: not signed in';
  if (getMeta('role') === 'worker' && getMeta('status') !== 'approved') return 'Waiting for the owner to approve';
  if (getMeta('syncError')) return `Not saved online yet (${getMeta('syncError')})`;
  return at ? `Last saved online: ${dateText(at)}, ${timeText(at)}` : 'Not saved online yet';
}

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
    <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
      <T size={26} bold>{owner ? 'Items' : 'Manage'}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {links.map(([title, sub, to]) => {
          const kind = to && to.name === 'list' ? to.kind : undefined;
          const count = kind ? items().filter((i) => i.kind === kind || (kind === 'extra' && i.kind === 'shower')).length : undefined;
          return (
            <Pressable key={title} accessibilityRole="button" onPress={() => to && nav.go(to)} style={{ width: '48%', flexGrow: 1 }}>
              <Card style={{ gap: 4, minHeight: 92, justifyContent: 'space-between' }}>
                <T size={14} color={C.muted}>{title}</T>
                {count !== undefined ? <T size={30} bold>{count}</T> : <T size={13} color={C.muted}>{sub}</T>}
              </Card>
            </Pressable>
          );
        })}
      </View>
      <Row><Btn style={{ flex: 1 }} label="Send handover list" onPress={() => share(handover())} /><Btn label="SMS" onPress={() => sms(handover())} /></Row>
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
  const { isUpdatePending } = Updates.useUpdates();
  const run = async (job: () => Promise<void>, ok: string) => {
    setMessage('Please wait...');
    try { await job(); setMessage(getMeta('syncError') || ok); } catch (e) { setMessage(e instanceof Error ? e.message : String(e)); }
  };
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 12 }}>
      <Row style={{ justifyContent: 'space-between' }}><T size={26} bold>Settings</T><Btn label="Back" onPress={nav.back} /></Row>
      <Row><Field label="Asking price: add %" keyboardType="number-pad" value={markup} onChangeText={setMarkup} /><Field label="Warn when left" keyboardType="number-pad" value={lowAt} onChangeText={setLowAt} /></Row>
      <Btn kind="main" label="Save" onPress={() => { put('settings', { id: 'main', markup: num(markup), lowAt: num(lowAt) }); sync(); nav.back(); }} />
      <T size={18} bold style={{ marginTop: 12 }}>Online backup</T>
      <T color={C.muted}>{savedText()}</T>
      {cloudReady && signedIn() && <View style={{ gap: 10 }}><Btn label="Save online now" onPress={() => run(sync, 'Saved')} /><Btn label="Get the latest from the shop" onPress={() => run(pull, 'Done')} /></View>}
      <T size={18} bold style={{ marginTop: 12 }}>Account</T>
      <T color={C.muted}>{`+251 ${getMeta('phone') ?? ''} · ${getMeta('role') === 'owner' ? 'Owner' : `Branch: ${getMeta('branchName') || '-'}`}`}</T>
      {getMeta('role') === 'owner' && <T color={C.muted}>Shop code: {getMeta('shop')}</T>}
      {getMeta('role') !== 'owner' && !(signedIn() && getMeta('status') === 'approved') && <Btn kind="on" label="Connect to the shop" onPress={() => setMeta('skipAuth', '')} />}
      <Btn label="Sign out" onPress={() => confirm(pendingCount() > 0 ? `${pendingCount()} changes are not saved online yet. Tap "Save online now" first. Sign out anyway?` : 'Sign out? Data on this phone stays.', signOut)} />
      {!!message && <T>{message}</T>}
      <T size={18} bold style={{ marginTop: 12 }}>App version</T>
      <T color={C.muted}>{Updates.createdAt ? `Current version from ${dateText(Updates.createdAt.getTime())}, ${timeText(Updates.createdAt.getTime())}` : `Version ${app.expo.version}`}</T>
      <Btn kind={isUpdatePending ? 'on' : 'plain'} label={isUpdatePending ? 'Update ready: restart now' : 'Check for update'} onPress={() => { setNote('Checking...'); updateNow(isUpdatePending).then(setNote, (e) => setNote(e instanceof Error ? `Could not update: ${e.message}` : 'Could not update')); }} />
      {!!note && <T>{note}</T>}
    </ScrollView>
  );
}
