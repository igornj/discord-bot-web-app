import { describe, expect, it } from 'vitest';

import {
  EnvValidationError,
  getServerEnv,
  parsePublicEnv,
  parseServerEnv,
  resetEnvCacheForTests,
} from '@/lib/env';

import { validServerEnv } from '../helpers';

describe('env', () => {
  it('aceita ambiente de servidor válido e aplica defaults', () => {
    const env = parseServerEnv(validServerEnv());
    expect(env.SUPABASE_ORIGINALS_BUCKET).toBe('upperbase');
    expect(env.SUPABASE_STAGING_BUCKET).toBe('upperbase-staging');
    expect(env.SUPABASE_THUMBNAILS_BUCKET).toBe('upperbase-thumbnails');
    expect(env.SUPABASE_ARCHIVE_BUCKET).toBe('upperarchive');
    expect(env.STORAGE_LIMIT_BYTES).toBe(943_718_400);
    expect(env.STORAGE_WARNING_PERCENT).toBe(80);
    expect(env.UPLOAD_RESERVATION_TTL_SECONDS).toBe(900);
  });

  it('falha cedo quando falta variável obrigatória', () => {
    expect(() => parseServerEnv(validServerEnv({ DISCORD_BOT_TOKEN: undefined }))).toThrow(
      EnvValidationError,
    );
    expect(() => parseServerEnv(validServerEnv({ NEXT_PUBLIC_SUPABASE_URL: 'nao-e-url' }))).toThrow(
      /NEXT_PUBLIC_SUPABASE_URL/,
    );
  });

  it('rejeita números inválidos', () => {
    expect(() => parseServerEnv(validServerEnv({ STORAGE_LIMIT_BYTES: '0' }))).toThrow(
      EnvValidationError,
    );
    expect(() => parseServerEnv(validServerEnv({ ORPHAN_GRACE_SECONDS: 'abc' }))).toThrow(
      EnvValidationError,
    );
  });

  it('getServerEnv usa process.env e mantém cache até reset', () => {
    const previous = { ...process.env };
    try {
      Object.assign(process.env, validServerEnv());
      resetEnvCacheForTests();
      const first = getServerEnv();
      expect(first.DISCORD_GUILD_ID).toBe('guild-1');
      process.env.DISCORD_GUILD_ID = 'guild-2';
      expect(getServerEnv().DISCORD_GUILD_ID).toBe('guild-1');
      resetEnvCacheForTests();
      expect(getServerEnv().DISCORD_GUILD_ID).toBe('guild-2');
    } finally {
      process.env = previous;
      resetEnvCacheForTests();
    }
  });

  it('valida variáveis públicas', () => {
    expect(
      parsePublicEnv({
        NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x',
      }),
    ).toMatchObject({ NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x' });

    expect(() =>
      parsePublicEnv({
        NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '',
      }),
    ).toThrow(EnvValidationError);
  });
});
