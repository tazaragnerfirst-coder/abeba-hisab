import { ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, PanResponder, Pressable, ScrollView, StyleProp, View, ViewStyle, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getMeta } from './db';
import { Enter, quickFade, useCount, useEntrance } from './enter';
import { usePull } from './Pull';
import { C, T } from './ui';

/** Colours of the wallet-style home pages (worker Today, owner Home). */
export const W = { dark: '#0E0E11', lilac: '#D3D0E5', chip: '#E9E6F3', soft: '#57537A', band: '#4A4A52', sheet: '#E3E3E6', tile: '#F6F6F7', row: '#F6F6F7', shade: '#CFCFD3', mute: '#6A6A72' };

type Def = { d: string[]; c?: [number, number, number][]; r?: [number, number, number, number, number][] };
const ICONS: Record<string, Def> = {
  burger: { d: ['M4 7h16M4 12h16M4 17h16'] },
  eye: { d: ['M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z'], c: [[12, 12, 3]] },
  eyeOff: { d: ['M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6C3.7 8.4 2 12 2 12s3.5 7 10 7a9.700 9.700 0 0 0 4.400-1M9.900 9.900a3 3 0 0 0 4.200 4.200'] },
  right: { d: ['M9 6l6 6-6 6'] },
  left: { d: ['M15 6l-6 6 6 6'] },
  down: { d: ['M6 9l6 6 6-6'] },
  plus: { d: ['M12 5v14M5 12h14'] },
  clock: { d: ['M12 7v5l3.200 2'], c: [[12, 12, 9.5]] },
  shower: { d: ['M12 3c3.500 4.500 6 7.600 6 11a6 6 0 0 1-12 0c0-3.400 2.500-6.500 6-11z'] },
  up: { d: ['M12 16.500V8M8.500 11.500L12 8l3.500 3.500'], c: [[12, 12, 9.5]] },
  bars: { d: ['M5 20V11M12 20V5M19 20v-7'] },
  store: { d: ['M4 10l1.500-5h13L20 10M4 10v9h16v-9M4 10c0 2 3 2 4 0 1 2 3 2 4 0 1 2 3 2 4 0 1 2 4 2 4 0'] },
  note: { d: ['M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h5'] },
  calc: { d: ['M8.500 7.500h7M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01'], r: [[5, 3, 14, 18, 2.5]] },
  sliders: { d: ['M4 7h10M18 7h2M4 17h2M10 17h10'], c: [[16, 7, 2], [8, 17, 2]] },
  count: { d: ['M9 9.500l1.500 1.500L14 8M9 15h6'], r: [[5, 4, 14, 17, 2.5]] },
  warn: { d: ['M12 3l9.500 16.500h-19zM12 10v4.500M12 17.500h.01'] },
  send: { d: ['M4 12l16-8-6 16-3-6z'] },
  sms: { d: ['M4 5h16v11H9l-5 4z'] },
  coin: { d: ['M12 8v8M8 12h8'], c: [[12, 12, 8]] },
  gear: { d: ['M12.220 2h-.440a2 2 0 0 0-2 2v.180a2 2 0 0 1-1 1.730l-.430.250a2 2 0 0 1-2 0l-.150-.080a2 2 0 0 0-2.730.730l-.220.380a2 2 0 0 0 .730 2.730l.150.100a2 2 0 0 1 1 1.720v.510a2 2 0 0 1-1 1.740l-.150.090a2 2 0 0 0-.730 2.730l.220.380a2 2 0 0 0 2.730.730l.150-.080a2 2 0 0 1 2 0l.430.250a2 2 0 0 1 1 1.730V20a2 2 0 0 0 2 2h.440a2 2 0 0 0 2-2v-.180a2 2 0 0 1 1-1.730l.430-.250a2 2 0 0 1 2 0l.150.080a2 2 0 0 0 2.730-.730l.220-.390a2 2 0 0 0-.730-2.730l-.150-.080a2 2 0 0 1-1-1.740v-.500a2 2 0 0 1 1-1.740l.150-.090a2 2 0 0 0 .730-2.730l-.220-.380a2 2 0 0 0-2.730-.730l-.150.080a2 2 0 0 1-2 0l-.430-.250a2 2 0 0 1-1-1.730V4a2 2 0 0 0-2-2z'], c: [[12, 12, 3]] },
  edit: { d: ['M4 20h4L19 9a2.800 2.800 0 0 0-4-4L4 16zM13.500 6.500l4 4'] },
  stock: { d: ['M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9'] },
  check: { d: ['M5 12.500l4.500 4.500L19 7.500'] },
  clip: { d: ['M15 7l-6.5 6.5a1.5 1.5 0 0 0 3 3l6.5-6.5a3 3 0 0 0-6-6l-6.5 6.5a4.5 4.5 0 0 0 9 9l6.5-6.5'] },
  trendUp: { d: ['M3 17l6-6 4 4 8-8M15 7h6v6'] },
  trendDown: { d: ['M3 7l6 6 4-4 8 8M15 17h6v-6'] },
  arrowUp: { d: ['M12 19V5M5 12l7-7 7 7'] },
  arrowDown: { d: ['M12 5v14M5 12l7 7 7-7'] },
  wifiOff: { d: ['M2 8.800a15 15 0 0 1 20 0M5.500 12.500a10 10 0 0 1 13 0M9 16.200a5 5 0 0 1 6 0M3 3l18 18'] },
  download: { d: ['M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14'] },
};
export function Ico({ name, size = 22, color = W.dark, sw = 1.8 }: { name: keyof typeof ICONS | string; size?: number; color?: string; sw?: number }) {
  const i = ICONS[name];
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
      {i.d.map((d, k) => <Path key={k} d={d} />)}
      {i.c?.map(([cx, cy, r], k) => <Circle key={k} cx={cx} cy={cy} r={r} />)}
      {i.r?.map(([x, y, w, h, rx], k) => <Rect key={k} x={x} y={y} width={w} height={h} rx={rx} />)}
    </Svg>
  );
}

