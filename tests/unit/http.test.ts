import { afterEach, describe, expect, it, vi } from 'vitest';

import { buildContentDisposition } from '@/lib/http/content-disposition';
import { assertSameOrigin, getAllowedOrigins } from '@/lib/http/csrf';
import { ERROR_CODES, ERROR_STATUS } from '@/lib/http/error-catalog';
import { AppError, errorResponse, normalizeError } from '@/lib/http/errors';

describe('assertSameOrigin', () => {
  afterEach(() => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
  });

  it('permite GET sem validar origem', () => {
    const request = new Request('https://site.example/api/images', {
      method: 'GET',
      headers: { origin: 'https://evil.example' },
    });
    expect(() => assertSameOrigin(request)).not.toThrow();
  });

  it('permite mutação com Origin da mesma origem', () => {
    const request = new Request('https://site.example/api/uploads', {
      method: 'POST',
      headers: { origin: 'https://site.example', 'sec-fetch-site': 'same-origin' },
    });
    expect(() => assertSameOrigin(request)).not.toThrow();
  });

  it('bloqueia Origin cross-origin com FORBIDDEN (403)', () => {
    const request = new Request('https://site.example/api/uploads', {
      method: 'POST',
      headers: { origin: 'https://evil.example' },
    });
    try {
      assertSameOrigin(request);
      throw new Error('deveria falhar');
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).code).toBe('FORBIDDEN');
      expect((error as AppError).status).toBe(403);
    }
  });

  it('bloqueia Sec-Fetch-Site cross-site e same-site', () => {
    for (const value of ['cross-site', 'same-site']) {
      const request = new Request('https://site.example/api/uploads', {
        method: 'DELETE',
        headers: { 'sec-fetch-site': value },
      });
      expect(() => assertSameOrigin(request)).toThrow(AppError);
    }
  });

  it('aceita Sec-Fetch-Site none/same-origin e ausência de Origin', () => {
    for (const value of ['none', 'same-origin']) {
      const request = new Request('https://site.example/api/uploads', {
        method: 'POST',
        headers: { 'sec-fetch-site': value },
      });
      expect(() => assertSameOrigin(request)).not.toThrow();
    }
    const noOrigin = new Request('https://site.example/api/uploads', { method: 'POST' });
    expect(() => assertSameOrigin(noOrigin)).not.toThrow();
  });

  it('considera domínio configurado e host encaminhado (proxy) como mesma origem', () => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://upper.example';
    const configured = new Request('https://internal.example/api/uploads', {
      method: 'POST',
      headers: { origin: 'https://upper.example' },
    });
    expect(() => assertSameOrigin(configured)).not.toThrow();

    const forwarded = new Request('http://internal/api/uploads', {
      method: 'POST',
      headers: {
        origin: 'https://public.example',
        'x-forwarded-host': 'public.example',
        'x-forwarded-proto': 'https',
      },
    });
    expect(() => assertSameOrigin(forwarded)).not.toThrow();

    const allowed = getAllowedOrigins(forwarded);
    expect(allowed.has('https://public.example')).toBe(true);
  });
});

describe('catálogo de erros e respostas', () => {
  it('todos os códigos têm status e mensagem', () => {
    for (const code of ERROR_CODES) {
      expect(ERROR_STATUS[code]).toBeGreaterThanOrEqual(400);
      const error = new AppError(code);
      expect(error.code).toBe(code);
      expect(error.status).toBe(ERROR_STATUS[code]);
      expect(error.message.length).toBeGreaterThan(0);
    }
  });

  it('normalizeError reconhece códigos vindos de RAISE EXCEPTION', () => {
    expect(normalizeError({ message: 'STORAGE_FULL' }).code).toBe('STORAGE_FULL');
    expect(normalizeError({ message: 'INVALID_STATE: estado inválido' }).code).toBe('INVALID_STATE');
    expect(normalizeError(new Error('boom'), 'PROCESSING_FAILED').code).toBe('PROCESSING_FAILED');
  });

  it('errorResponse devolve JSON com code/message e status HTTP', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const response = errorResponse(new AppError('NOT_FOUND'));
    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: { code: 'NOT_FOUND', message: 'Registro não encontrado.' },
    });

    const unexpected = errorResponse(new Error('segredo interno'));
    expect(unexpected.status).toBe(500);
    const body = await unexpected.json();
    expect(body.error.code).toBe('INTERNAL_ERROR');
    expect(body.error.message).not.toContain('segredo');
    expect(consoleError).toHaveBeenCalled();
  });
});

describe('buildContentDisposition', () => {
  it('gera filename ASCII e filename* UTF-8 (RFC 5987)', () => {
    const header = buildContentDisposition('praia ção "foto".jpg');
    expect(header.startsWith('attachment; filename="')).toBe(true);
    expect(header).toContain('filename*=UTF-8\'\'praia%20%C3%A7%C3%A3o%20%22foto%22.jpg');
    const ascii = header.match(/filename="([^"]*)"/)?.[1] ?? '';
    expect(ascii).toMatch(/^[\x20-\x7E]+$/);
    expect(ascii).not.toContain('"');
    expect(ascii).not.toMatch(/[\\/]/);
  });

  it('escapa caracteres especiais do filename* e usa fallback', () => {
    expect(buildContentDisposition("a'b(c)d*e.jpg")).toContain("a%27b%28c%29d%2Ae.jpg");
    expect(buildContentDisposition('')).toBe(
      "attachment; filename=\"imagem\"; filename*=UTF-8''imagem",
    );
  });
});
