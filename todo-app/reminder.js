// التنبيه اختياري: مفيش تنبيه غير لو المستخدم اختاره.
//   remind = null
//   remind = { type: 'offset', min: N }  قبل ميعاد المهمة بـ N دقيقة (محتاج ساعة للمهمة)
//   remind = { type: 'custom', at: ms }  وقت محدد يختاره المستخدم
const minutesOf = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

// ميعاد المهمة نفسه (تاريخ + ساعة لو موجودة)
export const dueMs = (t) => (t.due == null ? null : t.due + (t.time ? minutesOf(t.time) : 0) * 60000);

// وقت التنبيه أو null لو مفيش تنبيه
export function fireTime(t) {
  const r = t.remind;
  if (!r) return null;
  if (r.type === 'custom') return r.at;
  if (r.type === 'offset' && t.due != null && t.time) return dueMs(t) - r.min * 60000;
  return null;
}

export const reminderBody = (t) =>
  t.remind?.type === 'offset' && t.remind.min === 0 ? 'ميعاد مهمتك دلوقتي' : 'تذكير بمهمتك';

// لو الميعاد اتحرك (تأجيل أو تكرار) التنبيه المخصص يتحرك معاه بنفس الفرق
export function shiftRemind(t, newDue) {
  const r = t.remind || null;
  if (!r || r.type !== 'custom' || t.due == null) return r;
  return { type: 'custom', at: r.at + (newDue - t.due) };
}

export const hmOf = (ms) => {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
