// وقت التنبيه: موعد المهمة + الساعة (أو 9 الصبح لو من غير ساعة)
export function fireTime(t) {
  const [h, m] = (t.time || '09:00').split(':').map(Number);
  return t.due + (h * 60 + m) * 60000;
}
