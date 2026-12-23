import { describe, expect, it } from 'vitest';

import { sanitizeTitle, titleFromFileName } from '@/lib/images/title';

describe('sanitizeTitle', () => {
  it('aplica NFC e remove caracteres de controle', () => {
    const decomposed = 'cafe\u0301.png';
    const result = sanitizeTitle(`\u0000\u001f${decomposed}\u007f\u009f`);
    expect(result).toBe('caf\u00e9.png');
    expect(result).toBe(result.normalize('NFC'));
  });

  it('faz trim e substitui barras por underscore', () => {
    expect(sanitizeTitle('  pasta/foto\\praia.jpg  ')).toBe('pasta_foto_praia.jpg');
  });

  it('remove pontos e espaços no final', () => {
    expect(sanitizeTitle('foto...  ')).toBe('foto');
  });

  it('usa fallback quando vazio', () => {
    expect(sanitizeTitle('')).toBe('imagem');
    expect(sanitizeTitle('   ')).toBe('imagem');
    expect(sanitizeTitle('...')).toBe('imagem');
    expect(sanitizeTitle('\u0000\u0001')).toBe('imagem');
  });

  it('limita a 120 caracteres preservando a extensão', () => {
    const longName = `${'a'.repeat(200)}.jpeg`;
    const result = sanitizeTitle(longName);
    expect(Array.from(result)).toHaveLength(120);
    expect(result.endsWith('.jpeg')).toBe(true);
    expect(result.startsWith('aaa')).toBe(true);
  });

  it('limita a 120 caracteres quando não há extensão preservável', () => {
    const result = sanitizeTitle('b'.repeat(150));
    expect(Array.from(result)).toHaveLength(120);
  });

  it('conta caracteres por code point (emoji não é cortado ao meio)', () => {
    const result = sanitizeTitle(`${'😀'.repeat(130)}.png`);
    expect(Array.from(result)).toHaveLength(120);
    expect(result.endsWith('.png')).toBe(true);
    expect(result.isWellFormed()).toBe(true);
  });

  it('título técnico não bloqueia conteúdo considerado malicioso', () => {
    expect(sanitizeTitle('conteudo <script>.jpg')).toBe('conteudo <script>.jpg');
  });

  it('titleFromFileName delega para sanitizeTitle', () => {
    expect(titleFromFileName(' x/y.png ')).toBe('x_y.png');
  });
});
