import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import type {
  Database,
  ImageRow,
  StorageBucket,
  StorageObjectKind,
  StorageObjectRow,
} from '@/lib/supabase/database.types';

export interface BucketObject {
  bucket: string;
  path: string;
  sizeBytes: number;
  createdAt: string | null;
  updatedAt: string | null;
  mimeType: string | null;
}

type Client = SupabaseClient<Database>;

const LIST_PAGE_SIZE = 1000;

interface RawStorageObject {
  name: string;
  id: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  metadata?: Record<string, unknown> | null;
}

async function listDirectory(
  supabase: Client,
  bucket: string,
  prefix: string,
): Promise<BucketObject[]> {
  const results: BucketObject[] = [];
  let offset = 0;

  for (;;) {
    const { data, error } = await supabase.storage.from(bucket).list(prefix || undefined, {
      limit: LIST_PAGE_SIZE,
      offset,
      sortBy: { column: 'name', order: 'asc' },
    });

    if (error) {
      throw new Error(`Falha ao listar bucket ${bucket}: ${error.message}`);
    }

    const items = (data ?? []) as unknown as RawStorageObject[];
    for (const item of items) {
      const fullPath = prefix ? `${prefix}${item.name}` : item.name;
      if (item.id === null) {
        // Pasta: desce recursivamente.
        const nested = await listDirectory(supabase, bucket, `${fullPath}/`);
        results.push(...nested);
        continue;
      }
      const metadata = item.metadata ?? {};
      results.push({
        bucket,
        path: fullPath,
        sizeBytes: Number(metadata.size ?? 0),
        createdAt: item.created_at ?? null,
        updatedAt: item.updated_at ?? null,
        mimeType: typeof metadata.mimetype === 'string' ? metadata.mimetype : null,
      });
    }

    if (items.length < LIST_PAGE_SIZE) break;
    offset += LIST_PAGE_SIZE;
  }

  return results;
}

/** Lista todos os objetos de um bucket, de forma recursiva e paginada. */
export async function listAllBucketObjects(supabase: Client, bucket: string): Promise<BucketObject[]> {
  return listDirectory(supabase, bucket, '');
}

export async function listAllLedgerEntries(supabase: Client): Promise<StorageObjectRow[]> {
  const rows: StorageObjectRow[] = [];
  const pageSize = 1000;
  let from = 0;

  for (;;) {
    const { data, error } = await supabase
      .from('storage_objects')
      .select('*')
      .order('created_at', { ascending: true })
      .range(from, from + pageSize - 1);

    if (error) {
      throw new Error(`Falha ao ler ledger: ${error.message}`);
    }
    const page = (data ?? []) as StorageObjectRow[];
    rows.push(...page);
    if (page.length < pageSize) break;
    from += pageSize;
  }

  return rows;
}

export interface LedgerEntryInput {
  bucket: StorageBucket | string;
  objectPath: string;
  kind: StorageObjectKind;
  sizeBytes: number;
  imageId?: string | null;
  legacyKey?: string | null;
}

export async function upsertLedgerEntry(supabase: Client, entry: LedgerEntryInput): Promise<void> {
  const { error } = await supabase.from('storage_objects').upsert(
    {
      bucket: entry.bucket as StorageBucket,
      object_path: entry.objectPath,
      kind: entry.kind,
      size_bytes: entry.sizeBytes,
      image_id: entry.imageId ?? null,
      legacy_key: entry.legacyKey ?? null,
      last_seen_at: new Date().toISOString(),
    },
    { onConflict: 'bucket,object_path' },
  );

  if (error) {
    throw new Error(`Falha ao atualizar ledger: ${error.message}`);
  }
}

export async function deleteLedgerEntry(
  supabase: Client,
  bucket: string,
  objectPath: string,
): Promise<void> {
  const { error } = await supabase
    .from('storage_objects')
    .delete()
    .eq('bucket', bucket as StorageBucket)
    .eq('object_path', objectPath);

  if (error) {
    throw new Error(`Falha ao remover entrada do ledger: ${error.message}`);
  }
}

export async function deleteLedgerEntriesForImage(
  supabase: Client,
  imageId: string,
  paths?: Array<{ bucket: string; objectPath: string }>,
): Promise<void> {
  const { error } = await supabase.from('storage_objects').delete().eq('image_id', imageId);
  if (error) {
    throw new Error(`Falha ao remover ledger da imagem: ${error.message}`);
  }

  for (const item of paths ?? []) {
    if (!item.objectPath) continue;
    await deleteLedgerEntry(supabase, item.bucket, item.objectPath);
  }
}

export interface ReconcileSummary {
  inserted: number;
  updated: number;
  removed: number;
  divergencesBytes: number;
  totalObjects: number;
}

interface ImageRefRow {
  id: string;
  storage_path: string | null;
  thumb_path: string | null;
  staging_path: string | null;
  legacy_key: string | null;
  source: ImageRow['source'];
}

