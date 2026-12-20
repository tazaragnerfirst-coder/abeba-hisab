import { ReactNode, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Animated, Easing, Modal, Pressable, PressableProps, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle, StyleProp, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

export const C = { bg: '#F6F5F1', card: '#FFFFFF', soft: '#F6F5F1', ink: '#16161D', muted: '#5F6370', line: '#E4E4EA', orange: '#F39230', orangeText: '#A85200', red: '#B3261E', green: '#14633C', tint: '#FFF1DB', chip: '#EDEDF2' };
export const F = { regular: 'Figtree_400Regular', bold: 'Figtree_700Bold' };

export function T({ children, size = 15, bold, color = C.ink, style, lines }: { children: ReactNode; size?: number; bold?: boolean; color?: string; style?: any; lines?: number }) {
  return <Text numberOfLines={lines} style={[{ fontSize: size, color, fontFamily: bold ? F.bold : F.regular, fontVariant: ['tabular-nums'] }, style]}>{children}</Text>;
}
/** Small white pill: orange "Not given" until the cash has gone to the owner, then green "Given". Without onPress it only shows the state. */
export function GivenPill({ on, onPress }: { on: boolean; onPress?: () => void }) {
  const color = on ? '#1B9A3E' : '#D9992B';
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#FFFFFF', borderRadius: 99, paddingVertical: 3, paddingLeft: 6, paddingRight: 11, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 5, shadowOffset: { width: 0, height: 2 }, elevation: 3 }}>
      <Svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <Circle cx={12} cy={12} r={9.5} />
        <Path d={on ? 'M8 12.5l2.7 2.7L16 9.5' : 'M12 7v6M12 16.5v.5'} />
      </Svg>
      <T size={12} bold color={color}>{on ? 'Given' : 'Not given'}</T>
    </View>
  );
  return onPress ? <Pressable accessibilityRole="button" accessibilityLabel={on ? 'Given to owner. Tap to undo' : 'Mark as given to owner'} hitSlop={8} onPress={onPress}>{body}</Pressable> : body;
}
export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.card, style]}>{children}</View>;
export const Row = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.row, style]}>{children}</View>;

