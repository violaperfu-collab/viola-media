import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useStyles } from './theme';

const ar = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);

// 'HH:MM' (24 ساعة) -> '٣:٣٠ م'
export function fmtTime(t) {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return `${ar(h % 12 || 12)}:${ar(String(m).padStart(2, '0'))} ${h >= 12 ? 'م' : 'ص'}`;
}

const PRESETS = [['٩ ص', '09:00'], ['١٢ ظ', '12:00'], ['٣ م', '15:00'], ['٦ م', '18:00'], ['٩ م', '21:00']];

export default function TimePicker({ value, onChange }) {
  const t = useStyles(make);
  const [h24, m] = value.split(':').map(Number);
  const pm = h24 >= 12;
  const h12 = h24 % 12 || 12;
  const set = (nh12, nm, npm) =>
    onChange(`${String((nh12 % 12) + (npm ? 12 : 0)).padStart(2, '0')}:${String(nm).padStart(2, '0')}`);

  const Stepper = ({ label, text, onMinus, onPlus }) => (
    <View style={t.col}>
      <Text style={t.lbl}>{label}</Text>
      <View style={t.step}>
        <Pressable onPress={onPlus} style={t.btn}><Text style={t.btnTxt}>＋</Text></Pressable>
        <Text style={t.val}>{text}</Text>
        <Pressable onPress={onMinus} style={t.btn}><Text style={t.btnTxt}>－</Text></Pressable>
      </View>
    </View>
  );

  return (
    <View style={t.box}>
      <View style={t.presets}>
        {PRESETS.map(([l, v]) => (
          <Pressable key={v} onPress={() => onChange(v)} style={[t.chip, value === v && t.chipOn]}>
            <Text style={[t.chipTxt, value === v && { color: '#fff' }]}>{l}</Text>
          </Pressable>
        ))}
      </View>
      <View style={t.row}>
        <Stepper label="الساعة" text={ar(h12)}
          onPlus={() => set((h12 % 12) + 1, m, pm)} onMinus={() => set(((h12 + 10) % 12) + 1, m, pm)} />
        <Text style={t.colon}>:</Text>
        <Stepper label="الدقيقة" text={ar(String(m).padStart(2, '0'))}
          onPlus={() => set(h12, (m + 5) % 60, pm)} onMinus={() => set(h12, (m + 55) % 60, pm)} />
        <View style={t.col}>
          <Text style={t.lbl}>الفترة</Text>
          <View style={{ gap: 6 }}>
            {[['ص', false], ['م', true]].map(([l, v]) => (
              <Pressable key={l} onPress={() => set(h12, m, v)} style={[t.chip, pm === v && t.chipOn]}>
                <Text style={[t.chipTxt, pm === v && { color: '#fff' }]}>{l}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

const make = (C) => StyleSheet.create({
  box: { backgroundColor: C.surface, borderRadius: 16, padding: 10, gap: 10 },
  presets: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  row: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 14 },
  col: { alignItems: 'center', gap: 4 },
  lbl: { fontSize: 12, color: C.muted },
  step: { alignItems: 'center', gap: 4 },
  btn: { width: 36, height: 30, borderRadius: 10, backgroundColor: C.sageSoft, alignItems: 'center', justifyContent: 'center' },
  btnTxt: { fontSize: 16, color: C.ink },
  val: { fontSize: 24, fontWeight: '700', color: C.ink, minWidth: 40, textAlign: 'center' },
  colon: { fontSize: 24, fontWeight: '700', marginTop: 16, color: C.ink },
  chip: { borderWidth: 1, borderColor: C.line, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, backgroundColor: C.surface, alignItems: 'center' },
  chipOn: { backgroundColor: C.sage, borderColor: C.sage },
  chipTxt: { fontSize: 13, color: C.ink },
});