export type PillMode = 'loading' | 'upload' | 'update' | 'check' | 'synced' | 'offline' | 'send' | 'receive' | 'updating';
const BAR: Partial<Record<PillMode, { word: string; icon: string; on: string; flash: string; loop: 'up' | 'down' | 'bob' }>> = {
  send: { word: 'Sending', icon: 'arrowUp', on: '#F59E3F', flash: '#F59E3F', loop: 'up' },
  upload: { word: 'Uploading', icon: 'arrowUp', on: '#F59E3F', flash: '#F59E3F', loop: 'up' },
  receive: { word: 'Receiving', icon: 'arrowDown', on: '#3B7BF0', flash: '#8DB6F7', loop: 'down' },
  updating: { word: 'Updating', icon: 'download', on: '#7B61E6', flash: '#B9A9F5', loop: 'bob' },
};
const PILL_BG: Partial<Record<PillMode, string>> = { loading: '#3B7BF0', update: '#7B61E6', check: '#2E9E6B', synced: '#1E2B24', offline: '#55555E' };
const FILL: ViewStyle = { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 };
const CENTER: ViewStyle = { ...FILL, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 };
const APath: any = Animated.createAnimatedComponent(Path);

function useLoop(ms: number, native = true) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const l = Animated.loop(Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: native }));
    l.start();
    return () => l.stop();
  }, []);
  return v;
}

/** The little arrow of the word face: rises, falls or bobs. */
function LoopIcon({ name, color, kind, size = 14 }: { name: string; color: string; kind: 'up' | 'down' | 'bob'; size?: number }) {
  const v = useLoop(kind === 'bob' ? 1000 : 900);
  const y = kind === 'up' ? v.interpolate({ inputRange: [0, 1], outputRange: [7, -6] }) : kind === 'down' ? v.interpolate({ inputRange: [0, 1], outputRange: [-7, 6] }) : v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [-1, 2, -1] });
  const o = kind === 'bob' ? 1 : v.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 0] });
  return <Animated.View style={{ opacity: o, transform: [{ translateY: y }] }}><Ico name={name} size={size} color={color} sw={2.8} /></Animated.View>;
}

/** Three dots that hop one after another. */
function Dots() {
  const v = useLoop(1200);
  return (
    <View style={{ flexDirection: 'row', gap: 3 }}>
      {[0, 1, 2].map((k) => {
        const a = 0.02 + k * 0.17;
        return <Animated.View key={k} style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: '#FFFFFF', opacity: v.interpolate({ inputRange: [0, a, a + 0.15, a + 0.3, 1], outputRange: [0.3, 0.3, 1, 0.3, 0.3] }), transform: [{ translateY: v.interpolate({ inputRange: [0, a, a + 0.15, a + 0.3, 1], outputRange: [0, 0, -2, 0, 0] }) }] }} />;
      })}
    </View>
  );
}

