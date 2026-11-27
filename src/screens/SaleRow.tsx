import { View } from 'react-native';
import { cancelSale } from '../db';
import { Sale, describe, timeText } from '../logic';
import { sync } from '../sync';
import { Btn, C, Row, T, confirm, money } from '../ui';

export default function SaleRow({ sale }: { sale: Sale }) {
  return (
    <Row style={{ justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.line }}>
      <View style={{ flex: 1 }}>
        <T size={16}>{describe(sale.lines)}</T>
        <T size={13} color={sale.cancelledAt ? C.red : C.muted}>{timeText(sale.at)} · {sale.cancelledAt ? 'Cancelled' : sale.method === 'cash' ? 'Cash' : 'Telebirr'}</T>
      </View>
      <T size={16} bold style={sale.cancelledAt ? { textDecorationLine: 'line-through' } : undefined}>{money(sale.agreed)}</T>
      {!sale.cancelledAt && <Btn label="Cancel" onPress={() => confirm('Cancel this sale?', () => { cancelSale(sale.id); sync(); })} />}
    </Row>
  );
}
