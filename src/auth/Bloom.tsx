import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

export type Art = { x: number; y: number; s: number; r: number };

/** The abstract bloom on the sign-in screens: soft colour clouds, fine rings, translucent petals and waves. */
export default function Bloom({ w, h, x, y, s, r }: { w: number; h: number } & Art) {
  const cloud = (id: string, c: string) => (
    <RadialGradient id={id} cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor={c} stopOpacity="0.75" /><Stop offset="1" stopColor={c} stopOpacity="0" /></RadialGradient>
  );
  const petals = (n: number, len: number, wid: number, rot: number, fill: string, op: number) =>
    Array.from({ length: n }, (_, i) => <Ellipse key={`${fill}${i}`} cx={x} cy={y - len * 0.55} rx={wid} ry={len} fill={fill} opacity={op} rotation={rot + (i * 360) / n} origin={`${x}, ${y}`} />);
  const dots = Array.from({ length: 14 }, (_, i) => {
    const t = i * 2.399 + r, d = 40 + ((i * 37) % 110);
    return <Circle key={i} cx={x + Math.cos(t) * d} cy={y + Math.sin(t) * d * 0.8} r={1 + (i % 3) * 0.9} fill="#fff" opacity={0.35 + (i % 4) * 0.12} />;
  });
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid slice">
      <Defs>
        <LinearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#FFF1DF" /><Stop offset="0.55" stopColor="#FFD7B0" /><Stop offset="1" stopColor="#F9B88A" /></LinearGradient>
        <LinearGradient id="p1" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FFCB8A" /><Stop offset="1" stopColor="#F7924F" /></LinearGradient>
        <LinearGradient id="p2" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#E7D3FF" /><Stop offset="1" stopColor="#F6A6B8" /></LinearGradient>
        <RadialGradient id="core" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#fff" /><Stop offset="1" stopColor="#FFE3BF" /></RadialGradient>
        {cloud('c1', '#F39230')}{cloud('c2', '#C9A6F2')}{cloud('c3', '#FF8FA3')}
      </Defs>
      <Rect width={w} height={h} fill="url(#bg)" />
      <Circle cx={x - 110} cy={y + 60} r={120} fill="url(#c1)" />
      <Circle cx={x + 70} cy={y - 70} r={110} fill="url(#c2)" />
      <Circle cx={x + 20} cy={y + 80} r={100} fill="url(#c3)" />
      {[0, 1, 2, 3, 4].map((i) => <Circle key={i} cx={x} cy={y} r={46 + i * 17} fill="none" stroke="#fff" strokeOpacity={0.55 - i * 0.07} strokeWidth={1} strokeDasharray={i % 2 ? '2 7' : undefined} />)}
      <G>{petals(8, s * 62, s * 17, r, 'url(#p2)', 0.78)}{petals(6, s * 56, s * 19, r + 15, 'url(#p1)', 0.72)}{petals(5, s * 30, s * 9, r + 36, '#fff', 0.55)}</G>
      <Circle cx={x} cy={y} r={s * 13} fill="url(#core)" />
      <Circle cx={x} cy={y} r={s * 5} fill="#F39230" />
      <Path d={`M-10 ${h - 70} C60 ${h - 120} 120 ${h - 30} 210 ${h - 75} S300 ${h - 95} 320 ${h - 70}`} fill="none" stroke="#fff" strokeOpacity={0.7} strokeWidth={1.4} />
      <Path d={`M-10 ${h - 52} C70 ${h - 100} 130 ${h - 8} 220 ${h - 58} S300 ${h - 76} 320 ${h - 52}`} fill="none" stroke="#F39230" strokeOpacity={0.45} strokeWidth={1} />
      {dots}
    </Svg>
  );
}