/** A tick that draws itself. */
function Tick({ color, size = 15 }: { color: string; size?: number }) {
  const d = useRef(new Animated.Value(20)).current;
  useEffect(() => { Animated.timing(d, { toValue: 0, duration: 450, delay: 100, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, []);
  return <Svg width={size} height={size} viewBox="0 0 24 24"><APath d="M5 12.5l4.5 4.5L19 7.5" stroke={color} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none" strokeDasharray={20} strokeDashoffset={d} /></Svg>;
}

/** Offline face: shakes once, then slowly breathes. */
function Shaky({ children }: { children: ReactNode }) {
  const x = useRef(new Animated.Value(0)).current;
  const b = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    let loop: Animated.CompositeAnimation | undefined;
    const step = (to: number, ms = 70) => Animated.timing(x, { toValue: to, duration: ms, useNativeDriver: true });
    Animated.sequence([step(-4), step(4), step(-3), step(2), step(0)]).start(({ finished }) => {
      if (!finished) return;
      loop = Animated.loop(Animated.sequence([Animated.timing(b, { toValue: 0.6, duration: 1200, useNativeDriver: true }), Animated.timing(b, { toValue: 1, duration: 1200, useNativeDriver: true })]));
      loop.start();
    });
    return () => { x.stopAnimation(); loop?.stop(); };
  }, []);
  return <Animated.View style={{ ...CENTER, opacity: b, transform: [{ translateX: x }] }}>{children}</Animated.View>;
}

/**
 * The five-part bar. With a real `pct` the parts fill smoothly, and the next part blinks while the next number is awaited.
 * Without one (uploading) the five parts fill again and again for as long as the work goes on.
 */
function Bar({ pct, on }: { pct?: number; on: string }) {
  const sweep = pct === undefined;
  const s = useLoop(2200, false);
  const blink = useRef(new Animated.Value(0)).current;
  const fills = useRef([0, 1, 2, 3, 4].map(() => new Animated.Value(0))).current;
  useEffect(() => {
    const l = Animated.loop(Animated.sequence([Animated.timing(blink, { toValue: 1, duration: 400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }), Animated.timing(blink, { toValue: 0, duration: 400, easing: Easing.inOut(Easing.quad), useNativeDriver: true })]));
    l.start();
    return () => l.stop();
  }, []);
  useEffect(() => {
    if (sweep) return;
    fills.forEach((f, k) => Animated.timing(f, { toValue: k < Math.floor(pct! * 5 + 0.0001) ? 1 : 0, duration: 400, useNativeDriver: false }).start());
  }, [pct, sweep]);
  const waiting = sweep ? -1 : pct! < 1 ? Math.floor(pct! * 5 + 0.0001) : -1;
  return (
    <Animated.View style={{ ...FILL, flexDirection: 'row', backgroundColor: '#E9E9EF', opacity: sweep ? s.interpolate({ inputRange: [0, 0.88, 1], outputRange: [1, 1, 0] }) : 1 }}>
      {[0, 1, 2, 3, 4].map((k) => (
        <View key={k} style={{ flex: 1, borderLeftWidth: k ? 1 : 0, borderLeftColor: '#B9B9C2', overflow: 'hidden' }}>
          <Animated.View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: on, width: sweep ? s.interpolate({ inputRange: [k * 0.16, (k + 1) * 0.16], outputRange: ['0%', '100%'], extrapolate: 'clamp' }) : fills[k].interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
          {waiting === k && <Animated.View style={{ ...FILL, backgroundColor: on, opacity: blink.interpolate({ inputRange: [0, 1], outputRange: [0.12, 1] }) }} />}
        </View>
      ))}
    </Animated.View>
  );
}

/** A ring that grows and fades around the pill: over and over (inviting a tap) or once per `burst`. */
function Ring({ color, loop, burst }: { color: string; loop: boolean; burst: number }) {
  const r = useRef(new Animated.Value(1)).current;
  const seen = useRef(burst);
  useEffect(() => {
    if (loop) {
      r.setValue(0);
      const l = Animated.loop(Animated.timing(r, { toValue: 1, duration: 1800, easing: Easing.out(Easing.cubic), useNativeDriver: true }));
      l.start();
      return () => l.stop();
    }
    if (burst !== seen.current) {
      seen.current = burst;
      r.setValue(0);
      Animated.timing(r, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    } else r.setValue(1); // nothing to show: the ring is invisible at 1
  }, [loop, burst]);
  return <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: 96, height: 28, borderRadius: 14, borderWidth: 2, borderColor: color, opacity: r.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }), transform: [{ scaleX: r.interpolate({ inputRange: [0, 1], outputRange: [1, 1.3] }) }, { scaleY: r.interpolate({ inputRange: [0, 1], outputRange: [1, 1.5] }) }] }} />;
}

/** Changing from one face to another: the old one lifts away while the new one pops in. */
function Swap({ k, children }: { k: string; children: ReactNode }) {
  const t = useRef(new Animated.Value(1)).current;
  const last = useRef<{ k: string; node: ReactNode }>({ k, node: children });
  const [prev, setPrev] = useState<ReactNode>(null);
  useEffect(() => {
    if (last.current.k !== k) {
      setPrev(last.current.node);
      t.setValue(0);
      Animated.timing(t, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(({ finished }) => { if (finished) setPrev(null); });
    }
    last.current = { k, node: children };
  });
  return (
    <View style={FILL}>
      {prev !== null && <Animated.View pointerEvents="none" style={{ ...FILL, opacity: t.interpolate({ inputRange: [0, 0.5], outputRange: [1, 0], extrapolate: 'clamp' }), transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -9] }) }] }}>{prev}</Animated.View>}
      <Animated.View style={{ ...FILL, opacity: t.interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>{children}</Animated.View>
    </View>
  );
}

