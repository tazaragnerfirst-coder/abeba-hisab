import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { calculate, press } from './calc';
import { getMeta, setMeta } from './db';
import { Btn, C, Icon, Row, T, s } from './ui';

const KEYS = [['C', '⌫', '÷'], ['7', '8', '9', '×'], ['4', '5', '6', '−'], ['1', '2', '3', '+'], ['0', '.']];

/** Calculator icon with its window. `use` puts the answer into the screen underneath. */
export default function Calculator({ use }: { use?: (n: number) => void }) {
  const [open, setOpen] = useState(false);
  const [expr, setExpr] = useState('');
  const result = calculate(expr);
  const show = () => { setExpr(getMeta('calc') ?? ''); setOpen(true); };
  const close = () => { setMeta('calc', expr); setOpen(false); };
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Calculator" onPress={show} style={({ pressed }) => [s.round, pressed && { opacity: 0.5 }]}>
        <Icon name="calc" size={24} />
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={close}>
        <Pressable accessibilityLabel="Close" style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }} onPress={close} />
        <View style={{ backgroundColor: C.bg, borderTopLeftRadius: 34, borderTopRightRadius: 34, padding: 20, gap: 10 }}>
          <View style={{ alignItems: 'flex-end', minHeight: 80 }}>
            <T size={22} color={C.muted}>{expr || '0'}</T>
            <T size={42} bold>{result ?? (expr ? '—' : '0')}</T>
          </View>
          {KEYS.map((row, n) => (
            <Row key={n}>{row.map((k) => <Btn key={k} label={k} onPress={() => setExpr((e) => press(e, k))} style={{ flex: k === '0' || k === 'C' ? 2 : 1, minHeight: 56 }} />)}</Row>
          ))}
          <Row>
            <Btn label="Close" onPress={close} style={{ flex: 1 }} />
            {use && <Btn kind="main" label="Use result" disabled={result === null || result < 0 || !Number.isInteger(result)} onPress={() => { use(result!); close(); }} style={{ flex: 2 }} />}
          </Row>
        </View>
      </Modal>
    </>
  );
}
