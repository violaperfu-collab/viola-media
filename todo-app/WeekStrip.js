import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useStyles } from './theme';
import { MONTHS } from './Calendar';
import { DAY_SHORT, ar, shiftDay, startOfDay } from './utils';

export default function WeekStrip({ weekStart, selected, counts, onSelect, onShift }) {
  const st = useStyles(make);
  const today = startOfDay(new Date()).getTime();
  const days = Array.from({ length: 7 }, (_, i) => shiftDay(weekStart, i));
  const sel = new Date(selected);
  return (
    <View style={st.wrap}>
      <View style={st.head}>
        <Pressable onPress={() => onShift(-1)} style={st.nav}><Text style={st.navTxt}>›</Text></Pressable>
        <Text style={st.month}>{MONTHS[sel.getMonth()]} {ar(sel.getFullYear())}</Text>
        <Pressable onPress={() => onShift(1)} style={st.nav}><Text style={st.navTxt}>‹</Text></Pressable>
      </View>
      <View style={st.row}>
        {days.map((d) => {
          const dt = new Date(d);
          const on = d === selected;
          const n = counts[d] || 0;
          return (
            <Pressable key={d} onPress={() => onSelect(d)} style={[st.cell, on && st.cellOn, d === today && !on && st.cellToday]}>
              <Text style={[st.dow, on && st.onTxt]}>{DAY_SHORT[dt.getDay()]}</Text>
              <Text style={[st.num, on && st.onTxt]}>{ar(dt.getDate())}</Text>
              <View style={[st.badge, n > 0 ? (on ? st.badgeOn : st.badgeFull) : null]}>
                {n > 0 && <Text style={[st.badgeTxt, on && { color: '#fff' }]}>{ar(n)}</Text>}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const make = (C) =>
  StyleSheet.create({
    wrap: { backgroundColor: C.surface, borderRadius: 18, padding: 10, gap: 6, marginBottom: 6 },
    head: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' },
    nav: { width: 36, height: 28, alignItems: 'center', justifyContent: 'center' },
    navTxt: { fontSize: 24, color: C.sage, lineHeight: 26 },
    month: { fontSize: 15, fontWeight: '700', color: C.ink },
    row: { flexDirection: 'row-reverse', gap: 4 },
    cell: { flex: 1, alignItems: 'center', paddingVertical: 6, borderRadius: 14, gap: 2 },
    cellOn: { backgroundColor: C.sage },
    cellToday: { borderWidth: 1.5, borderColor: C.gold },
    dow: { fontSize: 12, color: C.muted },
    num: { fontSize: 17, fontWeight: '700', color: C.ink },
    onTxt: { color: '#fff' },
    badge: { minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
    badgeFull: { backgroundColor: C.sageSoft },
    badgeOn: { backgroundColor: 'rgba(255,255,255,0.28)' },
    badgeTxt: { fontSize: 11, fontWeight: '700', color: C.ink },
  });