/** The pill in the notch: what the app is doing right now. Every change glides: the colour fades, the pill swells a little and the old face gives way to the new one. For sending, receiving, updating and uploading the word shows for a second, then a bar of 5 parts shows how far it is (`pct`, 0 to 1; no `pct` = the parts fill again and again). */
export function StatusPill({ mode, pct, onPress }: { mode: PillMode; pct?: number; onPress?: () => void }) {
  const [flash, setFlash] = useState(false);
  const [burst, setBurst] = useState(0);
  const bar = BAR[mode];
  useEffect(() => {
    if (!bar) return;
    setFlash(true);
    const id = setTimeout(() => setFlash(false), 1000);
    return () => clearTimeout(id);
  }, [mode]);
  // the colour fades from the old one to the new one
  const target = bar ? (flash ? bar.flash : '#E9E9EF') : PILL_BG[mode] ?? '#1E2B24';
  const [bg, setBg] = useState({ from: target, to: target });
  const cv = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (target === bg.to) return;
    setBg({ from: bg.to, to: target });
    cv.setValue(0);
    Animated.timing(cv, { toValue: 1, duration: 350, useNativeDriver: false }).start();
  }, [target]);
  // the pill swells a little at every change, and rings once when something finishes
  const sc = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    Animated.sequence([Animated.timing(sc, { toValue: 1.1, duration: 140, useNativeDriver: true }), Animated.timing(sc, { toValue: 1, duration: 220, useNativeDriver: true })]).start();
    if (mode === 'synced') setBurst((n) => n + 1);
  }, [mode]);
  useEffect(() => { if (bar && pct !== undefined && pct >= 1) setBurst((n) => n + 1); }, [pct]);
  const label: Record<PillMode, string> = { loading: 'Loading', upload: 'Uploading', update: 'Update available. Tap to install', check: 'Data waiting. Tap to save online', synced: 'All saved online. Tap to check again', offline: 'No internet', send: 'Sending', receive: 'Receiving', updating: 'Updating' };
  let body: ReactNode;
  let key: string = mode;
  if (bar && flash) {
    key = `${mode}-word`;
    body = <View style={CENTER}><LoopIcon name={bar.icon} color="#1C1C20" kind={bar.loop} /><T size={13} bold color="#1C1C20">{bar.word}</T></View>;
  } else if (bar) {
    key = `${mode}-bar`;
    body = <Bar pct={pct} on={bar.on} />;
  } else if (mode === 'offline') {
    body = <Shaky><Ico name="wifiOff" size={14} color="#FFFFFF" sw={2.4} /><T size={13} bold color="#FFFFFF">Offline</T></Shaky>;
  } else if (mode === 'loading') {
    body = <View style={{ ...CENTER, gap: 6 }}><T size={13} bold color="#FFFFFF">Loading</T><Dots /></View>;
  } else if (mode === 'update') {
    body = <View style={CENTER}><LoopIcon name="download" color="#FFFFFF" kind="bob" size={15} /><T size={13} bold color="#FFFFFF">Update</T></View>;
  } else if (mode === 'check') {
    body = <View style={CENTER}><Tick color="#FFFFFF" /><T size={13} bold color="#FFFFFF">Check</T></View>;
  } else {
    body = <View style={CENTER}><Tick color="#7FD3A6" size={14} /><T size={12} bold color="#7FD3A6">Synced</T></View>;
  }
  const ringColor = bar ? bar.on : mode === 'update' ? '#7B61E6' : mode === 'check' ? '#2E9E6B' : '#7FD3A6';
  const busy = mode === 'loading' || mode === 'upload' || mode === 'send' || mode === 'receive' || mode === 'updating' || mode === 'offline';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label[mode]} disabled={!onPress || busy} onPress={onPress}>
      <View style={{ width: 96, height: 28 }}>
        <Ring color={ringColor} loop={mode === 'update' || mode === 'check'} burst={burst} />
        {/* the swelling (native driver) and the colour (JS driver) must live on two different views, or React Native throws */}
        <Animated.View style={{ width: 96, height: 28, transform: [{ scale: sc }] }}>
          {/* the notch: the pill's own black border (5), so it swells together with the pill */}
          <View pointerEvents="none" style={{ position: 'absolute', left: -5, top: -5, width: 106, height: 38, borderRadius: 19, backgroundColor: W.dark }} />
          <Animated.View style={{ width: 96, height: 28, borderRadius: 14, overflow: 'hidden', backgroundColor: cv.interpolate({ inputRange: [0, 1], outputRange: [bg.from, bg.to] }) }}>
            <Swap k={key}>{body}</Swap>
          </Animated.View>
        </Animated.View>
      </View>
    </Pressable>
  );
}

/** Lilac top: greeting, burger, shop code, chips, the big number, and the status pill hanging from its edge. */
export type Part = { label: string; amount: number; color: string };
const ARC_R = [107, 92, 77];

/** Three arcs: each one is a payment way's share of the day's total. */
function Arcs({ parts, total }: { parts: Part[]; total: number }) {
  const cx = 114, cy = 114;
  return (
    <Svg width={120} height={120}>
      {parts.slice(0, 3).map((pt, i) => {
        const r = ARC_R[i], len = (Math.PI * r) / 2, d = `M${cx - r} ${cy} A${r} ${r} 0 0 1 ${cx} ${cy - r}`;
        const share = total > 0 ? Math.min(1, pt.amount / total) : 0;
        return (
          <G key={pt.label}>
            <Path d={d} fill="none" stroke={W.chip} strokeWidth={11} strokeLinecap="round" />
            {share > 0 && <Path d={d} fill="none" stroke={pt.color} strokeWidth={11} strokeLinecap="round" strokeDasharray={[len * share, len * 2]} />}
          </G>
        );
      })}
    </Svg>
  );
}

export function WalletTop({ hello, line, amount, chips, menu, pill, parts, hideMenu }: { hello: string; line: string; amount: number; chips: ReactNode; menu: () => void; pill: ReactNode; parts?: Part[]; hideMenu?: boolean }) {
  const top = useSafeAreaInsets().top;
  const { width } = useWindowDimensions();
  const group = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const finalText = group(parts ? Math.floor(amount) : Math.round(amount));
  const counted = useCount(amount);
  const text = group(parts ? Math.floor(counted) : Math.round(counted));
  const size = finalText.length > 9 ? 40 : finalText.length > 7 ? 48 : 60;
  const cents = Math.round((counted - Math.floor(counted)) * 100);
  const asize = finalText.length > 7 ? 38 : 50;
  const head = useEntrance(0, 0.6);
  return (
    <Animated.View style={{ opacity: quickFade(head.t) }}>
      <View style={{ backgroundColor: W.lilac, borderBottomLeftRadius: 34, borderBottomRightRadius: 34, paddingTop: top + 20, paddingBottom: 38, paddingHorizontal: 24 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ width: Math.min(230, width - 120) }}>
            <T size={16} color={W.soft} bold><T size={16} bold color={W.dark}>{hello}</T> {line}</T>
          </View>
          {hideMenu ? <View style={{ width: 54, height: 54 }} /> : <Pressable accessibilityRole="button" accessibilityLabel="Menu" onPress={menu} style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: W.chip, alignItems: 'center', justifyContent: 'center' }}>
            <Ico name="burger" size={24} sw={2} />
          </Pressable>}
        </View>
        {parts ? (
          <>
            <View style={{ height: 120, marginTop: 2 }}>
              <Arcs parts={parts} total={amount} />
              <View style={{ position: 'absolute', left: 130, top: 8, flexDirection: 'row', gap: 6 }}>{chips}</View>
              <View style={{ position: 'absolute', left: 0, right: 0, bottom: -Math.round(asize * 0.2), flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center' }}>
                <T size={asize} bold style={{ letterSpacing: -2.5, includeFontPadding: false }} lines={1}>{text}</T>
                {cents > 0 && <T size={22} bold color={W.soft} style={{ marginLeft: 3 }}>{`.${String(cents).padStart(2, '0')}`}</T>}
              </View>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 14, rowGap: 2, marginTop: 14 }}>
              {parts.map((pt) => (
                <View key={pt.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: pt.color }} />
                  <T size={13} bold>{pt.label}</T>
                  <T size={13} bold color={W.soft}>{String(Math.round(pt.amount)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}</T>
                </View>
              ))}
            </View>
          </>
        ) : (
          <>
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 4 }}>{chips}</View>
            <T size={size} bold style={{ textAlign: 'center', marginTop: 6, letterSpacing: -3, includeFontPadding: false }} lines={1}>{text}</T>
          </>
        )}
      </View>
      <View style={{ alignItems: 'center', height: 28, marginTop: -14, zIndex: 5, elevation: 5 }}>{pill}</View>
    </Animated.View>
  );
}

