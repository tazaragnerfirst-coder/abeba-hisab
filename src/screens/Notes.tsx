import { usePull } from '../Pull';
import { useState } from 'react';
import { Image, Pressable, ScrollView, TextInput, View } from 'react-native';
import { all, get, newId, put, useData } from '../db';
import { dateText, timeText } from '../logic';
import { Nav } from '../nav';
import Photo from '../photo';
import { share } from '../report';
import { sync } from '../sync';
import { Btn, C, Fab, Card, F, Row, T, confirm, notify, MoreMenu } from '../ui';

export function Notes({ nav }: { nav: Nav }) {
  useData();
  const list = all('notes').filter((n) => !n.deleted).sort((a, b) => b.at - a.at);
  return (
    <View style={{ flex: 1 }}>
    <ScrollView refreshControl={usePull()} contentContainerStyle={{ padding: 20, paddingBottom: 100, gap: 12 }}>
      <Row style={{ justifyContent: 'space-between' }}><T size={26} bold>Notes</T><Btn label="Back" onPress={nav.back} /></Row>
      {list.map((n) => (
        <Pressable key={n.id} accessibilityRole="button" onPress={() => nav.go({ name: 'note', id: n.id })}>
          <Card style={{ flexDirection: 'row', gap: 12, padding: 14 }}>
            {n.photo && <Image source={{ uri: n.photo }} style={{ width: 56, height: 56, borderRadius: 16 }} />}
            <View style={{ flex: 1 }}>
              <T size={16} style={{ maxHeight: 66, overflow: 'hidden' }}>{n.text || 'Photo'}</T>
              <T size={13} color={C.muted}>{dateText(n.at)}, {timeText(n.at)}</T>
            </View>
          </Card>
        </Pressable>
      ))}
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
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 12 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T size={26} bold>{old ? 'Note' : 'New note'}</T>
        <Row style={{ gap: 8 }}>
          <MoreMenu items={old ? [{ label: 'Delete note', onPress: () => confirm('Delete this note?', () => { put('notes', { ...old, deleted: true }); sync(); nav.back(); }) }] : []} />
          <Btn label="Back" onPress={nav.back} />
        </Row>
      </Row>
      <TextInput accessibilityLabel="Note" multiline value={text} onChangeText={setText} placeholder="Write here" placeholderTextColor={C.muted}
        style={{ minHeight: 160, textAlignVertical: 'top', backgroundColor: C.card, borderRadius: 24, padding: 18, fontSize: 17, color: C.ink, fontFamily: F.regular }} />
      <Photo value={photo} onChange={setPhoto} width={1100} />
      <Btn kind="main" label="Save" onPress={save} />
      {old && <Btn label="Share text" disabled={!text.trim()} onPress={() => share(`${dateText(old.at)}\n${text}`)} />}
    </ScrollView>
  );
}
