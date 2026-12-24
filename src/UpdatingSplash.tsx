import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { T } from './ui';
import { isUpdating, watchUpdating } from './update';
import { W } from './wallet';

const AnimatedPath: any = Animated.createAnimatedComponent(Path);
const ORANGE = '#F39230', PALE = '#EAE8F3', LOOP = 3600, BAR_W = 180;

/** Three arcs: all light up together, then fade out one by one from the outside in. Repeats every 1.8 s inside the 3.6 s loop. */
const arcColor = (t: Animated.Value, delay: number) => {
  const one = [0, 0.2 + delay, 0.5 + delay, 1.7];
  const at = [...one, ...one.map((s) => s + 1.8), 3.6].map((s) => s / 3.6);
  const col = [ORANGE, ORANGE, PALE, PALE, ORANGE, ORANGE, PALE, PALE, ORANGE];
  return t.interpolate({ inputRange: at, outputRange: col });
};

/** Covers the whole screen while a new version is being installed; the app restarts underneath it. */
export default function UpdatingSplash() {
  const on = useSyncExternalStore(watchUpdating, isUpdating);
  const t = useRef(new Animated.Value(0)).current;
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!on) return;
    t.setValue(0);
    const loop = Animated.loop(Animated.timing(t, { toValue: 1, duration: LOOP, easing: Easing.linear, useNativeDriver: false }));
    loop.start();
    const id = setInterval(() => setStep((n) => n + 1), 450);
    return () => { loop.stop(); clearInterval(id); };
  }, [on]);
  if (!on) return null;
  const fill = t.interpolate({ inputRange: [0, 0.8 / 3.6, 3.2 / 3.6, 1], outputRange: [0, 0, BAR_W, BAR_W] });
  return (
    <View accessibilityViewIsModal accessibilityLabel="Updating" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 100, elevation: 100, backgroundColor: W.lilac, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={150} height={151} viewBox="115 215 202 204">
        <AnimatedPath d="M126 407 A180 180 0 0 1 306 227" stroke={arcColor(t, 0)} strokeWidth={22} strokeLinecap="round" fill="none" />
        <AnimatedPath d="M158 407 A148 148 0 0 1 306 259" stroke={arcColor(t, 0.2)} strokeWidth={22} strokeLinecap="round" fill="none" />
        <AnimatedPath d="M190 407 A116 116 0 0 1 306 291" stroke={arcColor(t, 0.4)} strokeWidth={22} strokeLinecap="round" fill="none" />
      </Svg>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: 28 }}>
        <T size={26} bold color={W.dark}>Updating</T>
        <View style={{ flexDirection: 'row', gap: 3, marginLeft: 3, marginBottom: 7 }}>{[0, 1, 2].map((k) => <View key={k} style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: W.soft, opacity: step % 3 === k ? 1 : 0.3 }} />)}</View>
      </View>
      <T size={15} color={W.soft} style={{ marginTop: 2 }}>Please wait a moment</T>
      <View style={{ marginTop: 22, width: BAR_W, height: 8, borderRadius: 4, backgroundColor: PALE, overflow: 'hidden' }}>
        <Animated.View style={{ width: fill, height: 8, borderRadius: 4, backgroundColor: ORANGE }} />
      </View>
    </View>
  );
}
