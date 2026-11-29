import { ReactNode, useState } from 'react';
import { View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import { C, Row, T } from './ui';

// A white card shaped like a till receipt: torn edges and a dashed cut line.
const TOOTH = 14;
function Edge({ width, top }: { width: number; top?: boolean }) {
  const n = Math.max(1, Math.round(width / TOOTH));
  const w = width / n;
  const [base, tip] = top ? [10, 0] : [0, 10];
  const d = `M0 ${base}` + Array.from({ length: n }, (_, i) => ` L${i * w + w / 2} ${tip} L${(i + 1) * w} ${base}`).join('') + ' Z';
  return <Svg width={width} height={10}><Path d={d} fill={C.card} /></Svg>;
}

export function Paper({ children }: { children: ReactNode }) {
  const [width, setWidth] = useState(0);
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View style={{ height: 10 }}>{width > 0 && <Edge width={width} top />}</View>
      <View style={{ backgroundColor: C.card, paddingHorizontal: 18, paddingVertical: 4 }}>{children}</View>
      <View style={{ height: 10 }}>{width > 0 && <Edge width={width} />}</View>
    </View>
  );
}

export function Cut() {
  const [width, setWidth] = useState(0);
  const notch = { width: 12, height: 24, backgroundColor: C.bg };
  return (
    <Row style={{ marginHorizontal: -18, marginVertical: 4, gap: 6 }}>
      <View style={[notch, { borderTopRightRadius: 12, borderBottomRightRadius: 12 }]} />
      <View style={{ flex: 1, height: 2 }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 && <Svg width={width} height={2}><Line x1={0} y1={1} x2={width} y2={1} stroke="#D3D3D9" strokeWidth={2} strokeDasharray="6 5" /></Svg>}
      </View>
      <View style={[notch, { borderTopLeftRadius: 12, borderBottomLeftRadius: 12 }]} />
    </Row>
  );
}

export const Entry = ({ label, value }: { label: string; value: string }) => (
  <Row style={{ justifyContent: 'space-between', paddingVertical: 5 }}>
    <T color={C.muted} style={{ flexShrink: 1 }}>{label}</T>
    <T bold>{value}</T>
  </Row>
);
