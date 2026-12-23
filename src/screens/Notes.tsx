import { usePull } from '../Pull';
import { useState } from 'react';
import { Image, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { all, get, newId, put, useData } from '../db';
import { dateText, timeText } from '../logic';
import { Nav } from '../nav';
import Photo from '../photo';
import { share } from '../report';
import { sync } from '../sync';
import { Btn, C, Fab, Card, F, Row, T, confirm, notify, MoreMenu } from '../ui';
import { Ico, W } from '../wallet';

/** Big title on the grey page with a round back button (soft notes style). */
function Top({ title, sub, nav, right, backRight }: { title: string; sub?: string; nav: Nav; right?: React.ReactNode; backRight?: boolean }) {
  const top = useSafeAreaInsets().top;
  const back = (
    <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={nav.back} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
      <Ico name="left" size={22} sw={2.2} />
    </Pressable>
  );
  return (
    <View style={{ paddingTop: top + 10, flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 }}>
      {!backRight && back}
      <View style={{ flex: 1 }}>
        {!!sub && <T size={13} color={C.muted}>{sub}</T>}
        <T size={30} bold lines={1} style={{ letterSpacing: -1 }}>{title}</T>
      </View>
      {right}
      {backRight && back}
    </View>
  );
}

export function Notes({ nav }: { nav: Nav }) {
  useData();
  const [q, setQ] = useState('');
  const list = all('notes').filter((n) => !n.deleted).sort((a, b) => b.at - a.at);
  const shown = q.trim() ? list.filter((n) => (n.text ?? '').toLowerCase().includes(q.trim().toLowerCase())) : list;
  return (
    <View style={{ flex: 1 }}>
    <ScrollView refreshControl={usePull()} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 110, gap: 12 }}>
      <Top title="My notes" nav={nav} />
      <TextInput accessibilityLabel="Search notes" value={q} onChangeText={setQ} placeholder="Search..." placeholderTextColor={C.muted}
        style={{ height: 50, borderRadius: 25, backgroundColor: '#F6F6F7', paddingHorizontal: 22, fontSize: 15, color: C.ink, fontFamily: F.regular }} />
      {list.length === 0 && <T color={C.muted}>No notes yet. Tap + to write one.</T>}
      {list.length > 0 && shown.length === 0 && <T color={C.muted}>No note matches.</T>}
      {shown.map((n, i) => {
        const first = (n.text ?? '').trim().split('\n')[0];
        return (
          <Pressable key={n.id} accessibilityRole="button" accessibilityLabel={first || 'Photo note'} onPress={() => nav.go({ name: 'note', id: n.id })}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#F6F6F7', borderRadius: 26, padding: 14 }}>
            {n.photo ? <Image source={{ uri: n.photo }} style={{ width: 50, height: 50, borderRadius: 25 }} /> : (
              <View style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: i === 0 && !q ? '#FFE3CC' : '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
                <T size={20} bold color={i === 0 && !q ? C.orangeText : C.ink}>{(first[0] ?? '?').toUpperCase()}</T>
              </View>
            )}
            <View style={{ flex: 1 }}>
              <T size={16} bold lines={2}>{first || 'Photo'}</T>
              <T size={13} color={C.muted}>{dateText(n.at).replace(/^[^,]+, /, '')} · {timeText(n.at)}</T>
            </View>
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}><Ico name="right" size={18} sw={2.2} /></View>
          </Pressable>
        );
      })}
    </ScrollView>
    <Fab label="New note" onPress={() => nav.go({ name: 'note' })} />
    </View>
  );
}

export function NoteEdit({ nav, id }: { nav: Nav; id?: string }) {
  const old = id ? get('notes', id) : undefined;
  const [text, setText] = useState(old?.text ?? '');
  const [photo, setPhoto] = useState(old?.photo);
  const save = () => {
    if (!text.trim() && !photo) return notify('Write something or add a photo');
    put('notes', { id: id ?? newId(), at: old?.at ?? Date.now(), text: text.trim(), photo });
    sync();
    nav.back();
  };
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24, gap: 12 }}>
      <Top title={old ? 'Note' : 'New note'} sub={dateText(old?.at ?? Date.now())} nav={nav} backRight
        right={old ? <MoreMenu items={[{ label: 'Delete note', onPress: () => confirm('Delete this note?', () => { put('notes', { ...old, deleted: true }); sync(); nav.back(); }) }]} /> : undefined} />
      <View style={{ backgroundColor: '#F6F6F7', borderRadius: 32, padding: 22, minHeight: 340 }}>
        <TextInput accessibilityLabel="Note" multiline value={text} onChangeText={setText} placeholder="Write your note here..." placeholderTextColor={C.muted}
          style={{ flex: 1, minHeight: 290, textAlignVertical: 'top', fontSize: 17, color: C.ink, fontFamily: F.regular }} />
      </View>
      <Photo value={photo} onChange={setPhoto} width={1100} />
      <Pressable accessibilityRole="button" onPress={save} style={{ height: 62, borderRadius: 31, backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center' }}>
        <T size={16} bold color="#FFFFFF">Save note</T>
      </Pressable>
      {old && <Btn label="Share text" disabled={!text.trim()} onPress={() => share(`${dateText(old.at)}\n${text}`)} />}
    </ScrollView>
  );
}
