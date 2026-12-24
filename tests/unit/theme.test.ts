import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  THEME_COLORS,
  THEME_INIT_SCRIPT,
  THEME_STORAGE_KEY,
  applyThemeToDocument,
  isThemePreference,
  readStoredPreference,
  resolveTheme,
  themeColorFor,
  updateThemeColorMeta,
  writeStoredPreference,
} from '@/lib/theme/theme';

afterEach(() => {
  window.localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
  document.documentElement.style.colorScheme = '';
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.remove());
});

describe('theme', () => {
  it('resolve o tema conforme a preferência e o sistema', () => {
    expect(resolveTheme('system', 'dark')).toBe('dark');
    expect(resolveTheme('system', 'light')).toBe('light');
    expect(resolveTheme('light', 'dark')).toBe('light');
    expect(resolveTheme('dark', 'light')).toBe('dark');
  });

  it('valida preferências conhecidas', () => {
    expect(isThemePreference('system')).toBe(true);
    expect(isThemePreference('light')).toBe(true);
    expect(isThemePreference('dark')).toBe(true);
    expect(isThemePreference('sepia')).toBe(false);
    expect(isThemePreference(null)).toBe(false);
  });

  it('lê preferência salva, ignora valor inválido e não quebra sem armazenamento', () => {
    expect(readStoredPreference()).toBe('system');

    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    expect(readStoredPreference()).toBe('dark');

    window.localStorage.setItem(THEME_STORAGE_KEY, 'invalido');
    expect(readStoredPreference()).toBe('system');

    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage indisponível');
    });
    expect(readStoredPreference()).toBe('system');
    getItem.mockRestore();
  });

  it('grava a preferência e remove a chave quando volta ao sistema', () => {
    writeStoredPreference('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

    writeStoredPreference('light');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');

    writeStoredPreference('system');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
  });

  it('aplica o tema ao documento e atualiza o theme-color', () => {
    const light = document.createElement('meta');
    light.setAttribute('name', 'theme-color');
    light.setAttribute('media', '(prefers-color-scheme: light)');
    light.setAttribute('content', '#F5F5F7');
    const dark = document.createElement('meta');
    dark.setAttribute('name', 'theme-color');
    dark.setAttribute('media', '(prefers-color-scheme: dark)');
    dark.setAttribute('content', '#0F0F11');
    document.head.append(light, dark);

    applyThemeToDocument('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');

    updateThemeColorMeta('dark');
    expect(light.getAttribute('content')).toBe('#0F0F11');
    expect(light.hasAttribute('media')).toBe(false);
    expect(dark.getAttribute('content')).toBe('#0F0F11');

    applyThemeToDocument('light');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(document.documentElement.style.colorScheme).toBe('light');
    expect(themeColorFor('light')).toBe(THEME_COLORS.light);
    expect(themeColorFor('dark')).toBe(THEME_COLORS.dark);
  });

  it('o script anti-flash contém a chave de armazenamento e o tema padrão', () => {
    expect(THEME_INIT_SCRIPT).toContain(THEME_STORAGE_KEY);
    expect(THEME_INIT_SCRIPT).toContain('prefers-color-scheme: dark');
    expect(() => new Function(THEME_INIT_SCRIPT)).not.toThrow();
  });
});
