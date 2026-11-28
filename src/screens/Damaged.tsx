import { FlatList, Image, View } from 'react-native';
import { all, useData } from '../db';
import { dateText, timeText } from '../logic';
import { Nav } from '../nav';
import { Btn, C, Card, Row, T } from '../ui';

export default function Damaged({ nav }: { nav: Nav }) {
  useData();
  const list = all('moves').filter((m) => m.type === 'damaged').sort((a, b) => b.at - a.at);
  return (
    <FlatList
      contentContainerStyle={{ padding: 20, gap: 12 }}
      data={list}
      keyExtractor={(m) => m.id}
      ListHeaderComponent={<Row style={{ justifyContent: 'space-between' }}><T size={26} bold>Damaged</T><Btn label="Back" onPress={nav.back} /></Row>}
      ListEmptyComponent={<T color={C.muted}>Nothing recorded. Open an item and use Dried / damaged.</T>}
      renderItem={({ item }) => (
        <Card style={{ gap: 8 }}>
          <View>
            <T size={17} bold>{item.name} × {item.qty}</T>
            <T size={13} color={C.muted}>{dateText(item.at)}, {timeText(item.at)}</T>
            {!!item.note && <T>{item.note}</T>}
          </View>
          {item.photo && <Image source={{ uri: item.photo }} resizeMode="contain" style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: 20 }} />}
        </Card>
      )}
    />
  );
}
