import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import { getServerEnv, type ServerEnv } from '@/lib/env';
import { makeThumbnail } from '@/lib/images/thumbnail';
import { validateImage } from '@/lib/images/validation';
import { getBuckets, type Buckets } from '@/lib/storage/buckets';
import {
  deleteLedgerEntry,
  listAllBucketObjects,
  reconcileLedger,
  type BucketObject,
  type ReconcileSummary,
} from '@/lib/storage/ledger';
import { getStorageUsageBytes } from '@/lib/storage/usage';
import { createServiceRoleClient } from '@/lib/supabase/admin';
import type { Database, ImageRow } from '@/lib/supabase/database.types';

type Client = SupabaseClient<Database>;

export interface CleanupSummary {
  mode: 'lazy' | 'full';
  pendingExpiredRemoved: number;
  rejectedRemoved: number;
  deletingCompleted: number;
  finalizingRecovered: number;
  archivingReconciled: number;
  restoringReconciled: number;
  stagingOrphansRemoved: number;
  originalsOrphansRemoved: number;
  thumbnailsOrphansRemoved: number;
  removedObjects: number;
  failed: number;
  freedBytes: number;
  ledger: ReconcileSummary | null;
}

const LAZY_BATCH = 20;
const UUID_OBJECT_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[a-z0-9]{2,5}$/i;

interface CleanupContext {
  supabase: Client;
  env: ServerEnv;
  buckets: Buckets;
  mode: 'lazy' | 'full';
  summary: CleanupSummary;
}

function createSummary(mode: 'lazy' | 'full'): CleanupSummary {
  return {
    mode,
    pendingExpiredRemoved: 0,
    rejectedRemoved: 0,
    deletingCompleted: 0,
    finalizingRecovered: 0,
    archivingReconciled: 0,
    restoringReconciled: 0,
    stagingOrphansRemoved: 0,
    originalsOrphansRemoved: 0,
    thumbnailsOrphansRemoved: 0,
    removedObjects: 0,
    failed: 0,
    freedBytes: 0,
    ledger: null,
  };
}

function batchLimit(ctx: CleanupContext, override = LAZY_BATCH): number | null {
  return ctx.mode === 'lazy' ? override : null;
}

function isOlderThan(value: string | null | undefined, cutoffMs: number): boolean {
  if (!value) return true;
  const time = Date.parse(value);
  if (Number.isNaN(time)) return true;
  return time < cutoffMs;
}

async function removeObjects(ctx: CleanupContext, bucket: string, paths: string[]): Promise<boolean> {
  const unique = Array.from(new Set(paths.filter(Boolean)));
  if (unique.length === 0) return true;

  const { error } = await ctx.supabase.storage.from(bucket).remove(unique);
  if (error) {
    ctx.summary.failed += 1;
    console.error(`[cleanup] falha ao remover objetos de ${bucket}:`, error.message);
    return false;
  }
  ctx.summary.removedObjects += unique.length;
  return true;
}

async function objectExists(ctx: CleanupContext, bucket: string, path: string): Promise<boolean> {
  const { data, error } = await ctx.supabase.storage.from(bucket).exists(path);
  if (error) {
    ctx.summary.failed += 1;
    return false;
  }
  return Boolean(data);
}

async function cleanupExpiredPending(ctx: CleanupContext): Promise<void> {
  const nowIso = new Date().toISOString();
  let query = ctx.supabase
    .from('images')
    .select('*')
    .eq('status', 'pending')
    .lt('expires_at', nowIso)
    .order('expires_at', { ascending: true });
  const limit = batchLimit(ctx);
  if (limit !== null) query = query.limit(limit);

  const { data, error } = await query;
  if (error) throw new Error(`cleanup pending: ${error.message}`);

  for (const row of (data ?? []) as ImageRow[]) {
    const staging = row.staging_path;
    if (staging) {
      const ok = await removeObjects(ctx, ctx.buckets.staging, [staging]);
      if (!ok) continue;
      await deleteLedgerEntry(ctx.supabase, ctx.buckets.staging, staging).catch(() => undefined);
    }

    const { error: deleteError } = await ctx.supabase
      .from('images')
      .delete()
      .eq('id', row.id)
      .eq('status', 'pending');
    if (deleteError) {
      ctx.summary.failed += 1;
      continue;
    }
    ctx.summary.pendingExpiredRemoved += 1;
  }
}

