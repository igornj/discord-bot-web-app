const MAX_TITLE_LENGTH = 120;
const FALLBACK_TITLE = 'imagem';

// Caracteres de controle C0 e C1.
const CONTROL_CHARS = /[\u0000-\u001F\u007F-\u009F]/g;

function trimTrailingDotsAndSpaces(value: string): string {
  return value.replace(/[. ]+$/u, '');
}

/**
 * Sanitização técnica do título (nome do arquivo enviado):
 * NFC, remove controles, trim, `/` e `\` viram `_`, remove pontos/espaços no
 * final, limita a 120 caracteres preservando a extensão quando possível e usa
 * `imagem` como fallback. Não há validação de conteúdo/"título malicioso".
 */
export function sanitizeTitle(raw: string): string {
  let value = String(raw ?? '')
    .normalize('NFC')
    .replace(CONTROL_CHARS, '')
    .trim()
    .replace(/[\\/]/g, '_');

  value = trimTrailingDotsAndSpaces(value);
  if (!value) return FALLBACK_TITLE;

  const chars = Array.from(value);
  if (chars.length <= MAX_TITLE_LENGTH) return value;

  const lastDot = value.lastIndexOf('.');
  let extension = '';
  if (lastDot > 0) {
    const candidate = value.slice(lastDot);
    const candidateLength = Array.from(candidate).length;
    if (candidateLength > 1 && candidateLength <= 20 && !/[\\/]/.test(candidate)) {
      extension = candidate;
    }
  }

  const extensionChars = Array.from(extension);
  if (extensionChars.length > 0) {
    const baseChars = Array.from(value.slice(0, lastDot));
    const availableBase = MAX_TITLE_LENGTH - extensionChars.length;
    if (availableBase > 0) {
      const truncatedBase = trimTrailingDotsAndSpaces(baseChars.slice(0, availableBase).join(''));
      if (truncatedBase) {
        return `${truncatedBase}${extension}`;
      }
    }
  }

  const truncated = trimTrailingDotsAndSpaces(chars.slice(0, MAX_TITLE_LENGTH).join(''));
  return truncated || FALLBACK_TITLE;
}

export function titleFromFileName(fileName: string): string {
  return sanitizeTitle(fileName);
}
