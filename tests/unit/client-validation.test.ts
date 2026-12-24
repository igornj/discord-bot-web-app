import { describe, expect, it } from 'vitest';

import {
  inferMimeFromFileName,
  MAX_UPLOAD_BYTES,
  resolveClientMime,
  validateClientFile,
} from '@/lib/images/client-validation';

describe('client-validation', () => {
  it('infere MIME pela extensão sem diferenciar maiúsculas', () => {
    expect(inferMimeFromFileName('foto.JPG')).toBe('image/jpeg');
    expect(inferMimeFromFileName('foto.jpeg')).toBe('image/jpeg');
    expect(inferMimeFromFileName('foto.png')).toBe('image/png');
    expect(inferMimeFromFileName('foto.webp')).toBe('image/webp');
    expect(inferMimeFromFileName('foto.gif')).toBe('image/gif');
    expect(inferMimeFromFileName('foto.avif')).toBe('image/avif');
    expect(inferMimeFromFileName('foto.bmp')).toBeNull();
    expect(inferMimeFromFileName('semextensao')).toBeNull();
  });

  it('normaliza image/jpg e usa fallback pela extensão quando type ausente', () => {
    expect(resolveClientMime({ name: 'foto.jpg', type: 'image/jpg' })).toBe('image/jpeg');
    expect(resolveClientMime({ name: 'foto.png', type: '' })).toBe('image/png');
    expect(resolveClientMime({ name: 'foto.png', type: 'application/octet-stream' })).toBe(
      'image/png',
    );
    expect(resolveClientMime({ name: 'foto.txt', type: 'text/plain' })).toBeNull();
  });

  it('rejeita arquivo vazio, acima de 1 MiB e formato não suportado', () => {
    expect(validateClientFile({ name: 'a.png', type: 'image/png', size: 0 })).toEqual({
      ok: false,
      error: 'O arquivo está vazio.',
    });
    expect(
      validateClientFile({ name: 'a.png', type: 'image/png', size: MAX_UPLOAD_BYTES + 1 }),
    ).toEqual({ ok: false, error: 'O arquivo ultrapassa o limite de 1 MB.' });
    expect(validateClientFile({ name: 'a.txt', type: 'text/plain', size: 10 })).toEqual({
      ok: false,
      error: 'Formato não suportado. Envie JPEG, PNG, WebP, GIF ou AVIF.',
    });
  });

  it('aceita exatamente 1 MiB e formatos permitidos', () => {
    expect(
      validateClientFile({ name: 'a.JPG', type: '', size: MAX_UPLOAD_BYTES }),
    ).toEqual({ ok: true, mimeType: 'image/jpeg' });
    expect(
      validateClientFile({ name: 'a.avif', type: 'image/avif', size: 100 }),
    ).toEqual({ ok: true, mimeType: 'image/avif' });
  });
});