async function cleanupRejected(ctx: CleanupContext): Promise<void> {
  let query = ctx.supabase
    .from('images')
    .select('*')
    .eq('status', 'rejected')
    .order('created_at', { ascending: true });
  const limit = batchLimit(ctx);
  if (limit !== null) query = query.limit(limit);

  const { data, error } = await query;
  if (error) throw new Error(`cleanup rejected: ${error.message}`);

  for (const row of (data ?? []) as ImageRow[]) {
    const removals: Array<{ bucket: string; path: string }> = [];
    if (row.staging_path) removals.push({ bucket: ctx.buckets.staging, path: row.staging_path });
    if (row.storage_path) removals.push({ bucket: ctx.buckets.originals, path: row.storage_path });
    if (row.thumb_path) removals.push({ bucket: ctx.buckets.thumbnails, path: row.thumb_path });

    let ok = true;
    for (const item of removals) {
      if (!(await removeObjects(ctx, item.bucket, [item.path]))) {
        ok = false;
        break;
      }
      await deleteLedgerEntry(ctx.supabase, item.bucket, item.path).catch(() => undefined);
    }
    if (!ok) continue;

    const { error: ledgerError } = await ctx.supabase
      .from('storage_objects')
      .delete()
      .eq('image_id', row.id);
    if (ledgerError) {
      ctx.summary.failed += 1;
      continue;
    }

    const { error: deleteError } = await ctx.supabase
      .from('images')
      .delete()
      .eq('id', row.id)
      .eq('status', 'rejected');
    if (deleteError) {
      ctx.summary.failed += 1;
      continue;
    }
    ctx.summary.rejectedRemoved += 1;
  }
}

async function cleanupDeleting(ctx: CleanupContext): Promise<void> {
  let query = ctx.supabase
    .from('images')
    .select('*')
    .eq('status', 'deleting')
    .order('created_at', { ascending: true });
  const limit = batchLimit(ctx);
  if (limit !== null) query = query.limit(limit);

  const { data, error } = await query;
  if (error) throw new Error(`cleanup deleting: ${error.message}`);

  for (const row of (data ?? []) as ImageRow[]) {
    if (row.storage_path) {
      const ok = await removeObjects(ctx, ctx.buckets.archive, [row.storage_path]);
      if (!ok) continue;
    }

    const { error: completeError } = await ctx.supabase.rpc('complete_purge', {
      p_image_id: row.id,
    });
    if (completeError) {
      ctx.summary.failed += 1;
      continue;
    }
    ctx.summary.deletingCompleted += 1;
  }
}

async function cleanupStaleFinalizing(ctx: CleanupContext): Promise<void> {
  const cutoff = new Date(
    Date.now() - ctx.env.FINALIZING_GRACE_SECONDS * 1000,
  ).toISOString();
  let query = ctx.supabase
    .from('images')
    .select('*')
    .eq('status', 'finalizing')
    .lt('finalizing_at', cutoff)
    .order('finalizing_at', { ascending: true });
  const limit = batchLimit(ctx);
  if (limit !== null) query = query.limit(limit);

  const { data, error } = await query;
  if (error) throw new Error(`cleanup finalizing: ${error.message}`);

  for (const row of (data ?? []) as ImageRow[]) {
    // Caminhos gerados são UUIDs desta imagem; legados nunca passam por finalizing.
    if (row.storage_path && UUID_OBJECT_PATTERN.test(row.storage_path)) {
      const ok = await removeObjects(ctx, ctx.buckets.originals, [row.storage_path]);
      if (!ok) continue;
    }
    if (row.thumb_path) {
      const ok = await removeObjects(ctx, ctx.buckets.thumbnails, [row.thumb_path]);
      if (!ok) continue;
    }
    if (row.staging_path) {
      const ok = await removeObjects(ctx, ctx.buckets.staging, [row.staging_path]);
      if (!ok) continue;
    }

    await ctx.supabase.from('storage_objects').delete().eq('image_id', row.id);
    const { error: deleteError } = await ctx.supabase
      .from('images')
      .delete()
      .eq('id', row.id)
      .eq('status', 'finalizing');
    if (deleteError) {
      ctx.summary.failed += 1;
      continue;
    }
    ctx.summary.finalizingRecovered += 1;
  }
}

