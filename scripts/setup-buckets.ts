import { createClient } from '@supabase/supabase-js';

import { loadLocalEnvFiles } from './load-env';

const MAX_UPLOAD_BYTES = 1_048_576;
const CANONICAL_IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
// `upperbase` mantém o alias `image/jpg` para não quebrar o bot atual.
const ORIGINALS_MIMES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];

type BucketConfig = {
  name: string;
  isPublic: boolean;
  fileSizeLimit: number | null;
  allowedMimeTypes: string[] | null;
  /** `upperbase` já existe e nunca deve ser recriado nem renomeado. */
  mustExist: boolean;
};

const BUCKETS: BucketConfig[] = [
  {
    name: process.env.SUPABASE_ORIGINALS_BUCKET || 'upperbase',
    isPublic: true,
    fileSizeLimit: MAX_UPLOAD_BYTES,
    allowedMimeTypes: ORIGINALS_MIMES,
    mustExist: true,
  },
  {
    name: process.env.SUPABASE_STAGING_BUCKET || 'upperbase-staging',
    isPublic: false,
    fileSizeLimit: MAX_UPLOAD_BYTES,
    allowedMimeTypes: CANONICAL_IMAGE_MIMES,
    mustExist: false,
  },
  {
    name: process.env.SUPABASE_THUMBNAILS_BUCKET || 'upperbase-thumbnails',
    isPublic: true,
    fileSizeLimit: MAX_UPLOAD_BYTES,
    allowedMimeTypes: ['image/webp'],
    mustExist: false,
  },
  {
    name: process.env.SUPABASE_ARCHIVE_BUCKET || 'upperarchive',
    isPublic: false,
    // O arquivo recebe originais legados que podem ter mais de 1 MiB.
    fileSizeLimit: null,
    allowedMimeTypes: null,
    mustExist: false,
  },
];

async function main() {
  loadLocalEnvFiles();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new Error(
      'Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env (ou no ambiente).',
    );
  }

  const supabase = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  const { data: existingBuckets, error: listError } = await supabase.storage.listBuckets();
  if (listError) {
    throw new Error(`Não foi possível listar os buckets: ${listError.message}`);
  }
  const existingNames = new Set((existingBuckets ?? []).map((bucket) => bucket.name));

  for (const bucket of BUCKETS) {
    const exists = existingNames.has(bucket.name);
    const options = {
      public: bucket.isPublic,
      fileSizeLimit: bucket.fileSizeLimit,
      allowedMimeTypes: bucket.allowedMimeTypes,
    };

    if (bucket.mustExist && !exists) {
      throw new Error(
        `Bucket existente "${bucket.name}" não foi encontrado. Abortando para não recriar o acervo do bot.`,
      );
    }

    if (exists) {
      const { error } = await supabase.storage.updateBucket(bucket.name, options);
      if (error) throw new Error(`Falha ao ajustar o bucket ${bucket.name}: ${error.message}`);
      console.log(
        `[ok] bucket "${bucket.name}" ajustado (${bucket.isPublic ? 'público' : 'privado'}, limite ${
          bucket.fileSizeLimit ?? 'sem limite'
        } bytes)`,
      );
    } else {
      const { error } = await supabase.storage.createBucket(bucket.name, options);
      if (error) throw new Error(`Falha ao criar o bucket ${bucket.name}: ${error.message}`);
      console.log(
        `[ok] bucket "${bucket.name}" criado (${bucket.isPublic ? 'público' : 'privado'}, limite ${
          bucket.fileSizeLimit ?? 'sem limite'
        } bytes)`,
      );
    }
  }

  console.log('Buckets configurados. Nenhum objeto foi movido, copiado ou removido.');
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
