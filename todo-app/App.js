import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  I18nManager,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  Text,
  TextInput,
  View,
  Alert,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Calendar from './Calendar';
import TimePicker, { fmtTime } from './TimePicker';
import Ring from './Ring';
import WeekStrip from './WeekStrip';
import { ThemeProvider, useTheme, useStyles, THEMES, AUTO } from './theme';
import { makeStyles } from './styles';
import {
  PRIORITIES, ar, startOfDay, addDays, shiftDay, weekStartOf, DAY_NAMES, DAY_ORDER, normRep, nextOccurrence,
  repeatLabel, dueLabel, dateText, occursOn, streakOf, timeKey,
} from './utils';
import { ensurePermission, scheduleAll } from './notify';
import { dueMs, shiftRemind, hmOf } from './reminder';
import { connectSync } from './sync';
import { fbEnabled, watchAuth, logIn, signUp, logOut, authMessage } from './firebaseSync';

// التخطيط ثابت (row-reverse) عشان يطلع عربي صح على أي جهاز
I18nManager.allowRTL(false);
I18nManager.forceRTL(false);

const STORAGE_KEY = 'todo-tasks-v1';

class Boundary extends React.Component {
  state = { err: null };
  static getDerivedStateFromError(err) { return { err }; }
  render() {
    if (this.state.err) {
      return (
        <View style={{ flex: 1, padding: 24, paddingTop: 60, backgroundColor: '#fff' }}>
          <Text style={{ fontSize: 18, fontWeight: '700', marginBottom: 10 }}>حصل خطأ في التطبيق</Text>
          <Text selectable style={{ fontSize: 13 }}>{String(this.state.err?.stack || this.state.err)}</Text>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <Boundary>
      <ThemeProvider>
        <Main />
      </ThemeProvider>
    </Boundary>
  );
}

function Main() {
  const { C, dark, themeId, theme, setTheme } = useTheme();
  const [showThemes, setShowThemes] = useState(false);
  const s = useStyles(makeStyles);
  const [tab, setTab] = useState('today'); // today | week | all
  const [selDay, setSelDay] = useState(addDays(1));
  const [showOpts, setShowOpts] = useState(false);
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

  const defDue = () => (tab === 'today' ? addDays(0) : tab === 'week' ? selDay : null);
  useEffect(() => { if (!editingId && !text) setDue(defDue()); }, [tab, selDay]);

  const resetForm = () => {
    setText(''); setNotes(''); setPriority('low'); setDue(defDue()); setTime(null); setShowOpts(false);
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
      const consecutive = t.lastDue != null && nextOccurrence(t.repeat, t.lastDue) === t.due;
      n = {
        ...t, done: false, due: nd, remind: shiftRemind(t, nd),
        lastDue: t.due, streak: consecutive ? (t.streak || 0) + 1 : 1, lastDoneAt: Date.now(), doneCount: (t.doneCount || 0) + 1,
      };
    } else n = { ...t, done: !t.done, doneAt: !t.done ? Date.now() : null };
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

  const today = addDays(0);
  const byTime = (a, b) => (timeKey(a) < timeKey(b) ? -1 : timeKey(a) > timeKey(b) ? 1 : 0);
  const stampToday = (t) => {
    const ts = t.done ? t.doneAt : t.lastDoneAt;
    return !!ts && startOfDay(ts).getTime() === today;
  };
  const doneToday = tasks.filter(stampToday).length;
  const overdue = tasks.filter((t) => !t.done && t.due != null && t.due < today).sort((a, b) => dueMs(a) - dueMs(b));
  const todayList = tasks.filter((t) => t.due === today).sort((a, b) => (a.done - b.done) || byTime(a, b));
  const timedToday = todayList.filter((t) => t.time);
  const allDayToday = todayList.filter((t) => !t.time);
  const finishedRepeats = tasks.filter(
    (t) => normRep(t.repeat) && t.lastDoneAt && startOfDay(t.lastDoneAt).getTime() === today && t.due !== today
  );
  const remainingToday = overdue.length + todayList.filter((t) => !t.done).length;
  const totalToday = doneToday + remainingToday;
  const bestStreak = Math.max(0, ...tasks.map(streakOf));
  const doneCount = tasks.filter((t) => t.done).length;

  const weekStart = weekStartOf(selDay);
  const weekCounts = {};
  for (let k = 0; k < 7; k++) {
    const d = shiftDay(weekStart, k);
    weekCounts[d] = tasks.filter((t) => !t.done && occursOn(t, d)).length;
  }
  const dayList = tasks.filter((t) => occursOn(t, selDay)).sort((a, b) => (a.done - b.done) || byTime(a, b));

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
            {!editing && (
              <Pressable style={s.optsToggle} onPress={() => setShowOpts((v) => !v)}>
                <Text style={s.optsTxt}>{showOpts ? '▲ إخفاء الخيارات' : '⚙️ خيارات (ساعة، تنبيه، تكرار...)'}</Text>
                <Text style={s.hint}>{due ? '📅 ' + (dueLabel(due).late ? dateText(due) : dueLabel(due).text) : 'بدون موعد'}</Text>
              </Pressable>
            )}
            {(showOpts || editing) && (<>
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
            </>)}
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

  const renderRow = (t, o = {}) => {
    const dl = dueLabel(t.due);
    const pr = PRIORITIES.find((p) => p.key === t.priority) || PRIORITIES[2];
    const rep = normRep(t.repeat);
    const streak = streakOf(t);
    const checked = t.done || o.finished;
    const metaItems = [<Text key="p" style={s.metaTxt}>{pr.label}</Text>];
    if (rep) metaItems.push(<Text key="r" style={s.metaTxt}>🔁 {repeatLabel(rep)}</Text>);
    if (dl && !o.hideDue) {
      metaItems.push(
        <Text key="d" style={[s.metaTxt, dl.late && !t.done && { color: C.danger }]}>{dl.late ? dateText(t.due) : dl.text}</Text>
      );
    }
    if (t.time && !o.timeline) metaItems.push(<Text key="t" style={s.metaTxt}>{fmtTime(t.time)}</Text>);
    if (t.remind) metaItems.push(<Text key="b" style={s.metaTxt}>🔔</Text>);
    if (t.notes) metaItems.push(<Text key="n" style={s.metaTxt}>📝</Text>);
    if (streak >= 2) metaItems.push(<Text key="f" style={s.fire}>🔥 {ar(streak)}</Text>);
    const rowEl = (
      <View>
        <View style={[s.row, o.projected && { opacity: 0.6 }]}>
          <Pressable
            onPress={() => (o.projected || o.finished ? startEdit(t) : toggle(t.id))}
            style={[s.box, checked && s.boxDone]}
          >
            {checked && <Text style={s.tick}>✓</Text>}
          </Pressable>
          <Pressable style={s.rowBody} onPress={() => startEdit(t)}>
            <Text style={[s.rowTxt, checked && s.rowTxtDone]}>{t.title}</Text>
            <View style={s.meta}>
              <View style={[s.dot, { backgroundColor: pr.color }]} />
              {metaItems.flatMap((it, k) => (k ? [<Text key={'sep' + k} style={s.metaTxt}>•</Text>, it] : [it]))}
            </View>
          </Pressable>
          {!o.finished && (
            <Pressable onPress={() => { setSnoozeId(snoozeId === t.id ? null : t.id); setSnoozeCal(false); }} hitSlop={10}>
              <Text style={s.del}>⏰</Text>
            </Pressable>
          )}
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
                  <Text style={[s.chipTxt, { color: C.peachInk }]}>⏹ إيقاف التكرار</Text>
                </Pressable>
              )}
            </View>
            {snoozeCal && <Calendar value={t.due} onPick={(ts) => snooze(t.id, ts)} />}
          </View>
        )}
      </View>
    );
    if (!o.timeline) return <View key={t.id}>{rowEl}</View>;
    return (
      <View key={t.id} style={s.tl}>
        <View style={s.tlTime}><Text style={s.tlTimeTxt}>{fmtTime(t.time)}</Text></View>
        <View style={s.tlLine}><View style={s.tlBar} /><View style={s.tlDot} /></View>
        <View style={s.tlBody}>{rowEl}</View>
      </View>
    );
  };

  if (fbUser === undefined) return <SafeAreaView style={s.root} />;
  if (fbEnabled && fbUser === null) return <Login />;


  return (
    <SafeAreaView style={s.root}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Text style={[s.deco, { top: 14, right: 18 }]}>{theme.deco[0]}</Text>
      <Text style={[s.deco, { top: 12, left: 18 }]}>{theme.deco[1]}</Text>
      <Text style={[s.deco, { bottom: 10, left: 16 }]}>{theme.deco[2]}</Text>
      <Text style={[s.deco, { bottom: 10, right: 16 }]}>{theme.deco[3]}</Text>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={s.paper}>
          {editing ? detail : (
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
              <View style={s.header}>
                <View style={{ width: 40 }} />
                <Text style={s.title}>قائمة المهام</Text>
                <Pressable style={s.themeBtn} onPress={() => setShowThemes((v) => !v)}>
                  <Text style={s.themeTxt}>🎨</Text>
                </Pressable>
              </View>
              {showThemes && (
                <View style={s.themes}>
                  {[...THEMES, { ...AUTO, palette: C }].map((t) => (
                    <Pressable
                      key={t.id}
                      onPress={() => { setTheme(t.id); setShowThemes(false); }}
                      style={[s.themeCard, { backgroundColor: t.palette.paper, borderColor: themeId === t.id ? t.palette.sage : t.palette.line }, themeId === t.id && s.themeCardOn]}
                    >
                      <View style={s.swatches}>
                        {[t.palette.sage, t.palette.peach, t.palette.blue, t.palette.gold].map((c, k) => (
                          <View key={k} style={[s.swatch, { backgroundColor: c }]} />
                        ))}
                      </View>
                      <Text style={[s.themeName, { color: t.palette.ink }]}>{t.id === 'auto' ? '🌓 ' : ''}{t.name}</Text>
                    </Pressable>
                  ))}
                </View>
              )}
              <Text style={s.sub}>
                {(sync === 'synced' ? '☁️ متزامنة' : sync === 'slow' ? '⏳ بتتزامن...' : sync === 'error' ? '⚠️ المزامنة واقفة' : '') ||
                  new Date().toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' })}
              </Text>

              <View style={s.stats}>
                <Ring progress={totalToday ? doneToday / totalToday : 0} label={ar(totalToday ? Math.round((doneToday / totalToday) * 100) : 0) + '٪'} />
                <View style={s.statsBody}>
                  <Text style={s.statsMain}>
                    {totalToday === 0 ? 'مفيش مهام النهارده' : remainingToday === 0 ? '🎉 خلّصت كل مهام النهارده' : `${ar(doneToday)} من ${ar(totalToday)} خلصت النهارده`}
                  </Text>
                  <Text style={s.statsSub}>
                    {bestStreak >= 2 ? `🔥 أطول سلسلة التزام: ${ar(bestStreak)} مرات متتالية` : 'خلّص مهمة متكررة كل مرة وابدأ سلسلة 🔥'}
                  </Text>
                </View>
              </View>

              {formBox}

              <View style={s.tabs}>
                {[['today', 'النهارده'], ['week', 'القادمة'], ['all', 'الكل']].map(([k, l]) => (
                  <Pressable key={k} style={[s.tab, tab === k && s.tabOn]} onPress={() => { setTab(k); setSnoozeId(null); }}>
                    <Text style={[s.tabTxt, tab === k && s.tabTxtOn]}>{l}</Text>
                  </Pressable>
                ))}
              </View>

              {tab === 'today' && (
                <>
                  {overdue.length > 0 && (
                    <>
                      <Text style={[s.section, s.sectionLate]}>⚠️ متأخرة ({ar(overdue.length)})</Text>
                      {overdue.map((t) => renderRow(t))}
                    </>
                  )}
                  {timedToday.length > 0 && (
                    <>
                      <Text style={s.section}>🕘 جدول النهارده</Text>
                      {timedToday.map((t) => renderRow(t, { timeline: true, hideDue: true }))}
                    </>
                  )}
                  {allDayToday.length > 0 && (
                    <>
                      <Text style={s.section}>📌 طول اليوم</Text>
                      {allDayToday.map((t) => renderRow(t, { hideDue: true }))}
                    </>
                  )}
                  {finishedRepeats.length > 0 && (
                    <>
                      <Text style={s.section}>✓ خلصتها النهارده</Text>
                      {finishedRepeats.map((t) => renderRow(t, { finished: true }))}
                    </>
                  )}
                  {overdue.length + todayList.length + finishedRepeats.length === 0 && (
                    <Text style={s.empty}>مفيش مهام النهارده 🎉{'\n'}ضيف مهمة من فوق</Text>
                  )}
                </>
              )}

              {tab === 'week' && (
                <>
                  <WeekStrip
                    weekStart={weekStart}
                    selected={selDay}
                    counts={weekCounts}
                    onSelect={(d) => { setSelDay(d); setSnoozeId(null); }}
                    onShift={(n) => setSelDay(shiftDay(selDay, n * 7))}
                  />
                  <Text style={s.section}>
                    {dueLabel(selDay)?.text === 'النهارده' ? 'النهارده' : dueLabel(selDay)?.text === 'بكرة' ? 'بكرة' : DAY_NAMES[new Date(selDay).getDay()] + ' ' + dateText(selDay)}
                  </Text>
                  {dayList.map((t) => renderRow(t, { hideDue: true, projected: t.due !== selDay }))}
                  {dayList.length === 0 && <Text style={s.empty}>مفيش مهام في اليوم ده</Text>}
                </>
              )}

              {tab === 'all' && (
                <>
                  {sorted.map((t) => renderRow(t))}
                  {sorted.length === 0 && <Text style={s.empty}>لسه مفيش مهام ✨</Text>}
                  {doneCount > 0 && (
                    <Pressable onPress={clearDone} style={s.clear}>
                      <Text style={s.clearTxt}>مسح المهام المنتهية</Text>
                    </Pressable>
                  )}
                </>
              )}

              {fbUser && (
                <Pressable onPress={() => { setTasks([]); logOut(); }} style={s.logout}>
                  <Text style={s.logoutTxt}>تسجيل خروج ({fbUser.email})</Text>
                </Pressable>
              )}
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Login() {
  const { C, dark } = useTheme();
  const s = useStyles(makeStyles);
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
      <StatusBar style={dark ? 'light' : 'dark'} />
      <View style={[s.paper, { justifyContent: 'center', marginBottom: 60 }]}>
        <Text style={s.title}>قائمة المهام</Text>
        <Text style={s.sub}>{mode === 'in' ? 'سجّل دخول عشان مهامك تتزامن على كل أجهزتك' : 'اعمل حساب جديد'}</Text>
        <TextInput style={[s.input, { flex: 0, marginBottom: 10 }]} value={email} onChangeText={setEmail} placeholder="الإيميل"
          placeholderTextColor={C.muted} autoCapitalize="none" keyboardType="email-address" textAlign="right" />
        <TextInput style={[s.input, { flex: 0 }]} value={pass} onChangeText={setPass} placeholder="كلمة السر" placeholderTextColor={C.muted}
          secureTextEntry textAlign="right" onSubmitEditing={go} />
        {!!err && <Text style={{ color: C.danger, textAlign: 'center', marginTop: 10 }}>{err}</Text>}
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
