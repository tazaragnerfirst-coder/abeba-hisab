import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Pressable, View } from 'react-native';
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
  const each = width ? (width - 8) / options.length : 0;
  const index = options.findIndex(([k]) => k === value);
  const x = useRef(new Animated.Value(0)).current;
  const placed = useRef(false);
  useEffect(() => {
    if (!each) return;
    if (!placed.current) { placed.current = true; x.setValue(index * each); return; } // first time: no movement
    Animated.timing(x, { toValue: index * each, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [index, each]);

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', padding: 4, borderRadius: 28, backgroundColor: '#E4E4E9' }}>
      {each > 0 && <Animated.View style={{ position: 'absolute', left: 4, top: 4, width: each, height: 46, borderRadius: 23, backgroundColor: C.card, elevation: 2, transform: [{ translateX: x }] }} />}
      {options.map(([k, label]) => (
        <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: k === value }} onPress={() => onChange(k)} style={{ flex: 1, height: 46, alignItems: 'center', justifyContent: 'center', elevation: 3 }}>
          <T size={14} bold={k === value} color={k === value ? C.ink : C.muted} lines={1}>{label}</T>
        </Pressable>
      ))}
    </View>
  );
}
