import * as N from 'expo-notifications';
import { Platform } from 'react-native';

// Live backup progress in the notification shade. Shown only for bigger uploads, updated quietly, and only while the app is running.
const ID = 'backup';
let ready = false;
async function channel() {
  if (ready) return;
  if (Platform.OS === 'android') await N.setNotificationChannelAsync('backup', { name: 'Backup progress', importance: N.AndroidImportance.LOW, vibrationPattern: [0], enableVibrate: false });
  ready = true;
}
const bar = (done: number, total: number) => '▰'.repeat(Math.round((done / total) * 10)) + '▱'.repeat(10 - Math.round((done / total) * 10));
async function show(title: string, body: string) {
  try {
    await channel();
    await N.scheduleNotificationAsync({ identifier: ID, content: { title, body, sticky: true, autoDismiss: false }, trigger: { channelId: 'backup' } as any });
  } catch {}
}
export const backupProgress = (done: number, total: number) => show('Backing up online', `${bar(done, total)}  ${done} / ${total}`);
export async function backupDone(ok: boolean) {
  try {
    await show(ok ? 'Backup complete' : 'Backup stopped', ok ? 'Everything is saved online.' : 'Will try again when there is internet.');
    setTimeout(() => { N.dismissNotificationAsync(ID).catch(() => {}); }, 4000);
  } catch {}
}