async function reconcileArchiving(ctx: CleanupContext): Promise<void> {
  const cutoff = new Date(Date.now() - ctx.env.FINALIZING_GRACE_SECONDS * 1000).toISOString();
  let query = ctx.supabase
    .from('images')
    .select('*')
    .eq('status', 'archiving')
    .lt('archived_at', cutoff)
    .order('archived_at', { ascending: true });
  const limit = batchLimit(ctx);
  if (limit !== null) query = query.limit(limit);

  const { data, error } = await query;
  if (error) throw new Error(`cleanup archiving: ${error.message}`);

  for (const row of (data ?? []) as ImageRow[]) {
    if (!row.storage_path) {
      ctx.summary.failed += 1;
      continue;
    }
    const inArchive = await objectExists(ctx, ctx.buckets.archive, row.storage_path);
    const inOriginals = await objectExists(ctx, ctx.buckets.originals, row.storage_path);

    if (inArchive) {
      if (inOriginals) {
        await removeObjects(ctx, ctx.buckets.originals, [row.storage_path]);
      }
      if (row.thumb_path) {
        await removeObjects(ctx, ctx.buckets.thumbnails, [row.thumb_path]);
      }
      const { error: completeError } = await ctx.supabase.rpc('complete_archive', {
        p_image_id: row.id,
      });
      if (completeError) {
        ctx.summary.failed += 1;
        continue;
      }
      ctx.summary.archivingReconciled += 1;
    } else if (inOriginals) {
      const { error: revertError } = await ctx.supabase
        .from('images')
        .update({
          status: 'available',
          archived_at: null,
          archived_by_discord_id: null,
          archived_by_name: null,
        })
        .eq('id', row.id)
        .eq('status', 'archiving');
      if (revertError) {
        ctx.summary.failed += 1;
        continue;
      }
      ctx.summary.archivingReconciled += 1;
    } else {
      ctx.summary.failed += 1;
    }
  }
}

async function reconcileRestoring(ctx: CleanupContext): Promise<void> {
  const cutoff = new Date(Date.now() - ctx.env.FINALIZING_GRACE_SECONDS * 1000).toISOString();
  let query = ctx.supabase
    .from('images')
    .select('*')
    .eq('status', 'restoring')
    .lt('restoring_at', cutoff)
    .order('restoring_at', { ascending: true });
  const limit = batchLimit(ctx);
  if (limit !== null) query = query.limit(limit);

  const { data, error } = await query;
  if (error) throw new Error(`cleanup restoring: ${error.message}`);

  for (const row of (data ?? []) as ImageRow[]) {
    if (!row.storage_path) {
      ctx.summary.failed += 1;
      continue;
    }
    const inOriginals = await objectExists(ctx, ctx.buckets.originals, row.storage_path);
    const inArchive = await objectExists(ctx, ctx.buckets.archive, row.storage_path);
    const thumbPath = `${row.id}.webp`;

    if (inOriginals) {
      try {
        const { data: blob, error: downloadError } = await ctx.supabase.storage
          .from(ctx.buckets.originals)
          .download(row.storage_path);
        if (downloadError || !blob) throw new Error(downloadError?.message ?? 'download vazio');

        const buffer = Buffer.from(await blob.arrayBuffer());
        await validateImage(buffer, { expectedMime: row.mime_type });
        const thumbnail = await makeThumbnail(buffer);
        const { error: uploadError } = await ctx.supabase.storage
          .from(ctx.buckets.thumbnails)
          .upload(thumbPath, thumbnail.buffer, { contentType: 'image/webp', upsert: true });
        if (uploadError) throw new Error(uploadError.message);

        const { error: completeError } = await ctx.supabase.rpc('complete_restore', {
          p_image_id: row.id,
          p_thumb_path: thumbPath,
          p_thumb_size_bytes: thumbnail.sizeBytes,
          p_limit_bytes: ctx.env.STORAGE_LIMIT_BYTES,
        });
        if (completeError) throw new Error(completeError.message);
        ctx.summary.restoringReconciled += 1;
      } catch (restoreError) {
        console.error('[cleanup] falha ao completar restauração:', restoreError);
        // Não foi possível completar; tenta devolver o original ao archive.
        const { error: moveBack } = await ctx.supabase.storage
          .from(ctx.buckets.originals)
          .move(row.storage_path, row.storage_path, {
            destinationBucket: ctx.buckets.archive,
          });
        if (moveBack) {
          ctx.summary.failed += 1;
          continue;
        }
        await ctx.supabase.storage.from(ctx.buckets.thumbnails).remove([thumbPath]);
        await ctx.supabase.rpc('abort_restore', { p_image_id: row.id });
        ctx.summary.restoringReconciled += 1;
      }
    } else if (inArchive) {
      await removeObjects(ctx, ctx.buckets.thumbnails, [thumbPath]);
      const { error: abortError } = await ctx.supabase.rpc('abort_restore', {
        p_image_id: row.id,
      });
      if (abortError) {
        ctx.summary.failed += 1;
        continue;
      }
      ctx.summary.restoringReconciled += 1;
    } else {
      ctx.summary.failed += 1;
    }
  }
}

