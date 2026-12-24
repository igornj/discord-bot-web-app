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

import {
  THEME_MEDIA_QUERY,
  THEME_STORAGE_KEY,
  applyThemeToDocument,
  getSystemTheme,
  readStoredPreference,
  resolveTheme,
  updateThemeColorMeta,
  writeStoredPreference,
  type ThemeMode,
  type ThemePreference,
} from '@/lib/theme/theme';

export interface ThemeContextValue {
  preference: ThemePreference;
  theme: ThemeMode;
  setPreference: (preference: ThemePreference) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  // No servidor e no primeiro render do cliente assumimos o tema claro; o script
  // inline já aplicou o tema correto no <html> antes da hidratação.
  const [preference, setPreferenceState] = useState<ThemePreference>('system');
  const [systemTheme, setSystemTheme] = useState<ThemeMode>('light');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setPreferenceState(readStoredPreference());
    setSystemTheme(getSystemTheme());
    setMounted(true);

    if (typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia(THEME_MEDIA_QUERY);
    const handleChange = (event: MediaQueryListEvent) => {
      setSystemTheme(event.matches ? 'dark' : 'light');
    };

    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', handleChange);
      return () => media.removeEventListener('change', handleChange);
    }
    // Compatibilidade com Safari antigo.
    media.addListener(handleChange);
    return () => media.removeListener(handleChange);
  }, []);

  useEffect(() => {
    function handleStorage(event: StorageEvent) {
      if (event.key === null || event.key === THEME_STORAGE_KEY) {
        setPreferenceState(readStoredPreference());
      }
    }
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const theme = mounted ? resolveTheme(preference, systemTheme) : 'light';

  useEffect(() => {
    if (!mounted) return;
    applyThemeToDocument(theme);
    updateThemeColorMeta(theme);
  }, [mounted, theme]);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    writeStoredPreference(next);
    if (next !== 'system') {
      applyThemeToDocument(next);
      updateThemeColorMeta(next);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    const current = mounted ? resolveTheme(preference, systemTheme) : 'light';
    setPreference(current === 'dark' ? 'light' : 'dark');
  }, [mounted, preference, systemTheme, setPreference]);

  const value = useMemo<ThemeContextValue>(
    () => ({ preference, theme, setPreference, toggleTheme }),
    [preference, theme, setPreference, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme precisa estar dentro de <ThemeProvider>.');
  }
  return context;
}
