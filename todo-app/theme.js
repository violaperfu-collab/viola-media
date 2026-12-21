import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// كل ثيم: ألوانه + أيقونات الأركان. sage = اللون الأساسي، blue/gold/peach = ألوان الأزرار الجانبية.
const light = (o) => ({
  paperBorder: '#FFFFFF', surface: '#FFFFFF', gold: '#E9C46A', danger: '#D66', shadow: '#BBA9A0', ...o,
});
const dark = (o) => ({ gold: '#E9C46A', danger: '#F08A8A', shadow: '#000000', ...o });

export const THEMES = [
  {
    id: 'paper', name: 'ورقة باستيل', dark: false, deco: ['📎', '📋', '☕', '🪴'],
    palette: light({
      bg: '#F7EFE8', paper: '#FFFDFB', line: '#D9D4DE', ink: '#2B2B33', sage: '#7FA08C', sageSoft: '#DCE8E0',
      peach: '#F2B8A4', peachSoft: '#FBE4DB', peachInk: '#B5654C', blue: '#8FA7C4', muted: '#9A95A3',
    }),
  },
  {
    id: 'ocean', name: 'محيط', dark: false, deco: ['🐚', '🌊', '⚓', '🐠'],
    palette: light({
      bg: '#E3F0F4', paper: '#FAFEFF', line: '#CDDFE5', ink: '#1F3A4A', sage: '#4F9DB5', sageSoft: '#D6EAF0',
      peach: '#F2A28C', peachSoft: '#FCE3DB', peachInk: '#B5503A', blue: '#6F8FD0', muted: '#8097A3', shadow: '#9FBCC7',
    }),
  },
  {
    id: 'lavender', name: 'لافندر', dark: false, deco: ['🔮', '💜', '✨', '🦋'],
    palette: light({
      bg: '#EEE8F6', paper: '#FDFBFF', line: '#DAD2E8', ink: '#2E2A3F', sage: '#8E7CC3', sageSoft: '#E5DEF3',
      peach: '#F0A7C1', peachSoft: '#FBE1EB', peachInk: '#B04A72', blue: '#7C9BD6', muted: '#9A93AD', shadow: '#B9AED0',
    }),
  },
  {
    id: 'rose', name: 'وردي', dark: false, deco: ['🌸', '💌', '🎀', '🌷'],
    palette: light({
      bg: '#FBE9ED', paper: '#FFFBFC', line: '#EBD3D9', ink: '#3A2A30', sage: '#D9788F', sageSoft: '#F8DDE4',
      peach: '#F2B880', peachSoft: '#FCE8D3', peachInk: '#A8642A', blue: '#9AA6D8', muted: '#A8939A', shadow: '#D8AEB8',
    }),
  },
  {
    id: 'forest', name: 'غابة', dark: false, deco: ['🍃', '🌲', '🦋', '🍄'],
    palette: light({
      bg: '#E7EEE2', paper: '#FBFDF9', line: '#D2DDCB', ink: '#25332A', sage: '#5E8C61', sageSoft: '#DAEAD6',
      peach: '#E3A57A', peachSoft: '#F8E4D3', peachInk: '#9A5A2C', blue: '#7DA0B8', muted: '#8A9A8B', shadow: '#A9BBA3',
    }),
  },
  {
    id: 'coffee', name: 'قهوة', dark: false, deco: ['☕', '🥐', '📖', '🕯️'],
    palette: light({
      bg: '#EEE4DA', paper: '#FFFBF6', line: '#E0D0C2', ink: '#3B2D25', sage: '#9C6B4E', sageSoft: '#EDDDCF',
      peach: '#D99A6C', peachSoft: '#F7E2D2', peachInk: '#8F4F25', blue: '#8D9DB0', muted: '#9E8F84', shadow: '#BFA48F',
    }),
  },
  {
    id: 'night', name: 'ليلي', dark: true, deco: ['⭐', '🌙', '📋', '✨'],
    palette: dark({
      bg: '#16161C', paper: '#22222B', paperBorder: '#2E2E39', surface: '#2D2D38', line: '#3C3C4A', ink: '#EEEAF3',
      sage: '#7FA08C', sageSoft: '#2C3832', peach: '#E8A892', peachSoft: '#46302A', peachInk: '#F0B8A4', blue: '#8FA7C4', muted: '#A09BAD',
    }),
  },
  {
    id: 'midnight', name: 'منتصف الليل', dark: true, deco: ['🌌', '⭐', '🚀', '🌙'],
    palette: dark({
      bg: '#0E1320', paper: '#172033', paperBorder: '#243049', surface: '#202C45', line: '#33405C', ink: '#E6ECF7',
      sage: '#5B8DEF', sageSoft: '#1E2B49', peach: '#F2A07B', peachSoft: '#46301F', peachInk: '#F4B596', blue: '#7BB0E8', muted: '#97A3BC',
    }),
  },
  {
    id: 'amoled', name: 'أسود', dark: true, deco: ['✦', '🌙', '✧', '⚫'],
    palette: dark({
      bg: '#000000', paper: '#0B0B0E', paperBorder: '#1C1C22', surface: '#1A1A20', line: '#2A2A33', ink: '#F2F2F5',
      sage: '#6FB38F', sageSoft: '#16231D', peach: '#E8A892', peachSoft: '#2F1E19', peachInk: '#F0B8A4', blue: '#8FA7C4', muted: '#8E8A99',
    }),
  },
];
export const AUTO = { id: 'auto', name: 'تلقائي' };

const byId = (id) => THEMES.find((t) => t.id === id);
const Ctx = createContext({ C: THEMES[0].palette, dark: false, themeId: 'paper', theme: THEMES[0], setTheme: () => {} });
const KEY = 'todo-theme-v2';
const OLD_KEY = 'todo-theme-v1';

export function ThemeProvider({ children }) {
  const sys = useColorScheme();
  const [themeId, setThemeId] = useState('paper'); // أي id أو 'auto'
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then(async (v) => {
        if (v) return setThemeId(v);
        const old = await AsyncStorage.getItem(OLD_KEY); // النسخة القديمة: light/dark/auto
        if (old) setThemeId(old === 'dark' ? 'night' : old === 'auto' ? 'auto' : 'paper');
      })
      .catch(() => {});
  }, []);
  const setTheme = (id) => {
    setThemeId(id);
    AsyncStorage.setItem(KEY, id).catch(() => {});
  };
  const value = useMemo(() => {
    const theme = themeId === 'auto' ? (sys === 'dark' ? byId('night') : byId('paper')) : byId(themeId) || byId('paper');
    return { C: theme.palette, dark: theme.dark, themeId, theme, setTheme };
  }, [themeId, sys]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useTheme = () => useContext(Ctx);
export function useStyles(make) {
  const { C } = useTheme();
  return useMemo(() => make(C), [C]);
}
