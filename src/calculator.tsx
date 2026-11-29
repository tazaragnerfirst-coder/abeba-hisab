import { useState } from 'react';
import { Modal, Pressable, View, useWindowDimensions } from 'react-native';
import { calculate, press } from './calc';
import { getMeta, setMeta } from './db';
import { Btn, C, Icon, Row, T, s } from './ui';

const KEYS = [['C', '⌫', '÷'], ['7', '8', '9', '×'], ['4', '5', '6', '−'], ['1', '2', '3', '+'], ['0', '.', '=']];
const GAP = 12;

/** Calculator icon with its window. `use` puts the answer into the screen underneath. */
export default function Calculator({ use }: { use?: (n: number) => void }) {
  const [open, setOpen] = useState(false);
  const [expr, setExpr] = useState('');
  const [done, setDone] = useState(false); // after "=", a digit starts a new sum
  const result = calculate(expr);
  const key = (useWindowDimensions().width - 40 - 3 * GAP) / 4;
  const tap = (k: string) => {
    setExpr((e) => press(done && /[0-9.]/.test(k) ? '' : e, k));
    setDone(k === '=');
  };
  const show = () => { setExpr(getMeta('calc') ?? ''); setDone(false); setOpen(true); };
  const close = () => { setMeta('calc', expr); setOpen(false); };
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Calculator" onPress={show} style={({ pressed }) => [s.round, pressed && { opacity: 0.5 }]}>
        <Icon name="calc" size={24} />
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={close}>
        <Pressable accessibilityLabel="Close" style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }} onPress={close} />
        <View style={{ backgroundColor: C.bg, borderTopLeftRadius: 34, borderTopRightRadius: 34, padding: 20, gap: GAP }}>
          <View style={{ alignItems: 'flex-end', minHeight: 100, paddingHorizontal: 8 }}>
            <T size={22} color={C.muted}>{expr || '0'}</T>
            <T size={54} lines={1}>{result ?? (expr ? '—' : '0')}</T>
          </View>
          {KEYS.map((row, n) => (
            <Row key={n} style={{ gap: GAP }}>
              {row.map((k) => (
                <Pressable key={k} accessibilityRole="button" accessibilityLabel={k === '⌫' ? 'Delete' : k} onPress={() => tap(k)}
                  style={({ pressed }) => [{
                    width: k === '0' || k === 'C' ? key * 2 + GAP : key, height: 64, borderRadius: 22, alignItems: 'center', justifyContent: 'center', elevation: 3,
                    backgroundColor: '÷×−+='.includes(k) ? C.orange : k === 'C' || k === '⌫' ? '#DDE0E8' : C.card,
                  }, pressed && { opacity: 0.5 }]}>
                  <T size={26}>{k}</T>
                </Pressable>
              ))}
            </Row>
          ))}
          <Row>
            <Btn label="Close" onPress={close} style={{ flex: 1 }} />
            {use && <Btn kind="on" label="Use result" disabled={result === null || result < 0 || !Number.isInteger(result)} onPress={() => { use(result!); close(); }} style={{ flex: 2 }} />}
          </Row>
        </View>
      </Modal>
    </>
  );
}
