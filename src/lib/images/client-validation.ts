export const MAX_UPLOAD_BYTES = 1_048_576;

export const ACCEPTED_FILE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
] as const;

export const ACCEPTED_FILE_ACCEPT =
  '.jpg,.jpeg,.png,.webp,.gif,.avif,image/jpeg,image/png,image/webp,image/gif,image/avif';

const EXTENSION_TO_MIME: Record<string, (typeof ACCEPTED_FILE_TYPES)[number]> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
};

const ALLOWED_MIME = new Set<string>(ACCEPTED_FILE_TYPES);

export type ClientImageMime = (typeof ACCEPTED_FILE_TYPES)[number];

export function inferMimeFromFileName(fileName: string): ClientImageMime | null {
  const dot = fileName.lastIndexOf('.');
  if (dot < 0) return null;
  const ext = fileName.slice(dot + 1).toLowerCase();
  return EXTENSION_TO_MIME[ext] ?? null;
}

export function resolveClientMime(file: { name: string; type?: string }): ClientImageMime | null {
  const declared = (file.type ?? '').toLowerCase().trim();
  const normalized = declared === 'image/jpg' ? 'image/jpeg' : declared;
  if (ALLOWED_MIME.has(normalized)) {
    return normalized as ClientImageMime;
  }
  return inferMimeFromFileName(file.name);
}

export type ClientFileValidation =
  | { ok: true; mimeType: ClientImageMime }
  | { ok: false; error: string };

/**
 * Checagem inicial no navegador. O servidor sempre revalida tipo real,
 * tamanho e decodificação.
 */
export function validateClientFile(file: { name: string; type?: string; size: number }): ClientFileValidation {
  if (file.size <= 0) {
    return { ok: false, error: 'O arquivo está vazio.' };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, error: 'O arquivo ultrapassa o limite de 1 MB.' };
  }
  const mimeType = resolveClientMime(file);
  if (!mimeType) {
    return {
      ok: false,
      error: 'Formato não suportado. Envie JPEG, PNG, WebP, GIF ou AVIF.',
    };
  }
  return { ok: true, mimeType };
}
