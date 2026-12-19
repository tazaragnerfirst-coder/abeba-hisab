import { ScrollView, View } from 'react-native';
import { all, cancelSale, put, useData } from '../db';
import { OWNER } from '../variant';
import { changeOf, dateText, howPaid, kept, markGiven, owed, paidLater, timeText, totals } from '../logic';
import { Nav } from '../nav';
import { Cut, Entry, Paper } from '../receipt';
import { sync } from '../sync';
import { Btn, C, GivenPill, Row, T, confirm, money } from '../ui';

const CHANGE = { returned: 'Change given back', left: 'Change left for us', forgot: 'Change forgotten' };

/** The receipt of one sale. */
export default function SaleView({ nav, id }: { nav: Nav; id: string }) {
  useData();
  const sale = all('sales').find((x) => x.id === id);
  if (!sale) return null;
  const change = changeOf(sale);
  const asked = totals(sale.lines).ask;

  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
      <Row style={{ justifyContent: 'space-between' }}><T size={26} bold>Sale</T><Btn label="Close" onPress={nav.back} /></Row>
      <Paper>
        <View style={{ alignItems: 'center' }}>
          <T bold color={sale.cancelledAt ? C.red : C.ink}>{howPaid(sale)}</T>
          <T size={12} color={C.muted}>{dateText(sale.at)} · {timeText(sale.at)}</T>
        </View>
        <Cut />
        {sale.lines.map((l) => <Entry key={l.itemId} label={`${l.name} · ${l.qty} × ${money(l.ask)}${l.was !== undefined ? ` (was ${money(l.was)})` : ''}${l.note ? `\n${l.note}` : ''}`} value={money(l.ask * l.qty)} />)}
        <Cut />
        {asked !== sale.agreed && <Entry label="Asked" value={money(asked)} />}
        <Entry label="Total" value={money(sale.agreed)} />
        {(sale.method === 'cash' || sale.received !== sale.agreed) && <Entry label="Received" value={money(sale.received)} />}
        {change > 0 && <Entry label={sale.returnedAt ? 'Change returned later' : CHANGE[sale.change]} value={money(change)} />}
        {sale.short ? <Entry label={sale.credit ? 'On credit' : 'Short (not paid)'} value={money(sale.short)} /> : null}
        {sale.short ? <Entry label="Paid so far" value={money(paidLater(sale))} /> : null}
        {sale.short && owed(sale) > 0 ? <Entry label="Still owed" value={money(owed(sale))} /> : null}
        {(sale.payments ?? []).map((p, i) => (
          <Row key={p.at} style={{ justifyContent: 'space-between', paddingVertical: 5 }}>
            <T color={C.muted} style={{ flexShrink: 1 }}>Paid later {money(p.amount)} · {dateText(p.at)}</T>
            <GivenPill on={!!p.given} onPress={OWNER || sale.cancelledAt ? undefined : () => { put('sales', markGiven(sale, !p.given, Date.now(), i)); sync(); }} />
          </Row>
        ))}
        {kept(sale) > 0 ? (
          <Row style={{ justifyContent: 'space-between', paddingVertical: 5 }}>
            <T color={C.muted}>To owner</T>
            <GivenPill on={!!sale.given} onPress={OWNER ? undefined : () => { put('sales', markGiven(sale, !sale.given, Date.now())); sync(); }} />
          </Row>
        ) : null}
      </Paper>
      {!sale.cancelledAt && <Btn label="Cancel this sale" onPress={() => confirm('Cancel this sale?', () => { cancelSale(sale.id); sync(); })} />}
    </ScrollView>
  );
}
