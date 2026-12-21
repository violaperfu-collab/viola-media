import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { fireTime } from './reminder';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true, shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
  }),
});

export async function ensurePermission() {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('tasks', {
        name: 'المهام', importance: Notifications.AndroidImportance.HIGH,
      });
    }
    const cur = await Notifications.getPermissionsAsync();
    if (cur.granted) return true;
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch (e) {
    return false;
  }
}

// نلغي كل التنبيهات ونجدولها من الأول (القائمة صغيرة، وده أضمن)
export async function scheduleAll(tasks) {
  try {
    const cur = await Notifications.getPermissionsAsync();
    if (!cur.granted) return;
    await Notifications.cancelAllScheduledNotificationsAsync();
    const now = Date.now();
    const list = tasks
      .filter((t) => !t.done && t.due)
      .map((t) => ({ t, at: fireTime(t) }))
      .filter((x) => x.at > now)
      .sort((a, b) => a.at - b.at)
      .slice(0, 60);
    for (const { t, at } of list) {
      await Notifications.scheduleNotificationAsync({
        content: { title: '⏰ ' + t.title, body: t.time ? 'ميعاد مهمتك دلوقتي' : 'مهمة النهارده' },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(at), channelId: 'tasks' },
      });
    }
  } catch (e) {}
}
