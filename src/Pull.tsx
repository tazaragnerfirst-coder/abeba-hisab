import { useState } from 'react';
import { RefreshControl } from 'react-native';
import { refreshAll } from './account';
import { C } from './ui';

/** Pull down on a page to save this phone's changes online and fetch the latest. */
export function usePull() {
  const [busy, setBusy] = useState(false);
  return (
    <RefreshControl refreshing={busy} colors={[C.orange]} tintColor={C.orange} onRefresh={() => { setBusy(true); refreshAll().catch(() => {}).finally(() => setBusy(false)); }} />
  );
}
