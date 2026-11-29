import { ReactNode } from 'react';
import { Alert, Modal, Pressable, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle, StyleProp } from 'react-native';
import Svg, { Path } from 'react-native-svg';

export const C = { bg: '#F1F1F3', card: '#FFFFFF', soft: '#F8F8FA', ink: '#0D0D0F', muted: '#5F6370', line: '#D8D8DC', orange: '#F39230', orangeText: '#A85200', red: '#B3261E' };
export const F = { regular: 'Figtree_400Regular', bold: 'Figtree_700Bold' };

export function T({ children, size = 15, bold, color = C.ink, style, lines }: { children: ReactNode; size?: number; bold?: boolean; color?: string; style?: any; lines?: number }) {
  return <Text numberOfLines={lines} style={[{ fontSize: size, color, fontFamily: bold ? F.bold : F.regular }, style]}>{children}</Text>;
}
export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.card, style]}>{children}</View>;
export const Row = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.row, style]}>{children}</View>;

export function Btn({ label, onPress, kind = 'plain', style, disabled }: { label: string; onPress: () => void; kind?: 'plain' | 'main' | 'on'; style?: StyleProp<ViewStyle>; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.btn, kind === 'main' && s.main, kind === 'on' && s.on, (pressed || disabled) && { opacity: 0.5 }, style]}>
      <T bold={kind !== 'plain'} size={16} color={kind === 'on' ? '#FFFFFF' : C.ink}>{label}</T>
    </Pressable>
  );
}
/** Window that slides up from the bottom; tapping outside closes it. */
export function Sheet({ close, children }: { close: () => void; children: ReactNode }) {
  return (
    <Modal transparent animationType="slide" onRequestClose={close}>
      <Pressable accessibilityLabel="Close" style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }} onPress={close} />
      <View style={{ maxHeight: '85%', backgroundColor: C.bg, borderTopLeftRadius: 34, borderTopRightRadius: 34, padding: 20, gap: 12 }}>{children}</View>
    </Modal>
  );
}
/** Round − or + button. */
export function Round({ sign, label, onPress, dark }: { sign: '−' | '+'; label: string; onPress: () => void; dark?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => [{ width: 44, height: 44, borderRadius: 22, backgroundColor: dark ? C.ink : C.bg, alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.5 }]}>
      <T size={22} color={dark ? '#FFFFFF' : C.ink}>{sign}</T>
    </Pressable>
  );
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ flex: 1, gap: 4 }}>
      <T size={14} color={C.muted}>{label}</T>
      <TextInput accessibilityLabel={label} placeholderTextColor={C.muted} {...props} style={s.input} />
    </View>
  );
}
export const num = (v: string) => Math.max(0, Math.round(Number(v.replace(/[^0-9]/g, '')) || 0));
export const money = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const confirm = (title: string, yes: () => void) => Alert.alert(title, undefined, [{ text: 'No' }, { text: 'Yes', onPress: yes }]);

const PATHS = {
  send: 'M4 12l16-8-6 16-3-6z',
  sms: 'M4 5h16v11H9l-5 4z',
  history: 'M12 7v5l3 2M4 12a8 8 0 1 0 2-5M4 4v4h4',
  coin: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v8M8 12h8',
  check: 'M5 12l5 5 9-10',
  drop: 'M12 3c3.5 4.5 6 7.6 6 11a6 6 0 0 1-12 0c0-3.4 2.5-6.5 6-11z',
  plus: 'M12 4v16M4 12h16',
  calc: 'M6 3h12v18H6zM9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01',
  note: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7',
  today: 'M9 3h6a6 6 0 0 1 6 6v6a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6V9a6 6 0 0 1 6-6zM7 14l3-3 3 2 4-4',
  manage: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
};
export const Icon = ({ name, size = 28, color = C.ink }: { name: keyof typeof PATHS; size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><Path d={PATHS[name]} /></Svg>
);

export const NoteButton = ({ onPress }: { onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel="Notes" onPress={onPress}
    style={({ pressed }) => [s.round, pressed && { opacity: 0.5 }]}>
    <Icon name="note" size={24} />
  </Pressable>
);

export const s = StyleSheet.create({
  round: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: C.card, borderRadius: 28, padding: 18, elevation: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  btn: { minHeight: 52, borderRadius: 26, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  main: { backgroundColor: C.orange, borderColor: C.orange, minHeight: 58, borderRadius: 29 },
  on: { backgroundColor: C.ink, borderColor: C.ink },
  input: { height: 52, borderWidth: 1, borderColor: C.line, borderRadius: 18, backgroundColor: C.card, paddingHorizontal: 16, fontSize: 17, color: C.ink, fontFamily: F.regular },
});
