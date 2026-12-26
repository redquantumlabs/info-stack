import React, { createContext, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { AppTheme, darkTheme, lightTheme } from '../constants/theme';
import { useInfoStackStore } from '../store/useInfoStackStore';
import { ThemeMode } from '../types';

interface ThemeContextValue {
  theme: AppTheme;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: lightTheme,
  themeMode: 'system',
  setThemeMode: async () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const themeMode = useInfoStackStore(state => state.settings.themeMode);
  const updateSetting = useInfoStackStore(state => state.updateSetting);

  const value = useMemo<ThemeContextValue>(() => {
    const useDark =
      themeMode === 'dark' ||
      (themeMode === 'system' && systemScheme === 'dark');
    return {
      theme: useDark ? darkTheme : lightTheme,
      themeMode,
      setThemeMode: (mode: ThemeMode) => updateSetting('themeMode', mode),
    };
  }, [themeMode, systemScheme, updateSetting]);

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
