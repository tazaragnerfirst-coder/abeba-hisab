import { useState } from 'react';
import { Alert, FlatList, Image, Pressable, ScrollView, View } from 'react-native';
import { all, get, stockMove, useData } from '../db';
import { Move, dateText, groupDamaged, timeText } from '../logic';
import { Nav } from '../nav';
import { sync } from '../sync';
import { Btn, C, Card, Row, Sheet, T, confirm } from '../ui';

export default function Damaged({ nav }: { nav: Nav }) {
  useData();
  const [open, setOpen] = useState<string | null>(null);
  // the item's name as it is now, so a corrected name also fixes old records
  const groups = groupDamaged(all('moves'), (m) => get('items', m.itemId)?.name ?? m.name);
  const shown = groups.find((g) => g.name === open);

  const addOne = (name: string, records: Move[]) => {
    const item = records.map((m) => get('items', m.itemId)).find((i) => i && !i.deleted && i.qty > 0);
    if (!item) return Alert.alert(`No ${name} left in stock`);
    confirm(`One more ${name} dried / damaged?`, () => {
      stockMove(get('items', item.id)!, 'damaged', 1);
      sync();
    });
  };

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        contentContainerStyle={{ padding: 20, gap: 10 }}
        data={groups}
        keyExtractor={(g) => g.name}
        ListHeaderComponent={<Row style={{ justifyContent: 'space-between' }}><T size={26} bold>Damaged</T><Btn label="Back" onPress={nav.back} /></Row>}
        ListEmptyComponent={<T color={C.muted}>Nothing recorded. Open an item and use Dried / damaged.</T>}
        renderItem={({ item: g }) => {
          const photo = g.records.find((m) => m.photo)?.photo ?? get('items', g.records[0].itemId)?.photo;
          return (
            <Pressable accessibilityRole="button" onPress={() => setOpen(g.name)}>
              <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 24 }}>
                {photo
                  ? <Image source={{ uri: photo }} style={{ width: 64, height: 64, borderRadius: 16 }} />
                  : <View style={{ width: 64, height: 64, borderRadius: 16, backgroundColor: '#E8E8EC' }} />}
                <View style={{ flex: 1 }}>
                  <T size={16} bold lines={1}>{g.name} × {g.qty}</T>
                  <T size={12} color={C.muted} lines={2}>{dateText(g.records[0].at)} ›</T>
                </View>
                <Btn label="+1" onPress={() => addOne(g.name, g.records)} style={{ minHeight: 48 }} />
              </Card>
            </Pressable>
          );
        }}
      />
      {shown && (
        <Sheet close={() => setOpen(null)}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T size={20} bold style={{ flexShrink: 1 }}>{shown.name} × {shown.qty}</T>
            <Btn label="Close" onPress={() => setOpen(null)} style={{ minHeight: 44 }} />
          </Row>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 10 }}>
            {shown.records.map((m) => (
              <Card key={m.id} style={{ gap: 8, padding: 14 }}>
                <View>
                  <T bold>× {m.qty}</T>
                  <T size={13} color={C.muted}>{dateText(m.at)}, {timeText(m.at)}</T>
                  {!!m.note && <T>{m.note}</T>}
                </View>
                {m.photo && <Image source={{ uri: m.photo }} resizeMode="contain" style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: 20 }} />}
              </Card>
            ))}
          </ScrollView>
        </Sheet>
      )}
    </View>
  );
}
