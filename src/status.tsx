import { useState, useSyncExternalStore, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import * as Updates from 'expo-updates';
import { refreshAll } from './account';
import { pendingCount, useData } from './db';
import { allowed, isWorking, watchWork } from './sync';
import { updateNow } from './update';
import { PillMode } from './wallet';

let lastCheck = 0;
/** Looks for a new version at most every 10 minutes and downloads it, so the "Update" pill can show without restarting the app. */
async function checkQuietly() {
  if (!Updates.isEnabled || Date.now() - lastCheck < 600000) return;
  lastCheck = Date.now();
  try { if ((await Updates.checkForUpdateAsync()).isAvailable) await Updates.fetchUpdateAsync(); } catch { /* offline: try again later */ }
}

/** What the status pill should show right now, and what tapping it does. `mode` is null when this phone is not connected to a shop (nothing to report). */
export function usePill(): { mode: PillMode | null; press?: () => void } {
  useData();
  const working = useSyncExternalStore(watchWork, isWorking);
  const [restarting, setRestarting] = useState(false);
  // "Uploading" stays up for at least 1.5 seconds so it can be seen
  const [held, setHeld] = useState(false);
  const since = useRef(0);
  useEffect(() => {
    if (working) { if (!held) { since.current = Date.now(); setHeld(true); } return; }
    if (!held) return;
    const t = setTimeout(() => setHeld(false), Math.max(0, 1500 - (Date.now() - since.current)));
    return () => clearTimeout(t);
  }, [working, held]);
  useEffect(() => {
    checkQuietly();
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') checkQuietly(); });
    return () => sub.remove();
  }, []);
  const { isUpdatePending } = Updates.useUpdates();
  if (restarting) return { mode: 'loading' };
  if (!allowed() && !isUpdatePending) return { mode: null };
  if (working || held) return { mode: 'upload' };
  if (isUpdatePending) return { mode: 'update', press: () => { setRestarting(true); updateNow(true).catch(() => setRestarting(false)); } };
  return { mode: pendingCount() > 0 ? 'check' : 'synced', press: () => { refreshAll().catch(() => {}); } };
}