/** Pill used for chips under the amount. */
export const Chip = ({ children, onPress }: { children: ReactNode; onPress?: () => void }) => (
  <Pressable accessibilityRole={onPress ? 'button' : undefined} disabled={!onPress} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: W.chip, borderRadius: 9, paddingVertical: 3, paddingLeft: 4, paddingRight: 9 }}>{children}</Pressable>
);

/** The black band under the header: three big buttons, the middle one a lilac square. */
export function Band({ left, mid, right }: { left: { label: string; icon: string; badge?: number; onPress: () => void }; mid: { label: string; icon: string; badge?: number; onPress: () => void }; right: { label: string; icon: string; onPress: () => void } }) {
  const big = (b: { label: string; icon: string; badge?: number; onPress: () => void }) => (
    <Pressable key={b.label} accessibilityRole="button" onPress={b.onPress} style={({ pressed }) => [{ flex: 1, height: 54, borderRadius: 18, backgroundColor: W.band, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }, pressed && { opacity: 0.7 }]}>
      <T size={16} bold color="#FFFFFF">{b.label}</T>
      <Ico name={b.icon} color="#FFFFFF" size={22} />
      {!!b.badge && <View style={{ position: 'absolute', right: -4, top: -6, minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, backgroundColor: '#E5484D', borderWidth: 2, borderColor: W.dark, alignItems: 'center', justifyContent: 'center' }}><T size={12} bold color="#FFFFFF">{b.badge}</T></View>}
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24 }}>
      {big(left)}
      <Pressable accessibilityRole="button" accessibilityLabel={mid.label} onPress={mid.onPress} style={({ pressed }) => [{ width: 54, height: 54, borderRadius: 18, backgroundColor: W.lilac, alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.7 }]}>
        <Ico name={mid.icon} size={26} sw={2.6} />
        {!!mid.badge && <View style={{ position: 'absolute', right: -4, top: -6, minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, backgroundColor: '#E5484D', borderWidth: 2, borderColor: W.dark, alignItems: 'center', justifyContent: 'center' }}><T size={12} bold color="#FFFFFF">{mid.badge}</T></View>}
      </Pressable>
      {big(right)}
    </View>
  );
}

/** Grey sheet that carries the rest of the page. */
export function Sheet2({ children, style, enter }: { children: ReactNode; style?: StyleProp<ViewStyle>; enter?: boolean }) {
  const bottom = useSafeAreaInsets().bottom;
  const rise = useEntrance(0.35, 0.9, !!enter);
  return (
    <Animated.View style={[{ opacity: quickFade(rise.t), transform: [{ translateY: rise.t.interpolate({ inputRange: [0, 1], outputRange: [110, 0] }) }] }, { backgroundColor: W.sheet, borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingTop: 36, paddingHorizontal: 16, paddingBottom: bottom + 24, gap: 14, minHeight: 420 }, style]}>
      <View pointerEvents="none" style={{ position: 'absolute', top: -3, left: 0, right: 0, alignItems: 'center' }}>
        <View style={{ width: 104, height: 17, alignItems: 'center' }}>
          <Svg width={104} height={17} style={{ position: 'absolute', left: 0, top: 0 }}><Path d="M0 3 C18 3 22 17 40 17 L64 17 C82 17 86 3 104 3 L104 0 L0 0 Z" fill={W.dark} /></Svg>
          <View style={{ marginTop: 7, width: 40, height: 4, borderRadius: 2, backgroundColor: '#8A8A90' }} />
        </View>
      </View>
      {children}
    </Animated.View>
  );
}

