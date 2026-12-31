import { useState, useSyncExternalStore, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import * as Updates from 'expo-updates';
import { refreshAll } from './account';
import { pendingCount, useData } from './db';
import { allowed, getProgress, isWorking, Progress, watchWork } from './sync';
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
export function usePill(): { mode: PillMode | null; pct?: number; press?: () => void } {
  useData();
  const working = useSyncExternalStore(watchWork, isWorking);
  const prog = useSyncExternalStore(watchWork, getProgress);
  const lastProg = useRef<Progress>(null);
  if (prog) lastProg.current = prog;
  const [offline, setOffline] = useState(false);
  useEffect(() => NetInfo.addEventListener((s) => setOffline(s.isConnected === false || s.isInternetReachable === false)), []);
  const [restarting, setRestarting] = useState(false);
  // sending, receiving and uploading stay up for at least 3 seconds (1 for the word, 2 for the bar) so they can be seen
  const [held, setHeld] = useState(false);
  const since = useRef(0);
  useEffect(() => {
    if (working) { if (!held) { since.current = Date.now(); setHeld(true); } return; }
    if (!held) return;
    const t = setTimeout(() => setHeld(false), Math.max(0, 3000 - (Date.now() - since.current)));
    return () => clearTimeout(t);
  }, [working, held]);
  useEffect(() => {
    checkQuietly();
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') checkQuietly(); });
    return () => sub.remove();
  }, []);
  const { isUpdatePending, isUpdateAvailable, isDownloading, downloadProgress } = Updates.useUpdates();
  if (restarting) return { mode: 'loading' };
  if (!allowed() && !isUpdatePending && !isUpdateAvailable) return { mode: null };
  if (allowed() && offline) return { mode: 'offline' };
  if (isDownloading) return { mode: 'updating', pct: downloadProgress ?? 0 };
  const moving = prog ?? (held ? lastProg.current : null);
  if (moving) return { mode: moving.dir === 'send' ? 'send' : 'receive', pct: prog ? moving.pct : 1 };
  if (working || held) return { mode: 'upload' };
  if (isUpdatePending || isUpdateAvailable) return { mode: 'update', press: () => { setRestarting(isUpdatePending); updateNow(isUpdatePending).catch(() => setRestarting(false)); } };
  return { mode: pendingCount() > 0 ? 'check' : 'synced', press: () => { refreshAll().catch(() => {}); } };
}