function inferKind(bucket: string, image: ImageRefRow | undefined): StorageObjectKind {
  if (bucket === 'upperbase-thumbnails') return 'thumbnail';
  if (bucket === 'upperarchive') return 'archive';
  if (bucket === 'upperbase-staging') return 'staging';
  if (image?.source === 'legacy_upperbase' || image?.legacy_key) return 'original';
  return image ? 'original' : 'legacy_unindexed';
}

/**
 * Confronta o ledger com a listagem real dos quatro buckets:
 * - insere objetos desconhecidos;
 * - corrige tamanhos divergentes;
 * - remove entradas cujos objetos não existem mais;
 * - nunca apaga objetos dos buckets.
 */
export async function reconcileLedger(
  supabase: Client,
  bucketNames: readonly string[],
): Promise<ReconcileSummary> {
  const realObjects = new Map<string, BucketObject>();
  for (const bucket of bucketNames) {
    const objects = await listAllBucketObjects(supabase, bucket);
    for (const object of objects) {
      realObjects.set(`${object.bucket}/${object.path}`, object);
    }
  }

  const ledger = await listAllLedgerEntries(supabase);
  const ledgerByKey = new Map<string, StorageObjectRow>();
  for (const row of ledger) {
    ledgerByKey.set(`${row.bucket}/${row.object_path}`, row);
  }

  const { data: imagesData, error: imagesError } = await supabase
    .from('images')
    .select('id, storage_path, thumb_path, staging_path, legacy_key, source');
  if (imagesError) {
    throw new Error(`Falha ao ler imagens para reconciliação: ${imagesError.message}`);
  }
  const images = (imagesData ?? []) as ImageRefRow[];

  const imageByOriginalPath = new Map<string, ImageRefRow>();
  const imageByThumbPath = new Map<string, ImageRefRow>();
  const imageByStagingPath = new Map<string, ImageRefRow>();
  for (const image of images) {
    if (image.storage_path) imageByOriginalPath.set(image.storage_path, image);
    if (image.thumb_path) imageByThumbPath.set(image.thumb_path, image);
    if (image.staging_path) imageByStagingPath.set(image.staging_path, image);
  }

  const findImage = (object: BucketObject): ImageRefRow | undefined => {
    if (object.bucket === 'upperbase' || object.bucket === 'upperarchive') {
      return imageByOriginalPath.get(object.path);
    }
    if (object.bucket === 'upperbase-thumbnails') {
      return imageByThumbPath.get(object.path);
    }
    if (object.bucket === 'upperbase-staging') {
      return imageByStagingPath.get(object.path);
    }
    return undefined;
  };

  const now = new Date().toISOString();
  let inserted = 0;
  let updated = 0;
  let removed = 0;
  let divergencesBytes = 0;

  const toInsert: Array<Database['public']['Tables']['storage_objects']['Insert']> = [];
  const toUpdate: Array<Database['public']['Tables']['storage_objects']['Update'] & { id: string }> =
    [];

  for (const [key, object] of realObjects) {
    const existing = ledgerByKey.get(key);
    if (!existing) {
      const image = findImage(object);
      toInsert.push({
        bucket: object.bucket as StorageBucket,
        object_path: object.path,
        kind: inferKind(object.bucket, image),
        size_bytes: object.sizeBytes,
        image_id: image?.id ?? null,
        legacy_key: image?.legacy_key ?? null,
        last_seen_at: now,
      });
      inserted += 1;
      divergencesBytes += object.sizeBytes;
    } else if (Number(existing.size_bytes) !== object.sizeBytes) {
      divergencesBytes += Math.abs(Number(existing.size_bytes) - object.sizeBytes);
      toUpdate.push({ id: existing.id, size_bytes: object.sizeBytes, last_seen_at: now });
      updated += 1;
    } else if (!existing.last_seen_at) {
      toUpdate.push({ id: existing.id, last_seen_at: now });
    }
  }

  const missingIds = ledger.filter((row) => !realObjects.has(`${row.bucket}/${row.object_path}`));
  for (const row of missingIds) {
    divergencesBytes += Number(row.size_bytes);
    removed += 1;
  }

  const chunkSize = 200;
  for (let i = 0; i < toInsert.length; i += chunkSize) {
    const { error } = await supabase.from('storage_objects').insert(toInsert.slice(i, i + chunkSize));
    if (error) throw new Error(`Falha ao inserir divergências no ledger: ${error.message}`);
  }

  for (const row of toUpdate) {
    const { id, ...patch } = row;
    const { error } = await supabase.from('storage_objects').update(patch).eq('id', id);
    if (error) throw new Error(`Falha ao corrigir ledger: ${error.message}`);
  }

  for (let i = 0; i < missingIds.length; i += chunkSize) {
    const ids = missingIds.slice(i, i + chunkSize).map((row) => row.id);
    const { error } = await supabase.from('storage_objects').delete().in('id', ids);
    if (error) throw new Error(`Falha ao remover ausentes do ledger: ${error.message}`);
  }

  return {
    inserted,
    updated,
    removed,
    divergencesBytes,
    totalObjects: realObjects.size,
  };
}
