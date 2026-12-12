import { ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Pressable, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { C, T } from './ui';

const KNOB = 54;

/** Drag the knob to the right end to confirm. Letting go earlier slides it back. */
export function SlideButton({ label, color, onDone, disabled }: { label: string; color: string; onDone: () => void; disabled?: boolean }) {
  const [width, setWidth] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  // the gesture handler is made once, so it reads the latest values from here
  const now = useRef({ end: 0, onDone, disabled });
  now.current = { end: Math.max(0, width - KNOB - 10), onDone, disabled };
  const back = () => Animated.spring(x, { toValue: 0, useNativeDriver: true }).start();
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => !now.current.disabled,
    onMoveShouldSetPanResponder: () => !now.current.disabled,
    onPanResponderTerminationRequest: () => false, // the page must not scroll while sliding
    onPanResponderMove: (_, g) => x.setValue(Math.min(Math.max(g.dx, 0), now.current.end)),
    onPanResponderRelease: (_, g) => {
      const { end, onDone, disabled } = now.current;
      if (disabled || !end || g.dx < end * 0.85) return back();
      Animated.timing(x, { toValue: end, duration: 80, useNativeDriver: true }).start(() => { onDone(); back(); });
    },
    onPanResponderTerminate: back,
  })).current;

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }}
      accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={() => { if (!disabled) onDone(); }}
      style={{ height: 64, borderRadius: 32, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, justifyContent: 'center', opacity: disabled ? 0.45 : 1 }}>
      <View style={{ alignItems: 'center', paddingLeft: 44 }}><T size={16} bold>{label}</T></View>
      <Animated.View {...pan.panHandlers} style={{ position: 'absolute', left: 4, width: KNOB, height: KNOB, borderRadius: KNOB / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center', transform: [{ translateX: x }] }}>
        <T size={24} bold color={color === C.ink ? '#FFFFFF' : C.ink}>»</T>
      </Animated.View>
    </View>
  );
}

/** Choices in one rounded line; the white marker slides to the chosen one. */
export function Tabs<K extends string>({ options, value, onChange }: { options: readonly (readonly [K, string])[]; value: K; onChange: (k: K) => void }) {
  const [width, setWidth] = useState(0);
  const each = width ? (width - 10) / options.length : 0;
  const index = options.findIndex(([k]) => k === value);
  const x = useRef(new Animated.Value(0)).current;
  const placed = useRef(false);
  useEffect(() => {
    if (!each) return;
    if (!placed.current) { placed.current = true; x.setValue(index * each); return; } // first time: no movement
    Animated.timing(x, { toValue: index * each, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [index, each]);

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', padding: 4, borderRadius: 30, backgroundColor: '#EEEEEF', borderWidth: 1, borderColor: '#FFFFFF', elevation: 2 }}>
      {each > 0 && <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 4, top: 4, transform: [{ translateX: x }] }}><Drop w={each} glow={GLOWS[index % GLOWS.length]} /></Animated.View>}
      {options.map(([k, label]) => (
        <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: k === value }} onPress={() => onChange(k)} style={{ flex: 1, height: 50, alignItems: 'center', justifyContent: 'center', elevation: 3 }}>
          <T size={15} color={C.ink} lines={1}>{label}</T>
        </Pressable>
      ))}
    </View>
  );
}

const GLOWS = ['#C9A6E8', '#F0A6C4', '#9FDC9A', '#F5C48A'];

/** The selected pill: a smooth grey drop with a soft rim, a bright top reflection and a coloured glow. */
function Drop({ w, glow }: { w: number; glow: string }) {
  const h = 50;
  return (
    <Svg width={w} height={h}>
      <Defs>
        <RadialGradient id="body" cx="50%" cy="0%" rx="70%" ry="140%"><Stop offset="0" stopColor="#E9E9EB" /><Stop offset="0.55" stopColor="#DCDCDF" /><Stop offset="1" stopColor="#D3D3D7" /></RadialGradient>
        <LinearGradient id="rim" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#000" stopOpacity="0.06" /><Stop offset="1" stopColor="#000" stopOpacity="0.2" /></LinearGradient>
        <LinearGradient id="shine" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FFF" stopOpacity="0.8" /><Stop offset="1" stopColor="#FFF" stopOpacity="0" /></LinearGradient>
        <LinearGradient id="glow" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor={glow} stopOpacity="0" /><Stop offset="0.5" stopColor={glow} stopOpacity="0.7" /><Stop offset="1" stopColor={glow} stopOpacity="0" /></LinearGradient>
      </Defs>
      <Rect x={0.5} y={0.5} width={w - 1} height={h - 1} rx={25} fill="url(#body)" stroke="url(#rim)" strokeWidth={2} />
      <Rect x={w * 0.14} y={4} width={w * 0.72} height={14} rx={7} fill="url(#shine)" />
      <Rect x={w * 0.16} y={1} width={w * 0.68} height={3} rx={1.5} fill="url(#glow)" />
    </Svg>
  );
}

/** The new screen slides in a short way and fades in. */
export function Slide({ dir, children }: { dir: number; children: ReactNode }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(t, { toValue: 1, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, []);
  return <Animated.View style={{ flex: 1, opacity: t, transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [dir * 48, 0] }) }] }}>{children}</Animated.View>;
}