// styles that place the button in its row; the rest (look and padding) moves with the press
const PLACE = ['flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf', 'margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical', 'width', 'position', 'top', 'left', 'right', 'bottom', 'zIndex'];
/** Pressable that shrinks a little under the finger and springs back. */
export function Press({ children, style, disabled, onPressIn, onPressOut, ...rest }: PressableProps & { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(1)).current;
  const flat = (StyleSheet.flatten(style) ?? {}) as Record<string, unknown>;
  const outer: Record<string, unknown> = {}, inner: Record<string, unknown> = {};
  for (const k of Object.keys(flat)) (PLACE.includes(k) ? outer : inner)[k] = flat[k];
  return (
    <Pressable {...rest} disabled={disabled} style={outer}
      onPressIn={(e) => { Animated.spring(v, { toValue: 0.96, speed: 60, bounciness: 0, useNativeDriver: true }).start(); onPressIn?.(e); }}
      onPressOut={(e) => { Animated.spring(v, { toValue: 1, speed: 24, bounciness: 10, useNativeDriver: true }).start(); onPressOut?.(e); }}>
      <Animated.View style={[inner, { flexGrow: 1, opacity: disabled ? 0.5 : 1, transform: [{ scale: v }] }]}>{children}</Animated.View>
    </Pressable>
  );
}
export function Btn({ label, onPress, kind = 'plain', style, disabled }: { label: string; onPress: () => void; kind?: 'plain' | 'main' | 'on'; style?: StyleProp<ViewStyle>; disabled?: boolean }) {
  return (
    <Press accessibilityRole="button" disabled={disabled} onPress={onPress} style={[s.btn, kind === 'main' && s.main, kind === 'on' && s.on, style]}>
      <T bold={kind !== 'plain'} size={16} color={kind === 'on' ? '#FFFFFF' : C.ink}>{label}</T>
    </Press>
  );
}
/** A number that rolls to its new value instead of jumping. */
export function Num({ value, ...p }: { value: number } & Omit<Parameters<typeof T>[0], 'children'>) {
  const [shown, setShown] = useState(value);
  const at = useRef(value);
  useEffect(() => {
    const a = new Animated.Value(at.current);
    const id = a.addListener(({ value: v }) => { at.current = v; setShown(v); });
    Animated.timing(a, { toValue: value, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(() => { at.current = value; setShown(value); });
    return () => { a.removeListener(id); a.stopAnimation(); };
  }, [value]);
  return <T {...p}>{money(shown)}</T>;
}

// A short message at the bottom with an Undo, for things that are easy to remove by mistake.
type Toast = { id: number; text: string; undo: () => void };
let toastNow: Toast | null = null;
let toastTimer: ReturnType<typeof setTimeout> | undefined;
const toastListeners = new Set<() => void>();
const toastEmit = () => toastListeners.forEach((f) => f());
export function toast(text: string, undo: () => void) {
  clearTimeout(toastTimer);
  toastNow = { id: Date.now(), text, undo };
  toastEmit();
  toastTimer = setTimeout(() => { toastNow = null; toastEmit(); }, 5000);
}
/** Draws the current message. `top` puts it at the top instead (used above popups, where the bottom is covered). */
export function ToastPill({ top }: { top?: boolean }) {
  const cur = useSyncExternalStore((f) => { toastListeners.add(f); return () => { toastListeners.delete(f); }; }, () => toastNow);
  const last = useRef<Toast | null>(null);
  const t = useRef(new Animated.Value(0)).current;
  if (cur) last.current = cur;
  useEffect(() => { Animated.timing(t, { toValue: cur ? 1 : 0, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, [cur?.id]);
  const m = cur ?? last.current;
  if (!m) return null;
  return (
    <Animated.View pointerEvents={cur ? 'auto' : 'none'} style={[{ position: 'absolute', left: 16, right: 16, alignItems: 'center', opacity: t, transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [top ? -12 : 12, 0] }) }] }, top ? { top: 48 } : { bottom: 112 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18, backgroundColor: C.ink, borderRadius: 26, paddingLeft: 20, paddingRight: 8, minHeight: 52 }}>
        <T color="#FFFFFF">{m.text}</T>
        <Pressable accessibilityRole="button" accessibilityLabel="Undo" hitSlop={8} onPress={() => { clearTimeout(toastTimer); toastNow = null; toastEmit(); m.undo(); }} style={{ paddingHorizontal: 14, minHeight: 44, justifyContent: 'center' }}>
          <T bold color={C.orange}>Undo</T>
        </Pressable>
      </View>
    </Animated.View>
  );
}

/** Bottom card: the dark layer fades in place while only the card slides up. `visible` is for windows that stay in the tree. */
export function Popup({ visible = true, close, children, style }: { visible?: boolean; close: () => void; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(visible);
  const { height } = useWindowDimensions();
  useEffect(() => {
    if (visible) {
      setMounted(true);
      Animated.timing(t, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    } else {
      Animated.timing(t, { toValue: 0, duration: 200, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(({ finished }) => { if (finished) setMounted(false); });
    }
  }, [visible]);
  const dismiss = () => Animated.timing(t, { toValue: 0, duration: 200, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(({ finished }) => { if (finished) close(); });
  if (!mounted) return null;
  return (
    <Modal transparent animationType="none" onRequestClose={dismiss}>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Animated.View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.4)', opacity: t }}>
          <Pressable accessibilityLabel="Close" style={{ flex: 1 }} onPress={dismiss} />
        </Animated.View>
        <ToastPill top />
        <Animated.View style={[{ maxHeight: '85%', backgroundColor: C.bg, borderTopLeftRadius: 34, borderTopRightRadius: 34, padding: 20, gap: 12, transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }) }] }, style]}>{children}</Animated.View>
      </View>
    </Modal>
  );
}
/** Window that slides up from the bottom; tapping outside closes it. */
export const Sheet = Popup;

/** A small "⋯" button. Risky actions (cancel, delete) wait inside it, in red, and are not shown on the page itself. */
export function MoreMenu({ items }: { items: { label: string; note?: string; onPress: () => void }[] }) {
  const [open, setOpen] = useState(false);
  if (!items.length) return null;
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="More options" hitSlop={8} onPress={() => setOpen(true)} style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="more" size={26} color={C.muted} />
      </Pressable>
      {open && (
        <Sheet close={() => setOpen(false)}>
          {items.map((i) => (
            <Pressable key={i.label} accessibilityRole="button" onPress={() => { setOpen(false); setTimeout(i.onPress, 250); }} style={{ paddingVertical: 14 }}>
              <T bold color={C.red}>{i.label}</T>
              {!!i.note && <T size={13} color={C.muted}>{i.note}</T>}
            </Pressable>
          ))}
          <Btn label="Close" onPress={() => setOpen(false)} />
        </Sheet>
      )}
    </>
  );
}

type Ask = { title: string; text?: string; yes?: () => void; danger?: boolean };
let ask: ((a: Ask) => void) | null = null;
/** Yes / No question in the app's own style. Removing or deleting gets a red Yes. */
export const confirm = (title: string, yes: () => void) => ask?.({ title, yes, danger: /remove|delete|cancel/i.test(title) });
/** Short message with one OK button. */
export const notify = (title: string, text?: string) => ask?.({ title, text });
/** Put once at the top of the app: draws the questions and messages above. */
export function DialogHost() {
  const [d, setD] = useState<Ask | null>(null);
  const last = useRef<Ask | null>(null);
  useEffect(() => { ask = (a) => { last.current = a; setD(a); }; return () => { ask = null; }; }, []);
  const a = d ?? last.current;
  const end = (then?: () => void) => { setD(null); then?.(); };
  return (
    <Popup visible={!!d} close={() => setD(null)}>
      {a && (
        <>
          <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#C9CAD2', marginTop: -8 }} />
          <T size={22} bold>{a.title}</T>
          {a.text ? <T color={C.muted}>{a.text}</T> : null}
          {a.yes ? (
            <>
              <Press accessibilityRole="button" onPress={() => end(a.yes)} style={[s.btn, { backgroundColor: a.danger ? C.red : C.orange, borderColor: a.danger ? C.red : C.orange }]}>
                <T bold size={16} color={a.danger ? '#FFFFFF' : C.ink}>Yes</T>
              </Press>
              <Btn label="No" onPress={() => end()} />
            </>
          ) : <Btn kind="main" label="OK" onPress={() => end()} />}
        </>
      )}
    </Popup>
  );
}
/** Search field with a clear button. */
export function SearchBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 26, paddingHorizontal: 16, height: 48, borderWidth: 1, borderColor: C.line }}>
      <TextInput accessibilityLabel="Search" placeholder="Search" placeholderTextColor={C.muted} value={value} onChangeText={onChange} style={{ flex: 1, fontFamily: F.regular, fontSize: 16, color: C.ink, paddingVertical: 0 }} />
      {value ? <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => onChange('')} hitSlop={12}><T size={18} color={C.muted}>✕</T></Pressable> : null}
    </View>
  );
}
/** Round − or + button. */
export function Round({ sign, label, onPress, dark }: { sign: '−' | '+'; label: string; onPress: () => void; dark?: boolean }) {
  return (
    <Press accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: dark ? C.ink : C.chip, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={sign === '+' ? 'plus' : 'minus'} size={20} color={dark ? '#FFFFFF' : C.ink} />
    </Press>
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

export const PATHS = {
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
  home: 'M3 11l9-8 9 8M5 10v10h14V10',
  sell: 'M6 7h12l-1 12H7zM9 7a3 3 0 0 1 6 0',
  count: 'M9 11l2 2 4-4M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z',
  stockin: 'M12 4v12M7 11l5 5 5-5M5 20h14',
  bell: 'M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15zM10 21h4',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  chev: 'M9 6l6 6-6 6',
  back: 'M15 6l-6 6 6 6',
  bank: 'M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18',
  phone: 'M9 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM11 18h2',
  cash: 'M5 6h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  owe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v6l3 2',
  low: 'M12 3l9 16H3zM12 10v4M12 17v.5',
  change: 'M4 12h13M13 7l5 5-5 5',
  grid: 'M5 4h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM14 4h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM5 13h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1zM14 13h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1z',
  doc: 'M6 3h9l3 3v15H6zM9 11h6M9 15h6',
  cog: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21a8 8 0 0 1 16 0',
  price: 'M4 12l8-8h8v8l-8 8zM15.5 7.5h.01',
  cloud: 'M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 11a3.5 3.5 0 0 1-.5 7z',
  app: 'M8 3h8a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM11 18h2',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  minus: 'M5 12h14',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  warn: 'M12 3a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19zM12 7v6M12 16.5v.5',
  dbl: 'M6 7l5 5-5 5M13 7l5 5-5 5',
  tick: 'M12 3a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19zM8 12.5l2.7 2.7L16 9.5',
};
export const Icon = ({ name, size = 28, color = C.ink }: { name: keyof typeof PATHS; size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><Path d={PATHS[name]} /></Svg>
);

export const NoteButton = ({ onPress }: { onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel="Notes" onPress={onPress}
    style={({ pressed }) => [s.round, pressed && { opacity: 0.5 }]}>
    <Icon name="note" size={24} />
  </Pressable>
);

export const s = StyleSheet.create({
  round: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: C.card, borderRadius: 28, padding: 18, elevation: 1, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  btn: { minHeight: 52, borderRadius: 26, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  main: { backgroundColor: C.orange, borderColor: C.orange, minHeight: 58, borderRadius: 29 },
  on: { backgroundColor: C.ink, borderColor: C.ink },
  input: { height: 52, borderWidth: 1, borderColor: C.line, borderRadius: 18, backgroundColor: C.card, paddingHorizontal: 16, fontSize: 17, color: C.ink, fontFamily: F.regular },
});

/** Round "+" that floats at the bottom right of a page. */
export const Fab = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ position: 'absolute', right: 20, bottom: 24, width: 60, height: 60, borderRadius: 30, backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center', elevation: 6 }}>
    <Icon name="plus" size={30} color="#FFFFFF" />
  </Pressable>
);

/** Warm yellow-to-cream wash behind the top of every page. */
export function Backdrop() {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 420 }}>
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="warm" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FEB42F" />
            <Stop offset="0.38" stopColor="#FFE9A6" />
            <Stop offset="0.62" stopColor="#FFFDCD" />
            <Stop offset="1" stopColor="#F6F5F1" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#warm)" />
      </Svg>
    </View>
  );
}

/** Floating round tab buttons: the open page is a black circle, the others white. */
export function FloatNav({ items }: { items: { icon: keyof typeof PATHS; label: string; on?: boolean; big?: boolean; onPress: () => void }[] }) {
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 14, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10 }}>
      {items.map((i) => {
        const size = i.big ? 64 : 52;
        const dark = i.on || i.big;
        return (
          <Press key={i.label} accessibilityRole="tab" accessibilityLabel={i.label} accessibilityState={{ selected: !!i.on }} onPress={i.onPress}
            style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: dark ? C.ink : '#FFFFFF', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: dark ? 0.25 : 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4 }}>
            <Icon name={i.icon} size={i.big ? 28 : 22} color={dark ? '#FFFFFF' : C.ink} />
          </Press>
        );
      })}
    </View>
  );
}

/** Soft yellow-to-pink strip that holds the big number of a card. */
export function WarmStrip({ children }: { children: ReactNode }) {
  return (
    <View style={{ borderRadius: 24, overflow: 'hidden', padding: 16, gap: 4 }}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="strip" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFC24D" />
            <Stop offset="0.6" stopColor="#FFB8A0" />
            <Stop offset="1" stopColor="#F7C6E4" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#strip)" />
      </Svg>
      {children}
    </View>
  );
}
