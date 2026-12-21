import { fireTime, reminderBody } from './reminder';

let timers = [];

export async function ensurePermission(prompt) {
  try {
    if (typeof Notification === 'undefined') return false;
    if (Notification.permission === 'granted') return true;
    if (!prompt || Notification.permission === 'denied') return false;
    return (await Notification.requestPermission()) === 'granted';
  } catch (e) {
    return false;
  }
}

// على الويب/ويندوز التنبيه بيشتغل طول ما التطبيق مفتوح
export async function scheduleAll(tasks) {
  timers.forEach(clearTimeout);
  timers = [];
  try {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    const now = Date.now();
    tasks.forEach((t) => {
      const at = fireTime(t);
      if (t.done || at == null) return;
      const delay = at - now;
      if (delay <= 0 || delay > 2147483647) return;
      timers.push(setTimeout(() => {
        try { new Notification('⏰ ' + t.title, { body: reminderBody(t) }); } catch (e) {}
      }, delay));
    });
  } catch (e) {}
}
