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
  if (ready) Updates.reloadAsync().catch(() => {});
}
