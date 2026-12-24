import { ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleProp, ViewStyle } from 'react-native';

let firstSeen = 0;
/** True only in the first moments after the app opens, so the Home entrance plays once and never when you come back to a page later. */
export function fresh() {
  if (!firstSeen) firstSeen = Date.now();
  return Date.now() - firstSeen < 3000;
}

const OUT = Easing.bezier(0.2, 1.1, 0.3, 1); // a little overshoot at the end

/** 0 -> 1 once, after `delay` seconds. `on` stays the same for the life of the component. */
export function useEntrance(delay: number, dur = 0.75, enabled = true, native = true) {
  const [on] = useState(() => enabled && fresh());
  const t = useRef(new Animated.Value(on ? 0 : 1)).current;
  useEffect(() => {
    if (on) Animated.timing(t, { toValue: 1, duration: dur * 1000, delay: delay * 1000, easing: OUT, useNativeDriver: native }).start();
  }, []);
  return { on, t };
}

export const quickFade = (t: Animated.Value) => t.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' });

/** Glides up (or pops) into place when the app opens; does nothing at other times. */
export function Enter({ kind = 'glide', delay, children, style }: { kind?: 'glide' | 'pop'; delay: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { on, t } = useEntrance(delay, kind === 'pop' ? 0.6 : 0.75);
  if (!on) return <>{children}</>;
  const transform = kind === 'pop'
    ? [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }]
    : [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }, { scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }];
  return <Animated.View style={[{ opacity: quickFade(t), transform }, style]}>{children}</Animated.View>;
}

/** A number that counts up from 0 when the app opens; afterwards it just follows the real value. */
export function useCount(target: number, delay = 0.3) {
  const [on] = useState(fresh);
  const a = useRef(new Animated.Value(0)).current;
  const [v, setV] = useState(on ? 0 : target);
  const done = useRef(false);
  useEffect(() => {
    if (!on) return;
    const id = a.addListener(({ value }) => setV(value));
    return () => a.removeListener(id);
  }, []);
  useEffect(() => {
    if (!on || done.current) { setV(target); return; }
    Animated.timing(a, { toValue: target, duration: 1200, delay: delay * 1000, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(({ finished }) => { if (finished) done.current = true; });
  }, [target]);
  return v;
}
