import { Alert, Image, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Btn, Row } from './ui';

/** A small copy is kept inside the record, so that it is backed up with it. */
export default function Photo({ value, onChange, square, width = 480 }: { value?: string; onChange: (v?: string) => void; square?: boolean; width?: number }) {
  const pick = async (camera: boolean) => {
    try {
      if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return;
      const options = { mediaTypes: ['images' as const], allowsEditing: !!square, aspect: [1, 1] as [number, number] };
      const r = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      if (r.canceled) return;
      const image = await ImageManipulator.manipulate(r.assets[0].uri).resize({ width }).renderAsync();
      const out = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.5, base64: true });
      onChange(`data:image/jpeg;base64,${out.base64}`);
    } catch (e) { Alert.alert('Photo failed', String(e)); }
  };
  return (
    <View style={{ gap: 8 }}>
      {value && <Image source={{ uri: value }} resizeMode="contain" style={{ width: '100%', aspectRatio: square ? 1 : 3 / 4, borderRadius: 28 }} />}
      <Row><Btn style={{ flex: 1 }} label="Take photo" onPress={() => pick(true)} /><Btn style={{ flex: 1 }} label="From gallery" onPress={() => pick(false)} /></Row>
      {value && <Btn label="Remove photo" onPress={() => onChange(undefined)} />}
    </View>
  );
}