export type Tile = { key: string; label: string; icon: string; bg: string; fg: string; onPress?: () => void; wrap?: (make: (onPress?: () => void) => ReactNode) => ReactNode };
const TILE_H = 73;
/** "Items": a few tiles next to the chart; the arrow slides the block wider and pushes the chart out of the way. */
export function ItemsBlock({ tiles, side }: { tiles: Tile[]; side: (width: number) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const { width } = useWindowDimensions();
  const full = width - 32;
  const narrow = 152;
  const p = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(p, { toValue: open ? 1 : 0, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [open]);
  const rows = Math.ceil((tiles.length + 1) / 4);
  const bigH = rows * TILE_H + (rows - 1) * 6;
  const smallH = 2 * TILE_H + 6;
  const blockW = p.interpolate({ inputRange: [0, 1], outputRange: [narrow, full] });
  const blockH = p.interpolate({ inputRange: [0, 1], outputRange: [smallH, bigH] });
  const fadeSmall = p.interpolate({ inputRange: [0, 0.35], outputRange: [1, 0], extrapolate: 'clamp' });
  const fadeBig = p.interpolate({ inputRange: [0.4, 1], outputRange: [0, 1], extrapolate: 'clamp' });
  const arrow = (colW: number) => (
    <Pressable key="toggle" accessibilityRole="button" accessibilityLabel={open ? 'Show fewer' : 'Show all items menu'} accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={{ width: colW, height: TILE_H, borderRadius: 20, backgroundColor: W.tile, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: W.sheet, alignItems: 'center', justifyContent: 'center' }}><Ico name={open ? 'left' : 'right'} size={22} sw={2.6} /></View>
    </Pressable>
  );
  const tileView = (t: Tile, colW: number) => {
    const make = (onPress?: () => void) => (
      <Pressable key={t.key} accessibilityRole="button" accessibilityLabel={t.label} onPress={onPress} style={({ pressed }) => [{ width: colW, height: TILE_H, borderRadius: 20, backgroundColor: W.tile, alignItems: 'center', justifyContent: 'center', gap: 4 }, pressed && { opacity: 0.6 }]}>
        <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}><Ico name={t.icon} size={22} color={t.fg} /></View>
        <T size={10} bold lines={1}>{t.label}</T>
      </Pressable>
    );
    return t.wrap ? <View key={t.key}>{t.wrap(make)}</View> : make(t.onPress);
  };
  const bigCol = (full - 3 * 6) / 4;
  // Both layouts are always drawn at their final size and only faded and clipped while the block grows, so nothing re-wraps during the slide.
  return (
    <Enter delay={0.9}><View style={{ width: full, overflow: 'hidden' }}>
      <View style={{ flexDirection: 'row', gap: 10, width: full * 3, alignItems: 'flex-start' }}>
        <View style={{ zIndex: 2 }}>
          <T size={13} bold style={{ marginLeft: 2, marginBottom: 9 }}>Items</T>
          <Animated.View style={{ width: blockW, height: blockH, overflow: 'hidden' }}>
            <Animated.View pointerEvents={open ? 'none' : 'auto'} style={{ position: 'absolute', top: 0, left: 0, width: narrow, opacity: fadeSmall, flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {tiles.slice(0, 3).map((t, i) => <Enter key={t.key} kind="pop" delay={1.0 + i * 0.12}>{tileView(t, 73)}</Enter>)}
              <Enter key="toggle" kind="pop" delay={1.36}>{arrow(73)}</Enter>
            </Animated.View>
            <Animated.View pointerEvents={open ? 'auto' : 'none'} style={{ position: 'absolute', top: 0, left: 0, width: full, opacity: fadeBig, flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {tiles.map((t) => tileView(t, bigCol))}
              {arrow(bigCol)}
            </Animated.View>
          </Animated.View>
        </View>
        <View style={{ width: full - narrow - 10 }}>{side(full - narrow - 10)}</View>
      </View>
    </View></Enter>
  );
}

/** Small line chart with a soft green fill. */
export function Spark({ values, width, height = 62 }: { values: number[]; width: number; height?: number }) {
  const reveal = useEntrance(1.3, 1.1, true, false); // animates a width, so it runs on the JS side
  const clip = reveal.t.interpolate({ inputRange: [0, 1], outputRange: [0, width], extrapolate: 'clamp' });
  const v = values.length > 1 ? values : [0, 0];
  const max = Math.max(1, ...v), min = Math.min(0, ...v);
  const pts = v.map((y, i) => [(i / (v.length - 1)) * width, height - 4 - ((y - min) / (max - min || 1)) * (height - 8)] as const);
  const lo = height - 2;
  const line = pts.map(([x, y], i) => {
    if (!i) return `M${x.toFixed(1)} ${y.toFixed(1)}`;
    const [x0, y0] = pts[i - 1], [xa, ya] = pts[i - 2] ?? pts[i - 1], [xb, yb] = pts[i + 1] ?? pts[i];
    const c1y = Math.min(lo, Math.max(2, y0 + (y - ya) / 6)), c2y = Math.min(lo, Math.max(2, y - (yb - y0) / 6));
    return `C${(x0 + (x - xa) / 6).toFixed(1)} ${c1y.toFixed(1)} ${(x - (xb - x0) / 6).toFixed(1)} ${c2y.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(' ');
  const chart = (
    <Svg width={width} height={height}>
      <Defs><LinearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#6FA23A" stopOpacity={0.38} /><Stop offset="1" stopColor="#6FA23A" stopOpacity={0} /></LinearGradient></Defs>
      <Path d={`${line} L${width} ${height} L0 ${height}Z`} fill="url(#sg)" />
      <Path d={line} fill="none" stroke="#5F8F2F" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
  return reveal.on ? <Animated.View style={{ width: clip, overflow: 'hidden' }}>{chart}</Animated.View> : chart;
}

/** White card on the sheet that holds the chart. */
export function ChartCard({ title, sub, big, pct, values, width }: { title: string; sub: string; big: string; pct: number | null; values: number[]; width: number }) {
  return (
    <View style={{ width }}>
      <T size={13} bold style={{ marginLeft: 2, marginBottom: 9 }}>{title}</T>
      <View style={{ height: 2 * TILE_H + 6, backgroundColor: W.tile, borderRadius: 20, padding: 12, overflow: 'hidden' }}>
        <T size={12} color={W.mute} lines={1}>{sub}</T>
        <View style={{ marginTop: 6, marginHorizontal: -12 }}><Spark values={values} width={width} height={56} /></View>
        <View style={{ position: 'absolute', left: 12, right: 10, bottom: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T size={17} bold>{big}</T>
          {pct !== null && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: pct >= 0 ? '#4F7F20' : '#B3261E', borderRadius: 11, paddingVertical: 4, paddingHorizontal: 7 }}><Ico name={pct >= 0 ? 'trendUp' : 'trendDown'} size={11} color="#FFFFFF" sw={2.6} /><T size={10} bold color="#FFFFFF">{pct >= 0 ? '+' : '−'}{Math.abs(pct)}%</T></View>}
        </View>
      </View>
    </View>
  );
}

/** Small drop-down near the top right (burger menu, branch picker). */
export function DropMenu({ visible, close, rows, right = true }: { visible: boolean; close: () => void; rows: { key: string; title: string; sub?: string; icon?: string; on?: boolean; onPress: () => void }[]; right?: boolean }) {
  const top = useSafeAreaInsets().top;
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={close}>
      <Pressable accessibilityLabel="Close menu" style={{ flex: 1, backgroundColor: 'rgba(14,14,17,0.4)' }} onPress={close}>
        <View accessibilityRole="menu" style={{ position: 'absolute', top: top + (right ? 76 : 150), right: right ? 20 : undefined, left: right ? undefined : 40, width: 262, backgroundColor: W.tile, borderRadius: 24, paddingVertical: 6, elevation: 12 }}>
          {rows.map((r, k) => (
            <Pressable key={r.key} accessibilityRole="menuitem" onPress={() => { close(); setTimeout(r.onPress, 150); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, paddingLeft: 12, paddingRight: 14, borderTopWidth: k ? 1 : 0, borderTopColor: W.sheet }}>
              {r.icon && <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: W.lilac, alignItems: 'center', justifyContent: 'center' }}><Ico name={r.icon} size={19} sw={2} /></View>}
              <View style={{ flex: 1 }}>
                <T size={14} bold>{r.title}</T>
                {!!r.sub && <T size={11} color={W.mute}>{r.sub}</T>}
              </View>
              {r.on && <Ico name="check" size={18} sw={2.6} />}
            </Pressable>
          ))}
        </View>
      </Pressable>
    </Modal>
  );
}

/** Row on the sheet: round icon, two lines, value on the right. */
export function ListRow({ icon, title, sub, right, subColor, rightColor, onPress, children }: { icon: ReactNode; title: string; sub?: string; right?: string; subColor?: string; rightColor?: string; onPress?: () => void; children?: ReactNode }) {
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} disabled={!onPress} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: W.row, borderRadius: 22, paddingVertical: 10, paddingLeft: 10, paddingRight: 16, borderBottomWidth: 2, borderBottomColor: W.shade }}>
      <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: '#E3E3E5', alignItems: 'center', justifyContent: 'center' }}>{icon}</View>
      <View style={{ flex: 1 }}>
        <T size={15} bold lines={1}>{title}</T>
        {!!sub && <T size={12} color={subColor ?? W.mute} lines={1}>{sub}</T>}
      </View>
      {!!right && <T size={20} bold color={rightColor ?? W.dark}>{right}</T>}
      {children}
    </Pressable>
  );
}

/** Top of every inner page: lilac, round corners at the bottom, a round back button and the title. Sits flush to the edges of a padded list (`flush` = that padding). */
export function PageHead({ title, sub, onBack, right, flush = 20 }: { title: string; sub?: string; onBack?: () => void; right?: ReactNode; flush?: number }) {
  const top = useSafeAreaInsets().top;
  return (
    <View style={{ backgroundColor: W.lilac, borderBottomLeftRadius: 34, borderBottomRightRadius: 34, paddingTop: top + 14, paddingBottom: 20, paddingHorizontal: 20, marginHorizontal: -flush, marginTop: -flush, marginBottom: 4, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      {onBack && (
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: W.chip, alignItems: 'center', justifyContent: 'center' }}>
          <Ico name="left" size={24} sw={2.2} />
        </Pressable>
      )}
      <View style={{ flex: 1 }}>
        {!!sub && <T size={13} bold color={W.soft} lines={1}>{sub}</T>}
        <T size={30} bold lines={1} style={{ letterSpacing: -1 }}>{title}</T>
      </View>
      {right}
    </View>
  );
}

/** Whole birr, or two decimals when there are cents. */
export const moneyC = (n: number) => {
  const whole = String(Math.floor(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const cents = Math.round((Math.abs(n) - Math.floor(Math.abs(n))) * 100);
  return `${n < 0 ? '-' : ''}${whole}${cents ? `.${String(cents).padStart(2, '0')}` : ''}`;
};


/**
 * Home page in two parts: the wallet on top and the grey sheet below, all one scrolling page.
 * Hold the little handle at the top of the sheet and drag it up: the top part slides away and the sheet becomes the whole page.
 * Drag the handle down to bring the top back. While you scroll, the handle stays pinned under the header once the top part is gone.
 * The menu button floats above both parts, and the "+" (when given) floats once the sheet is full.
 */
export function SplitPage({ top, overlays, menu, plus, amount, title = 'Today', forceFull, children }: { top: ReactNode; overlays?: ReactNode; menu: () => void; plus?: () => void; amount: string; title?: string; forceFull?: boolean; children: ReactNode }) {
  const ins = useSafeAreaInsets();
  const refresh = usePull();
  const [topH, setTopH] = useState(0);
  const [full, setFull] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const p = useRef(new Animated.Value(0)).current; // 0 = top part shown, 1 = sheet is the whole page
  const sy = useRef(new Animated.Value(0)).current; // how far the page is scrolled
  const pv = useRef(0);
  const start = useRef(0);
  const head = ins.top + 62;
  const range = useRef(1);
  range.current = Math.max(topH - head, 1);
  useEffect(() => {
    const id = p.addListener(({ value }) => { pv.current = value; setFull(value > 0.98); });
    return () => p.removeListener(id);
  }, [p]);
  const go = (to: number) => { p.stopAnimation(); Animated.timing(p, { toValue: to, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); };
  useEffect(() => { if (forceFull) go(1); }, [forceFull]);
  // only the handle splits the page (both ways); the page itself just scrolls
  const handlePan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dy) >= 8 && Math.abs(g.dy) >= Math.abs(g.dx) * 1.5,
    onPanResponderGrant: () => { start.current = pv.current; p.stopAnimation(); },
    onPanResponderMove: (_, g) => p.setValue(Math.min(1, Math.max(0, start.current - g.dy / range.current))),
    onPanResponderRelease: (_, g) => go(g.vy < -0.4 ? 1 : g.vy > 0.4 ? 0 : pv.current > 0.5 ? 1 : 0),
    onPanResponderTerminate: () => go(pv.current > 0.5 ? 1 : 0),
    onPanResponderTerminationRequest: () => false,
  })).current;
  // where the handle sits: at the top edge of the sheet while it scrolls, but never above the header (and off screen while the top part is showing)
  const sheetTop = p.interpolate({ inputRange: [0, 1], outputRange: [topH || head, head] });
  const lowest = p.interpolate({ inputRange: [0, 1], outputRange: [-60, head] });
  const below = Animated.subtract(Animated.subtract(sheetTop, sy), lowest).interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolateLeft: 'clamp' });
  const handleTop = Animated.add(lowest, below);
  return (
    <View style={{ flex: 1, backgroundColor: W.dark }}>
      <Animated.View style={{ overflow: 'hidden', opacity: p, height: p.interpolate({ inputRange: [0, 1], outputRange: [0, head] }) }}>
        <View style={{ height: head, paddingTop: ins.top + 8, paddingLeft: 24, paddingRight: 96 }}>
          <T size={13} bold color="#B9B6D0">{title}</T>
          <T size={24} bold color="#FFFFFF" lines={1}>{amount} ETB</T>
        </View>
      </Animated.View>
      <Animated.ScrollView
        refreshControl={refresh}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: sy } } }], { useNativeDriver: false, listener: (e: any) => { const s = e.nativeEvent.contentOffset.y > 4; if (s !== scrolled) setScrolled(s); } })}
        scrollEventThrottle={16} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
        <Animated.View pointerEvents={full ? 'none' : 'auto'} style={{ overflow: 'hidden', height: topH ? p.interpolate({ inputRange: [0, 1], outputRange: [topH, 0] }) : undefined }}>
          <Animated.View onLayout={(e) => setTopH(e.nativeEvent.layout.height)} style={topH ? { position: 'absolute', left: 0, right: 0, top: 0, transform: [{ translateY: p.interpolate({ inputRange: [0, 1], outputRange: [0, -topH] }) }] } : undefined}>{top}</Animated.View>
        </Animated.View>
        {children}
        <View style={{ flex: 1, minHeight: plus ? 90 : 0, backgroundColor: W.sheet }} />
      </Animated.ScrollView>
      {/* the handle: wide enough to grab; its mark is drawn here once the sheet's own has scrolled away */}
      <Animated.View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: handleTop, height: 40, alignItems: 'center', zIndex: 15 }}>
        <View accessibilityLabel="Drag to show or hide the top part" {...handlePan.panHandlers} style={{ width: 150, height: 40, alignItems: 'center', paddingTop: 8 }}>
          <Animated.View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: '#8A8A90', opacity: scrolled ? p : 0 }} />
        </View>
      </Animated.View>
      {/* the menu button floats only while the page is split (the top part is away); otherwise it is the top part's own */}
      <Animated.View pointerEvents={full ? 'auto' : 'none'} style={{ position: 'absolute', right: 24, top: ins.top + 20, zIndex: 20, opacity: p }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Menu" onPress={menu} style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: W.chip, alignItems: 'center', justifyContent: 'center', elevation: full ? 6 : 0 }}>
          <Ico name="burger" size={24} sw={2} />
        </Pressable>
      </Animated.View>
      {plus && (
        <Animated.View pointerEvents={full ? 'auto' : 'none'} style={{ position: 'absolute', right: 20, bottom: ins.bottom + 20, zIndex: 20, opacity: p, transform: [{ scale: p.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }}>
          <Pressable accessibilityRole="button" accessibilityLabel="New sale" onPress={plus} style={({ pressed }) => ({ width: 62, height: 62, borderRadius: 22, backgroundColor: C.orange, alignItems: 'center', justifyContent: 'center', elevation: 6, opacity: pressed ? 0.85 : 1 })}>
            <Ico name="plus" size={28} sw={2.8} />
          </Pressable>
        </Animated.View>
      )}
      {overlays}
    </View>
  );
}
