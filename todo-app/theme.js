import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const LIGHT = {
  bg: '#F7EFE8', paper: '#FFFDFB', paperBorder: '#FFFFFF', surface: '#FFFFFF', line: '#D9D4DE', ink: '#2B2B33',
  sage: '#7FA08C', sageSoft: '#DCE8E0', peach: '#F2B8A4', peachSoft: '#FBE4DB', peachInk: '#B5654C',
  blue: '#8FA7C4', gold: '#E9C46A', muted: '#9A95A3', danger: '#D66', shadow: '#C9B8AA',
};
export const DARK = {
  bg: '#16161C', paper: '#22222B', paperBorder: '#2E2E39', surface: '#2D2D38', line: '#3C3C4A', ink: '#EEEAF3',
  sage: '#7FA08C', sageSoft: '#2C3832', peach: '#E8A892', peachSoft: '#46302A', peachInk: '#F0B8A4',
  blue: '#8FA7C4', gold: '#E9C46A', muted: '#A09BAD', danger: '#F08A8A', shadow: '#000000',
};

const Ctx = createContext({ C: LIGHT, dark: false, mode: 'light', setMode: () => {} });
const KEY = 'todo-theme-v1';

export function ThemeProvider({ children }) {
  const sys = useColorScheme();
  const [mode, setModeState] = useState('light'); // light | dark | auto
  useEffect(() => {
    AsyncStorage.getItem(KEY).then((v) => v && setModeState(v)).catch(() => {});
  }, []);
  const setMode = (m) => {
    setModeState(m);
    AsyncStorage.setItem(KEY, m).catch(() => {});
  };
  const dark = mode === 'dark' || (mode === 'auto' && sys === 'dark');
  const value = useMemo(() => ({ C: dark ? DARK : LIGHT, dark, mode, setMode }), [dark, mode]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useTheme = () => useContext(Ctx);
export function useStyles(make) {
  const { C } = useTheme();
  return useMemo(() => make(C), [C]);
}
