import { View } from 'react-native';
import { getMeta, pendingCount, useData } from './db';
import { dateText, timeText } from './logic';
import { C, Card, T } from './ui';

/** One quiet line: is this phone's data safe online? */
export default function SyncStrip() {
  useData();
  const waiting = pendingCount();
  const at = Number(getMeta('syncedAt'));
  const worker = getMeta('role') === 'worker';
  let color = '#1E7A4C', text = at ? `Saved online · ${dateText(at)}, ${timeText(at)}` : 'Not saved online yet';
  if (!getMeta('refresh')) { color = C.orange; text = 'Not signed in · data stays on this phone'; }
  else if (worker && getMeta('status') !== 'approved') { color = C.orange; text = 'Waiting for the owner to approve'; }
  else if (getMeta('syncError') || waiting > 0) { color = C.orange; text = waiting > 0 ? `${waiting} change${waiting === 1 ? '' : 's'} waiting to be saved online` : 'Not saved online yet'; }
  return (
    <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 9, paddingHorizontal: 12 }}>
      <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: color }} />
      <T size={13} color={C.muted}>{text}</T>
    </Card>
  );
}
