export const PRIORITIES = [
  { key: 'high', label: 'عالية', color: '#E58E8E' },
  { key: 'mid', label: 'متوسطة', color: '#E9C46A' },
  { key: 'low', label: 'عادية', color: '#7FA08C' },
];

export const ar = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);

export const startOfDay = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};
export const addDays = (n) => {
  const d = startOfDay(new Date());
  d.setDate(d.getDate() + n);
  return d.getTime();
};
export const shiftDay = (ts, n) => {
  const d = new Date(ts);
  d.setDate(d.getDate() + n);
  return startOfDay(d).getTime();
};
// بداية الأسبوع (السبت) اللي فيه اليوم ده
export const weekStartOf = (ts) => {
  const d = new Date(ts);
  return shiftDay(ts, -((d.getDay() + 1) % 7));
};

export const DAY_NAMES = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
export const DAY_SHORT = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'];
export const DAY_ORDER = [6, 0, 1, 2, 3, 4, 5]; // الأسبوع يبدأ من السبت

// التكرار: {type:'daily'} | {type:'weekly', days:[..]} | {type:'monthly', day:N}
// (النسخ القديمة كانت بتحفظ مصفوفة أيام بس، بنحوّلها هنا)
export const normRep = (r) => (!r ? null : Array.isArray(r) ? (r.length ? { type: 'weekly', days: r } : null) : r);

// أقرب ميعاد جاي بعد التاريخ (from) مباشرة
export const nextOccurrence = (rep, from) => {
  const r = normRep(rep);
  if (!r) return null;
  const d = new Date(from);
  if (r.type === 'daily') return shiftDay(from, 1);
  if (r.type === 'weekly') {
    for (let i = 0; i < 8; i++) {
      d.setDate(d.getDate() + 1);
      if (r.days.includes(d.getDay())) return startOfDay(d).getTime();
    }
    return null;
  }
  for (let i = 0; i < 3; i++) {
    const y = d.getFullYear();
    const m = d.getMonth() + i;
    const dim = new Date(y, m + 1, 0).getDate();
    const c = new Date(y, m, Math.min(r.day, dim)); // شهر أقصر من اليوم؟ آخر يوم فيه
    if (c.getTime() > from) return c.getTime();
  }
  return null;
};

export const repeatLabel = (rep) => {
  const r = normRep(rep);
  if (!r) return '';
  if (r.type === 'daily') return 'كل يوم';
  if (r.type === 'monthly') return `كل شهر (يوم ${ar(r.day)})`;
  return 'كل ' + DAY_ORDER.filter((d) => r.days.includes(d)).map((d) => DAY_NAMES[d]).join(' و');
};

export const dueLabel = (ts) => {
  if (!ts) return null;
  const diff = Math.round((ts - startOfDay(new Date()).getTime()) / 86400000);
  if (diff < 0) return { text: 'متأخرة', late: true };
  if (diff === 0) return { text: 'النهارده', late: false };
  if (diff === 1) return { text: 'بكرة', late: false };
  return { text: new Date(ts).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }), late: false };
};
export const dateText = (ts) => new Date(ts).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' });

// هل المهمة (أو تكرارها الجاي) بتقع في اليوم ده؟
export const occursOn = (t, day) => {
  if (t.due == null) return false;
  if (t.due === day) return true;
  const r = normRep(t.repeat);
  if (!r || t.done || day < t.due) return false;
  if (r.type === 'daily') return true;
  const d = new Date(day);
  if (r.type === 'weekly') return r.days.includes(d.getDay());
  const dim = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  return d.getDate() === Math.min(r.day, dim);
};

// سلسلة الالتزام لمهمة متكررة (لسه متصلة؟)
export const streakOf = (t) => {
  const r = normRep(t.repeat);
  if (!r || t.lastDue == null || !t.streak) return 0;
  return nextOccurrence(r, t.lastDue) === t.due ? t.streak : 0;
};

export const timeKey = (t) => (t.time ? t.time : '99:99');
