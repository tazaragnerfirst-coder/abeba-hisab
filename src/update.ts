import * as Updates from 'expo-updates';

export const updatesOn = () => !__DEV__ && Updates.isEnabled;

/** Looks for a new version, downloads it and restarts the app into it. Returns a message when nothing was done. */
export async function updateNow(pending: boolean): Promise<string> {
  if (!updatesOn()) return 'Updates are not available in this build';
  if (!pending) {
    if (!(await Updates.checkForUpdateAsync()).isAvailable) return 'You have the latest version';
    await Updates.fetchUpdateAsync();
  }
  await Updates.reloadAsync();
  return 'Restarting...';
}

/** Downloads a new version quietly; it is used the next time the app opens. */
export async function fetchUpdate() {
  if (!updatesOn()) return;
  try {
    if ((await Updates.checkForUpdateAsync()).isAvailable) await Updates.fetchUpdateAsync();
  } catch { /* no internet: try again later */ }
}
