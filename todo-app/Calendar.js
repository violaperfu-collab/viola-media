import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useStyles } from './theme';

export const MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
// الأسبوع بيبدأ من السبت
const DAYS = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'];

const sod = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); };

export default function Calendar({ value, onPick }) {
  const c = useStyles(make);
  const base = value ? new Date(value) : new Date();
  const [y, setY] = useState(base.getFullYear());
  const [m, setM] = useState(base.getMonth());
  const today = sod(new Date());

  const move = (n) => {
    const d = new Date(y, m + n, 1);
    setY(d.getFullYear());
    setM(d.getMonth());
  };

  const offset = (new Date(y, m, 1).getDay() + 1) % 7;
  const count = new Date(y, m + 1, 0).getDate();
  const cells = [...Array(offset).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  return (
    <View style={c.box}>
      <View style={c.head}>
        <Pressable onPress={() => move(-1)} style={c.nav}><Text style={c.navTxt}>›</Text></Pressable>
        <Text style={c.month}>{MONTHS[m]} {y}</Text>
        <Pressable onPress={() => move(1)} style={c.nav}><Text style={c.navTxt}>‹</Text></Pressable>
      </View>
      <View style={c.row}>
        {DAYS.map((d) => <Text key={d} style={c.dow}>{d}</Text>)}
      </View>
      {weeks.map((w, wi) => (
        <View key={wi} style={c.row}>
          {w.map((d, di) => {
            if (!d) return <View key={di} style={c.cell} />;
            const ts = sod(new Date(y, m, d));
            const sel = value === ts;
            return (
              <Pressable key={di} style={c.cell} onPress={() => onPick(ts)}>
                <View style={[c.day, ts === today && c.today, sel && c.sel]}>
                  <Text style={[c.dayTxt, sel && { color: '#fff' }]}>{d}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const make = (C) => StyleSheet.create({
  box: { backgroundColor: C.surface, borderRadius: 16, padding: 10 },
  head: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  nav: { width: 36, height: 32, alignItems: 'center', justifyContent: 'center' },
  navTxt: { fontSize: 24, color: C.sage, lineHeight: 26 },
  month: { fontSize: 16, fontWeight: '700', color: C.ink },
  row: { flexDirection: 'row-reverse' },
  dow: { flex: 1, textAlign: 'center', color: C.muted, fontSize: 12, paddingVertical: 4 },
  cell: { flex: 1, aspectRatio: 1.15, alignItems: 'center', justifyContent: 'center' },
  day: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  today: { borderWidth: 1.5, borderColor: C.gold },
  sel: { backgroundColor: C.sage, borderColor: C.sage },
  dayTxt: { fontSize: 14, color: C.ink },
});
