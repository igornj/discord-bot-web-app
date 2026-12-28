'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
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

const THEME_CHANGE_EVENT = 'upper-moments-theme-change';

export interface ThemeContextValue {
  preference: ThemePreference;
  theme: ThemeMode;
  setPreference: (preference: ThemePreference) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function subscribePreference(onStoreChange: () => void): () => void {
  function handleStorage(event: StorageEvent) {
    if (event.key === null || event.key === THEME_STORAGE_KEY) {
      onStoreChange();
    }
  }
  window.addEventListener('storage', handleStorage);
  window.addEventListener(THEME_CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener(THEME_CHANGE_EVENT, onStoreChange);
  };
}

function subscribeSystem(onStoreChange: () => void): () => void {
  if (typeof window.matchMedia !== 'function') return () => undefined;
  const media = window.matchMedia(THEME_MEDIA_QUERY);
  if (typeof media.addEventListener === 'function') {
    media.addEventListener('change', onStoreChange);
    return () => media.removeEventListener('change', onStoreChange);
  }
  // Compatibilidade com Safari antigo.
  media.addListener(onStoreChange);
  return () => media.removeListener(onStoreChange);
}

function getServerPreference(): ThemePreference {
  return 'system';
}

function getServerSystemTheme(): ThemeMode {
  return 'light';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  // O script inline no <head> já aplicou o tema correto no <html> antes da
  // hidratação; no servidor (e durante a hidratação) usamos o tema claro.
  const preference = useSyncExternalStore(
    subscribePreference,
    readStoredPreference,
    getServerPreference,
  );
  const systemTheme = useSyncExternalStore(
    subscribeSystem,
    getSystemTheme,
    getServerSystemTheme,
  );
  const theme = resolveTheme(preference, systemTheme);

  useEffect(() => {
    applyThemeToDocument(theme);
    updateThemeColorMeta(theme);
  }, [theme]);

  const setPreference = useCallback((next: ThemePreference) => {
    writeStoredPreference(next);
    window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
  }, []);

  const toggleTheme = useCallback(() => {
    setPreference(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setPreference]);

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
