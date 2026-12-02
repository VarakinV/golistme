'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

type Theme = 'light' | 'dark';

type ThemeValue = {
  theme: Theme;
  setTheme: (theme: string) => void;
  resolvedTheme: Theme;
  systemTheme: Theme;
};

const ThemeContext = createContext<ThemeValue>({
  theme: 'light',
  setTheme: () => undefined,
  resolvedTheme: 'light',
  systemTheme: 'light',
});

function applyTheme(theme: Theme) {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', theme === 'dark');
  document.documentElement.style.colorScheme = theme;
}

export function AdminThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>('light');

  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem('theme');
    } catch {}
    const initial: Theme = stored === 'dark' ? 'dark' : 'light';
    setThemeState(initial);
    applyTheme(initial);
  }, []);

  const setTheme = useCallback((value: string) => {
    const next: Theme = value === 'dark' ? 'dark' : 'light';
    setThemeState(next);
    applyTheme(next);
    try {
      localStorage.setItem('theme', next);
    } catch {}
  }, []);

  const value = useMemo(
    () => ({
      theme,
      setTheme,
      resolvedTheme: theme,
      systemTheme: theme,
    }),
    [theme, setTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
