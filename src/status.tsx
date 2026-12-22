import { useState, useSyncExternalStore } from 'react';
import * as Updates from 'expo-updates';
import { refreshAll } from './account';
import { pendingCount, useData } from './db';
import { allowed, isWorking, watchWork } from './sync';
import { updateNow } from './update';
import { PillMode } from './wallet';

/** What the status pill should show right now, and what tapping it does. `mode` is null when this phone is not connected to a shop (nothing to report). */
export function usePill(): { mode: PillMode | null; press?: () => void } {
  useData();
  const working = useSyncExternalStore(watchWork, isWorking);
  const [restarting, setRestarting] = useState(false);
  const { isUpdatePending } = Updates.useUpdates();
  if (restarting) return { mode: 'loading' };
  if (!allowed() && !isUpdatePending) return { mode: null };
  if (working) return { mode: 'upload' };
  if (isUpdatePending) return { mode: 'update', press: () => { setRestarting(true); updateNow(true).catch(() => setRestarting(false)); } };
  return { mode: pendingCount() > 0 ? 'check' : 'synced', press: () => { refreshAll().catch(() => {}); } };
}
