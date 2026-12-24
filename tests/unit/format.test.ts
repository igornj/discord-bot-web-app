import { describe, expect, it } from 'vitest';

import {
  formatBytes,
  formatDateLong,
  formatDateTime,
  formatDimensions,
  formatMimeType,
  formatMiB,
  getDateKey,
} from '@/lib/format';

describe('format', () => {
  it('usa America/Sao_Paulo para datas', () => {
    // 2026-01-01T02:30:00Z ainda é 31/12/2025 em São Paulo (UTC-3).
    expect(getDateKey('2026-01-01T02:30:00.000Z')).toBe('2025-12-31');
    expect(getDateKey('invalid')).toBe('sem-data');
    expect(formatDateLong('2026-01-01T02:30:00.000Z')).toContain('31 de dezembro de 2025');
    expect(formatDateTime('2026-01-01T12:00:00.000Z')).toContain('09:00');
    expect(formatDateTime(null)).toBe('—');
    expect(formatDateLong(null)).toBe('Data não informada');
  });

  it('formata bytes, MiB, MIME e dimensões', () => {
    expect(formatBytes(0)).toBe('0 KB');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1,5 KB');
    expect(formatBytes(1024 * 1024)).toBe('1 MB');
    expect(formatMiB(943_718_400)).toMatch(/900/);
    expect(formatMimeType('image/jpeg')).toBe('JPEG');
    expect(formatMimeType('image/png')).toBe('PNG');
    expect(formatMimeType('image/webp')).toBe('WebP');
    expect(formatMimeType('image/gif')).toBe('GIF');
    expect(formatMimeType('image/avif')).toBe('AVIF');
    expect(formatMimeType('image/x')).toBe('image/x');
    expect(formatDimensions(1200, 800)).toBe('1200 × 800 px');
    expect(formatDimensions(null, 800)).toBe('—');
  });
});
