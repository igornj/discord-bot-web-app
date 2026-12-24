export type ThemeMode = 'light' | 'dark';
export type ThemePreference = ThemeMode | 'system';

export const THEME_STORAGE_KEY = 'upper-moments-theme';
export const THEME_MEDIA_QUERY = '(prefers-color-scheme: dark)';

export const THEME_COLORS: Record<ThemeMode, string> = {
  light: '#F5F5F7',
  dark: '#0F0F11',
};

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system';
}

export function resolveTheme(preference: ThemePreference, systemTheme: ThemeMode): ThemeMode {
  return preference === 'system' ? systemTheme : preference;
}

export function themeColorFor(theme: ThemeMode): string {
  return THEME_COLORS[theme];
}

export function getSystemTheme(): ThemeMode {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'light';
  return window.matchMedia(THEME_MEDIA_QUERY).matches ? 'dark' : 'light';
}

export function readStoredPreference(): ThemePreference {
  if (typeof window === 'undefined') return 'system';
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return raw === 'light' || raw === 'dark' ? raw : 'system';
  } catch {
    return 'system';
  }
}

export function writeStoredPreference(preference: ThemePreference): void {
  if (typeof window === 'undefined') return;
  try {
    if (preference === 'system') {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
    } else {
      window.localStorage.setItem(THEME_STORAGE_KEY, preference);
    }
  } catch {
    // Armazenamento indisponível (modo privado restritivo): o tema continua valendo na sessão.
  }
}

export function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
}

export function updateThemeColorMeta(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const color = themeColorFor(theme);
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
    meta.setAttribute('content', color);
    meta.removeAttribute('media');
  });
}

/**
 * Executado antes do primeiro paint para evitar flash do tema errado.
 * Mantido como string para ser injetado como script inline no <head>.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var k=${JSON.stringify(
  THEME_STORAGE_KEY,
)};var stored=localStorage.getItem(k);var theme=(stored==='light'||stored==='dark')?stored:((window.matchMedia&&window.matchMedia(${JSON.stringify(
  THEME_MEDIA_QUERY,
)}).matches)?'dark':'light');var root=document.documentElement;root.dataset.theme=theme;root.style.colorScheme=theme;}catch(e){document.documentElement.dataset.theme='light';}})();`;