interface ImagePathsRow {
  id: string;
  status: ImageRow['status'];
  storage_path: string | null;
  thumb_path: string | null;
  staging_path: string | null;
  legacy_key: string | null;
  source: ImageRow['source'];
}

async function loadImagePaths(supabase: Client): Promise<ImagePathsRow[]> {
  const rows: ImagePathsRow[] = [];
  const pageSize = 1000;
  let from = 0;
  for (;;) {
    const { data, error } = await supabase
      .from('images')
      .select('id, status, storage_path, thumb_path, staging_path, legacy_key, source')
      .range(from, from + pageSize - 1);
    if (error) throw new Error(`cleanup imagens: ${error.message}`);
    const page = (data ?? []) as ImagePathsRow[];
    rows.push(...page);
    if (page.length < pageSize) break;
    from += pageSize;
  }
  return rows;
}

async function cleanupStagingOrphans(
  ctx: CleanupContext,
  images: ImagePathsRow[],
  ledgerObjects: BucketObject[],
): Promise<void> {
  const activeStaging = new Set(
    images
      .filter((image) => image.status === 'pending' || image.status === 'finalizing')
      .map((image) => image.staging_path)
      .filter((path): path is string => Boolean(path)),
  );
  const cutoff = Date.now() - ctx.env.ORPHAN_GRACE_SECONDS * 1000;
  const maxDeletes = ctx.mode === 'lazy' ? LAZY_BATCH : Number.POSITIVE_INFINITY;
  let deleted = 0;

  for (const object of ledgerObjects) {
    if (deleted >= maxDeletes) break;
    if (activeStaging.has(object.path)) continue;
    if (!isOlderThan(object.createdAt ?? object.updatedAt, cutoff)) continue;

    const ok = await removeObjects(ctx, ctx.buckets.staging, [object.path]);
    if (!ok) continue;
    await deleteLedgerEntry(ctx.supabase, ctx.buckets.staging, object.path).catch(() => undefined);
    ctx.summary.stagingOrphansRemoved += 1;
    deleted += 1;
  }
}

async function cleanupOriginalsOrphans(
  ctx: CleanupContext,
  images: ImagePathsRow[],
  ledgerObjects: BucketObject[],
): Promise<void> {
  const protectedPaths = new Set<string>();
  for (const image of images) {
    if (image.legacy_key) protectedPaths.add(image.legacy_key);
    // Tudo que ainda pode estar em transição/ativo fica protegido.
    if (image.status !== 'rejected' && image.status !== 'deleting' && image.storage_path) {
      protectedPaths.add(image.storage_path);
    }
  }

  const cutoff = Date.now() - ctx.env.ORPHAN_GRACE_SECONDS * 1000;
  const maxDeletes = ctx.mode === 'lazy' ? LAZY_BATCH : Number.POSITIVE_INFINITY;
  let deleted = 0;

  for (const object of ledgerObjects) {
    if (deleted >= maxDeletes) break;
    // Nunca tocar em caminhos legados: apenas objetos UUID gerados pelo site.
    if (!UUID_OBJECT_PATTERN.test(object.path)) continue;
    if (protectedPaths.has(object.path)) continue;
    if (!isOlderThan(object.createdAt ?? object.updatedAt, cutoff)) continue;

    const ok = await removeObjects(ctx, ctx.buckets.originals, [object.path]);
    if (!ok) continue;
    await deleteLedgerEntry(ctx.supabase, ctx.buckets.originals, object.path).catch(() => undefined);
    ctx.summary.originalsOrphansRemoved += 1;
    deleted += 1;
  }
}

