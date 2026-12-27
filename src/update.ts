import * as Updates from 'expo-updates';

// the full-screen "Updating" splash (UpdatingSplash.tsx) follows this
let updating = false;
const watchers = new Set<() => void>();
const setUpdating = (on: boolean) => { updating = on; watchers.forEach((f) => f()); };
export const isUpdating = () => updating;
export const watchUpdating = (f: () => void) => { watchers.add(f); return () => { watchers.delete(f); }; };

export const updatesOn = () => !__DEV__ && Updates.isEnabled;

/** Looks for a new version, downloads it and restarts the app into it. Returns a message when nothing was done. */
export async function updateNow(pending: boolean): Promise<string> {
  if (!updatesOn()) return 'Updates are not available in this build';
  try {
    if (!pending) {
      if (!(await Updates.checkForUpdateAsync()).isAvailable) return 'You have the latest version';
      await Updates.fetchUpdateAsync(); // the status pill shows the download while this runs
    }
    setUpdating(true);
    await Updates.reloadAsync();
  } catch (e) { setUpdating(false); throw e; }
  return 'Restarting...';
}

let ready = false;

/** Downloads a new version quietly. Returns true when one is ready to start. */
export async function fetchUpdate() {
  if (!updatesOn()) return false;
  try {
    if (!ready && (await Updates.checkForUpdateAsync()).isAvailable) { await Updates.fetchUpdateAsync(); ready = true; }
  } catch { /* no internet: try again later */ }
  return ready;
}

/** Starts the downloaded version. Call it only when nothing is being typed (the first screen, no form open). Open bills are kept on the phone. */
export function restartIfReady() {
  if (ready) { setUpdating(true); Updates.reloadAsync().catch(() => setUpdating(false)); }
}
