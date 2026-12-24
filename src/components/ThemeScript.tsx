import { THEME_INIT_SCRIPT } from '@/lib/theme/theme';

/**
 * Script inline mínimo que define o tema antes da pintura inicial.
 * Deve ser renderizado dentro do <head> do layout raiz.
 */
export function ThemeScript() {
  return <script id="theme-init" dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />;
}