async function cleanupThumbnailOrphans(
  ctx: CleanupContext,
  images: ImagePathsRow[],
  ledgerObjects: BucketObject[],
): Promise<void> {
  const protectedPaths = new Set<string>();
  const removableForImage = new Set<string>();

  for (const image of images) {
    if (image.thumb_path) {
      if (image.status === 'available' || image.status === 'finalizing' || image.status === 'restoring') {
        protectedPaths.add(image.thumb_path);
      } else if (image.status === 'rejected' || image.status === 'archived' || image.status === 'deleting') {
        removableForImage.add(image.thumb_path);
      }
    }
    // Miniatura UUID da imagem arquivada/excluída que possa ter sobrado.
    if (image.status === 'archived' || image.status === 'deleting' || image.status === 'rejected') {
      removableForImage.add(`${image.id}.webp`);
    }
    if (image.status === 'available') {
      // A miniatura convencional de uma imagem disponível é sempre preservada.
      protectedPaths.add(`${image.id}.webp`);
    }
  }

  const cutoff = Date.now() - ctx.env.ORPHAN_GRACE_SECONDS * 1000;
  const maxDeletes = ctx.mode === 'lazy' ? LAZY_BATCH : Number.POSITIVE_INFINITY;
  let deleted = 0;

  for (const object of ledgerObjects) {
    if (deleted >= maxDeletes) break;
    if (protectedPaths.has(object.path)) continue;

    const shouldRemoveNow = removableForImage.has(object.path);
    if (!shouldRemoveNow && !isOlderThan(object.createdAt ?? object.updatedAt, cutoff)) continue;

    const ok = await removeObjects(ctx, ctx.buckets.thumbnails, [object.path]);
    if (!ok) continue;
    await deleteLedgerEntry(ctx.supabase, ctx.buckets.thumbnails, object.path).catch(() => undefined);
    ctx.summary.thumbnailsOrphansRemoved += 1;
    deleted += 1;
  }
}

async function runCleanup(mode: 'lazy' | 'full', supabase?: Client): Promise<CleanupSummary> {
  const env = getServerEnv();
  const client = supabase ?? createServiceRoleClient();
  const buckets = getBuckets(env);
  const ctx: CleanupContext = {
    supabase: client,
    env,
    buckets,
    mode,
    summary: createSummary(mode),
  };

  const usageBefore = await getStorageUsageBytes(client).catch(() => 0);

  await cleanupExpiredPending(ctx);
  await cleanupRejected(ctx);
  await cleanupDeleting(ctx);
  await cleanupStaleFinalizing(ctx);
  await reconcileArchiving(ctx);
  await reconcileRestoring(ctx);

  const images = await loadImagePaths(client);
  const [stagingObjects, thumbnailObjects] = await Promise.all([
    listAllBucketObjects(client, buckets.staging),
    listAllBucketObjects(client, buckets.thumbnails),
  ]);

  await cleanupStagingOrphans(ctx, images, stagingObjects);
  await cleanupThumbnailOrphans(ctx, images, thumbnailObjects);

  if (mode === 'full') {
    const originalsObjects = await listAllBucketObjects(client, buckets.originals);
    await cleanupOriginalsOrphans(ctx, images, originalsObjects);
    ctx.summary.ledger = await reconcileLedger(client, [
      buckets.originals,
      buckets.staging,
      buckets.thumbnails,
      buckets.archive,
    ]);
  } else {
    // Limpeza preguiçosa: pequeno lote de órfãos em upperbase (sem varredura completa do ledger).
    const originalsObjects = await listAllBucketObjects(client, buckets.originals);
    await cleanupOriginalsOrphans(ctx, images, originalsObjects);
  }

  const usageAfter = await getStorageUsageBytes(client).catch(() => usageBefore);
  ctx.summary.freedBytes = Math.max(0, usageBefore - usageAfter);
  return ctx.summary;
}

/** Executada no início de POST /api/uploads: lotes pequenos, sem varredura completa. */
export async function runLazyCleanup(supabase?: Client): Promise<CleanupSummary> {
  return runCleanup('lazy', supabase);
}

/** Executada pelo GET /api/cron/cleanup: varredura completa + reconciliação do ledger. */
export async function runFullCleanup(supabase?: Client): Promise<CleanupSummary> {
  return runCleanup('full', supabase);
}
