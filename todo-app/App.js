import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  I18nManager,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  Alert,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Calendar from './Calendar';
import TimePicker, { fmtTime } from './TimePicker';
import { ensurePermission, scheduleAll } from './notify';
import { dueMs, shiftRemind, hmOf } from './reminder';
import { connectSync } from './sync';
import { fbEnabled, watchAuth, logIn, signUp, logOut, authMessage } from './firebaseSync';

// التخطيط ثابت (row-reverse) عشان يطلع عربي صح على أي جهاز
I18nManager.allowRTL(false);
I18nManager.forceRTL(false);

const STORAGE_KEY = 'todo-tasks-v1';

const C = {
  bg: '#F7EFE8',
  paper: '#FFFDFB',
  line: '#D9D4DE',
  ink: '#2B2B33',
  sage: '#7FA08C',
  sageSoft: '#DCE8E0',
  peach: '#F2B8A4',
  peachSoft: '#FBE4DB',
  blue: '#8FA7C4',
  gold: '#E9C46A',
  muted: '#9A95A3',
};

const PRIORITIES = [
  { key: 'high', label: 'عالية', color: '#E58E8E' },
  { key: 'mid', label: 'متوسطة', color: C.gold },
  { key: 'low', label: 'عادية', color: C.sage },
];

const startOfDay = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};
const addDays = (n) => {
  const d = startOfDay(new Date());
  d.setDate(d.getDate() + n);
  return d.getTime();
};
const DAY_NAMES = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const DAY_ORDER = [6, 0, 1, 2, 3, 4, 5]; // الأسبوع يبدأ من السبت
// التكرار: {type:'daily'} | {type:'weekly', days:[..]} | {type:'monthly', day:N}
// (النسخ القديمة كانت بتحفظ مصفوفة أيام بس، بنحوّلها هنا)
const normRep = (r) => (!r ? null : Array.isArray(r) ? (r.length ? { type: 'weekly', days: r } : null) : r);
// أقرب ميعاد جاي بعد التاريخ (from) مباشرة
const nextOccurrence = (rep, from) => {
  const r = normRep(rep);
  if (!r) return null;
  const d = new Date(from);
  if (r.type === 'daily') {
    d.setDate(d.getDate() + 1);
    return startOfDay(d).getTime();
  }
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
const repeatLabel = (rep) => {
  const r = normRep(rep);
  if (!r) return '';
  if (r.type === 'daily') return 'كل يوم';
  if (r.type === 'monthly') return `كل شهر (يوم ${r.day})`;
  return 'كل ' + DAY_ORDER.filter((d) => r.days.includes(d)).map((d) => DAY_NAMES[d]).join(' و');
};

const dueLabel = (ts) => {
  if (!ts) return null;
  const diff = Math.round((ts - startOfDay(new Date()).getTime()) / 86400000);
  if (diff < 0) return { text: 'متأخرة', late: true };
  if (diff === 0) return { text: 'النهارده', late: false };
  if (diff === 1) return { text: 'بكرة', late: false };
  return { text: new Date(ts).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }), late: false };
};

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [text, setText] = useState('');
  const [priority, setPriority] = useState('low');
  const [due, setDue] = useState(null);
  const [showCal, setShowCal] = useState(false);
  const [repMode, setRepMode] = useState('none'); // none | daily | weekly | monthly
  const [repDays, setRepDays] = useState([]);
  const [time, setTime] = useState(null); // 'HH:MM' أو null
  const [showTime, setShowTime] = useState(false);
  const [notes, setNotes] = useState('');
  const [remMode, setRemMode] = useState('none'); // none | 0 | 15 | 60 | 1440 | custom
  const [remDay, setRemDay] = useState(null);
  const [remTime, setRemTime] = useState('09:00');
  const [showRemCal, setShowRemCal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [snoozeId, setSnoozeId] = useState(null);
  const [snoozeCal, setSnoozeCal] = useState(false);
  const [sync, setSync] = useState('off'); // off | synced | slow | error
  const remote = useRef(null);
  const [fbUser, setFbUser] = useState(fbEnabled ? undefined : null); // undefined=جاري التحميل
  useEffect(() => (fbEnabled ? watchAuth(setFbUser) : undefined), []);
  const localRef = useRef([]);

  useEffect(() => { localRef.current = tasks; }, [tasks]);

  useEffect(() => {
    if (fbUser === undefined || (fbEnabled && fbUser === null)) return undefined;
    let closed = false;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => raw && setTasks(JSON.parse(raw)))
      .catch(() => {})
      .finally(() => setLoaded(true));
    connectSync(
      (remoteTasks, fromCache, first) => {
        if (closed) return;
        if (!fromCache && first && remoteTasks.length === 0 && localRef.current.length) {
          // أول مرة: ارفع المهام المحفوظة على الجهاز
          localRef.current.forEach((t) => remote.current?.save(t));
          return;
        }
        if (!fromCache || remoteTasks.length) setTasks(remoteTasks);
      },
      (st) => !closed && setSync(st),
      fbUser ? fbUser.uid : null,
      (d, id, done, save) => !closed && importInbox(d, id, done, save)
    ).then((r) => { if (closed) r?.close(); else remote.current = r; });
    return () => { closed = true; remote.current?.close(); remote.current = null; };
  }, [fbUser]);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(tasks)).catch(() => {});
  }, [tasks, loaded]);

  const processed = useRef(new Set());
  // مهام بتتبعت من برّه (مثلًا من Claude) في مجموعة inbox، بنحوّلها لمهام عادية
  const importInbox = (d, docId, done, save) => {
    if (processed.current.has(docId)) return;
    processed.current.add(docId);
    const title = String(d.title || '').trim();
    if (!title) { done(); return; }
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d.due || '');
    const day = m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : null;
    const time = day !== null && /^\d{2}:\d{2}$/.test(d.time || '') ? d.time : null;
    let remind = null;
    if (typeof d.remindMin === 'number' && time) remind = { type: 'offset', min: d.remindMin };
    else if (d.remindAt && Number.isFinite(new Date(d.remindAt).getTime())) remind = { type: 'custom', at: new Date(d.remindAt).getTime() };
    const r = d.repeat;
    const repeat = r && (r.type === 'daily' || (r.type === 'weekly' && Array.isArray(r.days) && r.days.length) || (r.type === 'monthly' && r.day >= 1 && r.day <= 31)) ? r : null;
    const t = {
      id: 'i_' + docId, created: Date.now(), title, done: false,
      priority: ['high', 'mid', 'low'].includes(d.priority) ? d.priority : 'low',
      due: day, time, notes: String(d.notes || ''), repeat, remind,
    };
    setTasks((all) => (all.some((x) => x.id === t.id) ? all : [t, ...all]));
    Promise.resolve(save(t)).then(done).catch(() => {});
  };

  useEffect(() => { ensurePermission(false); }, []);
  useEffect(() => { if (loaded) scheduleAll(tasks); }, [tasks, loaded]);

  const resetForm = () => {
    setText(''); setNotes(''); setPriority('low'); setDue(null); setTime(null);
    setRepMode('none'); setRepDays([]); setShowCal(false); setShowTime(false); setEditingId(null);
    setRemMode('none'); setRemDay(null); setRemTime('09:00'); setShowRemCal(false);
  };

  const add = () => {
    const title = text.trim();
    if (!title) return;
    let rep = null;
    if (repMode === 'daily') rep = { type: 'daily' };
    else if (repMode === 'weekly' && repDays.length) rep = { type: 'weekly', days: repDays };
    else if (repMode === 'monthly') rep = { type: 'monthly', day: new Date(due ?? addDays(0)).getDate() };
    let dueTs = due;
    if (dueTs === null && (rep || time)) {
      dueTs = rep && rep.type === 'weekly' ? nextOccurrence(rep, addDays(0) - 86400000) : addDays(0);
    }
    const tm = dueTs === null ? null : time;
    let remind = null;
    if (['0', '15', '60', '1440'].includes(remMode) && tm) remind = { type: 'offset', min: Number(remMode) };
    else if (remMode === 'custom') {
      const day = remDay ?? dueTs ?? addDays(0);
      const [rh, rm] = remTime.split(':').map(Number);
      remind = { type: 'custom', at: day + (rh * 60 + rm) * 60000 };
    }
    const fields = { title, priority, due: dueTs, time: tm, repeat: rep, remind, notes: notes.trim() };
    if (editingId) {
      patch(editingId, fields);
    } else {
      const t = { id: Date.now().toString(), created: Date.now(), done: false, ...fields };
      setTasks((all) => [t, ...all]);
      remote.current?.save(t);
    }
    if (remind) ensurePermission(true);
    resetForm();
  };

  const startEdit = (t) => {
    const r = normRep(t.repeat);
    setEditingId(t.id);
    setText(t.title);
    setNotes(t.notes || '');
    setPriority(t.priority);
    setDue(t.due);
    setTime(t.time ?? null);
    setRepMode(r ? r.type : 'none');
    setRepDays(r && r.type === 'weekly' ? r.days : []);
    const rm = t.remind;
    setRemMode(!rm ? 'none' : rm.type === 'offset' ? String(rm.min) : 'custom');
    setRemDay(rm?.type === 'custom' ? startOfDay(rm.at).getTime() : null);
    setRemTime(rm?.type === 'custom' ? hmOf(rm.at) : '09:00');
    setShowRemCal(false);
    setShowCal(false); setShowTime(false); setSnoozeId(null);
  };

  const toggle = (id) => {
    const t = tasks.find((x) => x.id === id);
    if (!t) return;
    // مهمة متكررة: لما تخلص تتنقل لأقرب ميعاد جاي وتفضل غير منتهية
    let n;
    if (normRep(t.repeat) && !t.done) {
      const nd = nextOccurrence(t.repeat, Math.max(t.due ?? 0, addDays(0)));
      n = { ...t, done: false, due: nd, remind: shiftRemind(t, nd) };
    } else n = { ...t, done: !t.done };
    setTasks((all) => all.map((x) => (x.id === id ? n : x)));
    remote.current?.save(n);
  };
  const patch = (id, changes) => {
    const t = tasks.find((x) => x.id === id);
    if (!t) return;
    const n = { ...t, ...changes };
    setTasks((all) => all.map((x) => (x.id === id ? n : x)));
    remote.current?.save(n);
  };
  const snooze = (id, ts) => { patch(id, { due: ts, done: false, remind: shiftRemind(tasks.find((x) => x.id === id) || {}, ts) }); setSnoozeId(null); setSnoozeCal(false); };
  const stopRepeat = (id) => { patch(id, { repeat: null }); setSnoozeId(null); };
  const remove = (id) => {
    setTasks((all) => all.filter((x) => x.id !== id));
    remote.current?.remove(id);
  };
  const clearDone = () => tasks.filter((x) => x.done).forEach((x) => remove(x.id));

  const confirmRemove = (id) => {
    if (Platform.OS === 'web') return remove(id);
    Alert.alert('حذف المهمة', 'متأكد إنك عايز تحذفها؟', [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'حذف', style: 'destructive', onPress: () => remove(id) },
    ]);
  };

  const sorted = useMemo(() => {
    const rank = { high: 0, mid: 1, low: 2 };
    return [...tasks].sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      if (rank[a.priority] !== rank[b.priority]) return rank[a.priority] - rank[b.priority];
      return (dueMs(a) ?? Infinity) - (dueMs(b) ?? Infinity);
    });
  }, [tasks]);

  const doneCount = tasks.filter((t) => t.done).length;

  const editing = editingId ? tasks.find((x) => x.id === editingId) : null;

  const formBox = (
          <View style={s.addBox}>
            <View style={s.addRow}>
              <TextInput
                style={s.input}
                value={text}
                onChangeText={setText}
                placeholder="اكتب مهمة جديدة..."
                placeholderTextColor={C.muted}
                onSubmitEditing={add}
                returnKeyType="done"
                textAlign="right"
              />
              <Pressable style={s.addBtn} onPress={add}>
                <Text style={s.addBtnTxt}>{editingId ? '✓' : '＋'}</Text>
              </Pressable>
            </View>
            {editing && (
              <TextInput
                style={[s.input, s.notes]}
                value={notes}
                onChangeText={setNotes}
                placeholder="ملاحظات وتفاصيل (اختياري)..."
                placeholderTextColor={C.muted}
                multiline
                textAlign="right"
              />
            )}
            <View style={s.chips}>
              {PRIORITIES.map((p) => (
                <Pressable
                  key={p.key}
                  onPress={() => setPriority(p.key)}
                  style={[s.chip, priority === p.key && { backgroundColor: p.color, borderColor: p.color }]}
                >
                  <Text style={[s.chipTxt, priority === p.key && { color: '#fff' }]}>{p.label}</Text>
                </Pressable>
              ))}
            </View>
            <View style={s.chips}>
              {[
                { label: 'بدون موعد', v: null },
                { label: 'النهارده', v: addDays(0) },
                { label: 'بكرة', v: addDays(1) },
              ].map((d) => (
                <Pressable
                  key={d.label}
                  onPress={() => { setDue(d.v); setShowCal(false); }}
                  style={[s.chip, due === d.v && { backgroundColor: C.blue, borderColor: C.blue }]}
                >
                  <Text style={[s.chipTxt, due === d.v && { color: '#fff' }]}>{d.label}</Text>
                </Pressable>
              ))}
              <Pressable
                onPress={() => setShowCal((v) => !v)}
                style={[s.chip, due !== null && due !== addDays(0) && due !== addDays(1) && { backgroundColor: C.blue, borderColor: C.blue }]}
              >
                <Text style={[s.chipTxt, due !== null && due !== addDays(0) && due !== addDays(1) && { color: '#fff' }]}>
                  {'📅 ' + (due !== null && due !== addDays(0) && due !== addDays(1) ? dueLabel(due).text : 'تاريخ آخر')}
                </Text>
              </Pressable>
            </View>
            <View style={s.chips}>
              <Text style={s.repeatLbl}>🕘 الساعة:</Text>
              <Pressable
                onPress={() => { setTime(null); setShowTime(false); }}
                style={[s.chip, time === null && { backgroundColor: C.blue, borderColor: C.blue }]}
              >
                <Text style={[s.chipTxt, time === null && { color: '#fff' }]}>بدون ساعة</Text>
              </Pressable>
              <Pressable
                onPress={() => { if (time === null) { setTime('09:00'); setShowTime(true); } else setShowTime((v) => !v); }}
                style={[s.chip, time !== null && { backgroundColor: C.blue, borderColor: C.blue }]}
              >
                <Text style={[s.chipTxt, time !== null && { color: '#fff' }]}>{time !== null ? fmtTime(time) : 'اختر ساعة'}</Text>
              </Pressable>
            </View>
            {showTime && time !== null && <TimePicker value={time} onChange={setTime} />}
            <View style={s.chips}>
              <Text style={s.repeatLbl}>🔔 تنبيه:</Text>
              {[
                ['none', 'بدون تنبيه', false],
                ['0', 'عند الميعاد', true],
                ['15', 'قبلها ١٥ دقيقة', true],
                ['60', 'قبلها ساعة', true],
                ['1440', 'قبلها يوم', true],
                ['custom', 'وقت أختاره', false],
              ].filter(([, , needsTime]) => !needsTime || time !== null).map(([k, l]) => (
                <Pressable
                  key={k}
                  onPress={() => { setRemMode(k); if (k === 'custom' && remDay === null) setRemDay(due ?? addDays(0)); setShowRemCal(false); }}
                  style={[s.chip, remMode === k && { backgroundColor: C.gold, borderColor: C.gold }]}
                >
                  <Text style={[s.chipTxt, remMode === k && { color: '#fff' }]}>{l}</Text>
                </Pressable>
              ))}
            </View>
            {time === null && remMode === 'none' && (
              <Text style={s.hint}>مفيش تنبيه إلا لو اخترته. اختار ساعة للمهمة عشان تظهر خيارات "قبلها".</Text>
            )}
            {remMode === 'custom' && (
              <View style={{ gap: 8 }}>
                <Pressable style={[s.chip, { alignSelf: 'flex-end' }]} onPress={() => setShowRemCal((v) => !v)}>
                  <Text style={s.chipTxt}>📅 يوم التنبيه: {dueLabel(remDay ?? addDays(0))?.text === 'متأخرة' ? new Date(remDay).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }) : dueLabel(remDay ?? addDays(0))?.text}</Text>
                </Pressable>
                {showRemCal && <Calendar value={remDay} onPick={(ts) => { setRemDay(ts); setShowRemCal(false); }} />}
                <TimePicker value={remTime} onChange={setRemTime} />
              </View>
            )}
            <View style={s.chips}>
              <Text style={s.repeatLbl}>🔁 تكرار:</Text>
              {[['none', 'بدون'], ['daily', 'يوميًا'], ['weekly', 'أسبوعيًا'], ['monthly', 'شهريًا']].map(([k, l]) => (
                <Pressable
                  key={k}
                  onPress={() => setRepMode(k)}
                  style={[s.chip, repMode === k && { backgroundColor: C.peach, borderColor: C.peach }]}
                >
                  <Text style={[s.chipTxt, repMode === k && { color: '#fff' }]}>{l}</Text>
                </Pressable>
              ))}
            </View>
            {repMode === 'weekly' && (
              <View style={s.chips}>
                {DAY_ORDER.map((d) => {
                  const on = repDays.includes(d);
                  return (
                    <Pressable
                      key={d}
                      onPress={() => setRepDays((r) => (on ? r.filter((x) => x !== d) : [...r, d]))}
                      style={[s.chip, on && { backgroundColor: C.peach, borderColor: C.peach }]}
                    >
                      <Text style={[s.chipTxt, on && { color: '#fff' }]}>{DAY_NAMES[d]}</Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
            {repMode === 'monthly' && (
              <Text style={s.hint}>هتتكرر كل شهر في نفس يوم الموعد ({new Date(due ?? addDays(0)).getDate()})</Text>
            )}
            {showCal && <Calendar value={due} onPick={(ts) => { setDue(ts); setShowCal(false); }} />}
          </View>
  );

  const created = editing ? (editing.created || (Number(editing.id) > 1e12 ? Number(editing.id) : null)) : null;
  const detail = editing ? (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
      <View style={s.detailHead}>
        <Pressable onPress={resetForm} hitSlop={10}><Text style={s.back}>رجوع ›</Text></Pressable>
        <Text style={s.detailTitle}>تفاصيل المهمة</Text>
        <View style={{ width: 60 }} />
      </View>
      {formBox}
      <Pressable style={s.saveBig} onPress={add}>
        <Text style={s.saveBigTxt}>💾 حفظ التعديلات</Text>
      </Pressable>
      <View style={s.detailActions}>
        <Pressable style={s.actBtn} onPress={() => { toggle(editing.id); resetForm(); }}>
          <Text style={s.actTxt}>
            {editing.done ? '↩ رجّعها غير منتهية' : normRep(editing.repeat) ? '✓ خلصت (للميعاد الجاي)' : '✓ علّمها خلصت'}
          </Text>
        </Pressable>
        <Pressable style={[s.actBtn, { backgroundColor: C.peachSoft }]} onPress={() => { confirmRemove(editing.id); resetForm(); }}>
          <Text style={[s.actTxt, { color: '#B5654C' }]}>🗑 حذف</Text>
        </Pressable>
      </View>
      {created ? (
        <Text style={s.created}>اتضافت: {new Date(created).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' })}</Text>
      ) : null}
    </ScrollView>
  ) : null;

  if (fbUser === undefined) return <SafeAreaView style={s.root} />;
  if (fbEnabled && fbUser === null) return <Login />;

  return (
    <SafeAreaView style={s.root}>
      <StatusBar style="dark" />
      <Text style={[s.deco, { top: 14, right: 18 }]}>📎</Text>
      <Text style={[s.deco, { top: 12, left: 18 }]}>📋</Text>
      <Text style={[s.deco, { bottom: 10, left: 16 }]}>☕</Text>
      <Text style={[s.deco, { bottom: 10, right: 16 }]}>🪴</Text>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={s.paper}>
          {editing ? detail : (<>
          <Text style={s.title}>قائمة المهام</Text>
          <Text style={s.sub}>
            {(tasks.length === 0 ? 'ابدأ بإضافة أول مهمة ✨' : `${doneCount} من ${tasks.length} خلصت`) +
            (sync === 'synced' ? '  ·  ☁️ متزامنة' : sync === 'slow' ? '  ·  ⏳ بتتزامن...' : sync === 'error' ? '  ·  ⚠️ المزامنة واقفة' : '')}
          </Text>

          {!editing && formBox}

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 24 }}>
            {sorted.map((t) => {
              const due = dueLabel(t.due);
              const pr = PRIORITIES.find((p) => p.key === t.priority);
              const rep = normRep(t.repeat);
              return (
                <View key={t.id}>
                <View style={s.row}>
                  <Pressable onPress={() => toggle(t.id)} style={[s.box, t.done && s.boxDone]}>
                    {t.done && <Text style={s.tick}>✓</Text>}
                  </Pressable>
                  <Pressable style={s.rowBody} onPress={() => startEdit(t)}>
                    <Text style={[s.rowTxt, t.done && s.rowTxtDone]}>{t.title}</Text>
                    <View style={s.meta}>
                      <View style={[s.dot, { backgroundColor: pr.color }]} />
                      <Text style={s.metaTxt}>{pr.label}</Text>
                      {rep ? <Text style={s.metaTxt}>· 🔁 {repeatLabel(rep)}</Text> : null}
                      {due && (
                        <Text style={[s.metaTxt, due.late && !t.done && { color: '#D66' }]}>· {due.text}</Text>
                      )}
                      {t.time ? <Text style={s.metaTxt}>· {fmtTime(t.time)}</Text> : null}
                      {t.remind ? <Text style={s.metaTxt}>· 🔔</Text> : null}
                      {t.notes ? <Text style={s.metaTxt}>· 📝</Text> : null}
                    </View>
                  </Pressable>
                  <Pressable onPress={() => { setSnoozeId(snoozeId === t.id ? null : t.id); setSnoozeCal(false); }} hitSlop={10}>
                    <Text style={s.del}>⏰</Text>
                  </Pressable>
                  <Pressable onPress={() => confirmRemove(t.id)} hitSlop={10}>
                    <Text style={s.del}>🗑</Text>
                  </Pressable>
                </View>
                {snoozeId === t.id && (
                  <View style={s.snooze}>
                    <View style={s.chips}>
                      <Text style={s.repeatLbl}>⏰ أجّلها لـ:</Text>
                      {[['بكرة', 1], ['بعد ٣ أيام', 3], ['الأسبوع الجاي', 7]].map(([l, n]) => (
                        <Pressable key={l} style={s.chip} onPress={() => snooze(t.id, addDays(n))}>
                          <Text style={s.chipTxt}>{l}</Text>
                        </Pressable>
                      ))}
                      <Pressable style={s.chip} onPress={() => setSnoozeCal((v) => !v)}>
                        <Text style={s.chipTxt}>📅 تاريخ آخر</Text>
                      </Pressable>
                      {rep && (
                        <Pressable style={[s.chip, { backgroundColor: C.peachSoft, borderColor: C.peach }]} onPress={() => stopRepeat(t.id)}>
                          <Text style={[s.chipTxt, { color: '#B5654C' }]}>⏹ إيقاف التكرار</Text>
                        </Pressable>
                      )}
                    </View>
                    {snoozeCal && <Calendar value={t.due} onPick={(ts) => snooze(t.id, ts)} />}
                  </View>
                )}
                </View>
              );
            })}
            {fbUser && (
              <Pressable onPress={() => { setTasks([]); logOut(); }} style={s.logout}>
                <Text style={s.logoutTxt}>تسجيل خروج ({fbUser.email})</Text>
              </Pressable>
            )}
            {doneCount > 0 && (
              <Pressable onPress={clearDone} style={s.clear}>
                <Text style={s.clearTxt}>مسح المهام المنتهية</Text>
              </Pressable>
            )}
          </ScrollView>
          </>)}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Login() {
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [mode, setMode] = useState('in');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setErr(''); setBusy(true);
    try { await (mode === 'in' ? logIn : signUp)(email.trim(), pass); }
    catch (e) { setErr(authMessage(e)); }
    setBusy(false);
  };
  return (
    <SafeAreaView style={s.root}>
      <StatusBar style="dark" />
      <View style={[s.paper, { justifyContent: 'center', marginBottom: 60 }]}>
        <Text style={s.title}>قائمة المهام</Text>
        <Text style={s.sub}>{mode === 'in' ? 'سجّل دخول عشان مهامك تتزامن على كل أجهزتك' : 'اعمل حساب جديد'}</Text>
        <TextInput style={[s.input, { flex: 0, marginBottom: 10 }]} value={email} onChangeText={setEmail} placeholder="الإيميل"
          placeholderTextColor={C.muted} autoCapitalize="none" keyboardType="email-address" textAlign="right" />
        <TextInput style={[s.input, { flex: 0 }]} value={pass} onChangeText={setPass} placeholder="كلمة السر" placeholderTextColor={C.muted}
          secureTextEntry textAlign="right" onSubmitEditing={go} />
        {!!err && <Text style={{ color: '#D66', textAlign: 'center', marginTop: 10 }}>{err}</Text>}
        <Pressable onPress={go} style={[s.addBtn, { width: '100%', marginTop: 16, opacity: busy ? 0.6 : 1 }]} disabled={busy}>
          <Text style={{ color: '#fff', fontSize: 17, fontWeight: '700' }}>{mode === 'in' ? 'دخول' : 'إنشاء حساب'}</Text>
        </Pressable>
        <Pressable onPress={() => { setMode(mode === 'in' ? 'up' : 'in'); setErr(''); }} style={{ marginTop: 16 }}>
          <Text style={{ color: C.blue, textAlign: 'center' }}>{mode === 'in' ? 'معنديش حساب؟ سجّل' : 'عندي حساب؟ دخول'}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  editBar: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' },
  editTxt: { fontSize: 13, color: C.ink, fontWeight: '700' },
  editCancel: { fontSize: 13, color: '#B5654C' },
  notes: { flex: 0, minHeight: 70, textAlignVertical: 'top' },
  detailHead: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  detailTitle: { fontSize: 22, fontWeight: '800', color: C.ink },
  back: { color: C.blue, fontSize: 16, width: 60, textAlign: 'right' },
  saveBig: { backgroundColor: C.sage, borderRadius: 16, paddingVertical: 14, alignItems: 'center', marginTop: 12 },
  saveBigTxt: { color: '#fff', fontSize: 17, fontWeight: '700' },
  detailActions: { flexDirection: 'row-reverse', gap: 10, marginTop: 10 },
  actBtn: { flex: 1, backgroundColor: C.sageSoft, borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  actTxt: { fontSize: 14, color: C.ink },
  created: { textAlign: 'center', color: C.muted, fontSize: 12, marginTop: 16 },
  hint: { fontSize: 12, color: C.muted, textAlign: 'right' },
  snooze: { backgroundColor: C.sageSoft, borderRadius: 16, padding: 10, marginTop: 8, gap: 8 },
  repeatLbl: { fontSize: 13, color: C.ink, alignSelf: 'center' },
  logout: { alignSelf: 'center', marginTop: 20 },
  logoutTxt: { color: C.muted, fontSize: 12 },
  root: { flex: 1, backgroundColor: C.bg },
  deco: { position: 'absolute', fontSize: 30, opacity: 0.9 },
  paper: {
    flex: 1,
    backgroundColor: C.paper,
    margin: 18,
    marginTop: 44,
    marginBottom: 46,
    borderRadius: 36,
    paddingHorizontal: 18,
    paddingTop: 20,
    borderWidth: 3,
    borderColor: '#fff',
    shadowColor: '#C9B8AA',
    shadowOpacity: 0.35,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  title: { fontSize: 32, fontWeight: '800', color: C.ink, textAlign: 'center' },
  sub: { textAlign: 'center', color: C.muted, marginTop: 4, marginBottom: 12, fontSize: 14 },
  addBox: { backgroundColor: C.sageSoft, borderRadius: 20, padding: 12, marginBottom: 10, gap: 8 },
  addRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  input: {
    minWidth: 0,
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
    color: C.ink,
    writingDirection: 'rtl',
  },
  addBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: C.sage, alignItems: 'center', justifyContent: 'center' },
  addBtnTxt: { color: '#fff', fontSize: 24, lineHeight: 28 },
  chips: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6 },
  chip: { borderWidth: 1, borderColor: C.line, backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  chipTxt: { fontSize: 13, color: C.ink },
  row: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  box: { width: 26, height: 26, borderRadius: 7, borderWidth: 2, borderColor: C.muted, alignItems: 'center', justifyContent: 'center' },
  boxDone: { backgroundColor: C.sage, borderColor: C.sage },
  tick: { color: '#fff', fontWeight: '800', fontSize: 16 },
  rowBody: { flex: 1 },
  rowTxt: { fontSize: 17, color: C.ink, textAlign: 'right', writingDirection: 'rtl' },
  rowTxtDone: { textDecorationLine: 'line-through', color: C.muted },
  meta: { flexDirection: 'row-reverse', alignItems: 'center', flexWrap: 'wrap', gap: 5, marginTop: 3 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  metaTxt: { fontSize: 12, color: C.muted },
  del: { fontSize: 18, opacity: 0.7 },
  clear: { alignSelf: 'center', marginTop: 16, backgroundColor: C.peachSoft, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999 },
  clearTxt: { color: '#B5654C', fontSize: 14 },
});
