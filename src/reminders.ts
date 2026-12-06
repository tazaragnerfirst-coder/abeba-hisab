import * as N from 'expo-notifications';
import { Platform } from 'react-native';

// 12:30 and 18:00 on the phone clock = 6:30 and 12:00 on the Ethiopian clock
const TIMES = [{ hour: 12, minute: 30 }, { hour: 18, minute: 0 }];

export async function setupReminders() {
  try {
    if (Platform.OS === 'android') {
      await N.setNotificationChannelAsync('reminders', { name: 'Reminders', importance: N.AndroidImportance.HIGH });
    }
    const p = await N.getPermissionsAsync();
    if (!p.granted && (await N.requestPermissionsAsync()).granted === false) return;
    await N.cancelAllScheduledNotificationsAsync();
    for (const t of TIMES) {
      await N.scheduleNotificationAsync({
        content: { title: 'Abeba Hisab', body: "Have you recorded today's sales?" },
        trigger: { type: N.SchedulableTriggerInputTypes.DAILY, hour: t.hour, minute: t.minute, channelId: 'reminders' },
      });
    }
  } catch {}
}
