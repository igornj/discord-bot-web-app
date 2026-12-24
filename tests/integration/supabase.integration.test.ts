import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_ANON_KEY;
const runIntegration = process.env.RUN_INTEGRATION_TESTS === '1' && Boolean(url && serviceRoleKey);

/**
 * Testes de integração somente-leitura contra o Supabase configurado.
 * Habilitar explicitamente com RUN_INTEGRATION_TESTS=1 e variáveis reais.
 * Não alteram dados nem objetos.
 */
describe.skipIf(!runIntegration)('Supabase (integração somente-leitura)', () => {
  const getAdmin = () =>
    createClient(url as string, serviceRoleKey as string, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });

  it('os quatro buckets existem com visibilidade e limites esperados', async () => {
    const admin = getAdmin();
    const { data: buckets, error } = await admin.storage.listBuckets();
    expect(error).toBeNull();
    const byName = new Map((buckets ?? []).map((bucket) => [bucket.name, bucket]));

    const originals = byName.get('upperbase');
    expect(originals?.public).toBe(true);
    expect(Number(originals?.file_size_limit)).toBe(1_048_576);

    const staging = byName.get('upperbase-staging');
    expect(staging?.public).toBe(false);
    expect(Number(staging?.file_size_limit)).toBe(1_048_576);

    const thumbnails = byName.get('upperbase-thumbnails');
    expect(thumbnails?.public).toBe(true);
    expect(thumbnails?.allowed_mime_types).toEqual(['image/webp']);

    expect(byName.get('upperarchive')?.public).toBe(false);
  });

  it('storage_usage_bytes responde e tabelas não são legíveis por anon', async () => {
    const admin = getAdmin();
    const { data: usage, error: usageError } = await admin.rpc('storage_usage_bytes');
    expect(usageError).toBeNull();
    expect(typeof Number(usage)).toBe('number');
    expect(Number(usage)).toBeGreaterThanOrEqual(0);

    if (anonKey) {
      const anon = createClient(url as string, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
      const { data: images, error: imagesError } = await anon.from('images').select('id').limit(1);
      // RLS sem policies: PostgREST devolve erro de permissão ou nenhuma linha.
      expect(imagesError !== null || (images ?? []).length === 0).toBe(true);
      expect(images).toBeNull();

      const { data: randomRows, error: randomError } = await anon.rpc('get_random_image');
      expect(randomError).toBeNull();
      expect(Array.isArray(randomRows)).toBe(true);
      if (randomRows && randomRows.length > 0) {
        expect(Object.keys(randomRows[0]).sort()).toEqual(
          ['id', 'mime_type', 'source', 'storage_path', 'title', 'uploader_name'].sort(),
        );
      }
    }
  });
});
