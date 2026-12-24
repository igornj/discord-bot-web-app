import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import type { EligibleUser } from '@/lib/auth/require-user';
import { getServerEnv } from '@/lib/env';
import { AppError, normalizeError } from '@/lib/http/errors';
import { makeThumbnail } from '@/lib/images/thumbnail';
import { THUMBNAIL_HEADROOM_BYTES, validateImage } from '@/lib/images/validation';
import { getBuckets } from '@/lib/storage/buckets';
import { createServiceRoleClient } from '@/lib/supabase/admin';
import type { Database, ImageRow } from '@/lib/supabase/database.types';

type Client = SupabaseClient<Database>;

export interface ArchivedImageDTO {
  id: string;
  title: string;
  uploaderName: string | null;
  isLegacy: boolean;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  createdAt: string;
  finalizedAt: string | null;
  archivedAt: string | null;
  archivedByName: string | null;
  archivedByDiscordId: string | null;
  previewUrl: string | null;
}

export interface ArchiveListResult {
  items: ArchivedImageDTO[];
  nextCursor: string | null;
  archiveBytes: number;
}

interface ArchiveCursor {
  archivedAt: string;
  id: string;
}

function encodeCursor(cursor: ArchiveCursor): string {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
}

function decodeCursor(raw: string): ArchiveCursor {
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as Partial<ArchiveCursor>;
    if (
      typeof parsed.archivedAt !== 'string' ||
      Number.isNaN(Date.parse(parsed.archivedAt)) ||
      typeof parsed.id !== 'string' ||
      !/^[0-9a-f-]{36}$/i.test(parsed.id)
    ) {
      throw new Error('cursor inválido');
    }
    return { archivedAt: parsed.archivedAt, id: parsed.id };
  } catch {
    throw new AppError('VALIDATION_ERROR', 'Cursor inválido.');
  }
}

async function getImage(supabase: Client, imageId: string): Promise<ImageRow> {
  const { data, error } = await supabase.from('images').select('*').eq('id', imageId).maybeSingle();
  if (error) throw new AppError('PROCESSING_FAILED', undefined, { cause: error });
  if (!data) throw new AppError('NOT_FOUND');
  return data as ImageRow;
}

/** Arquiva (exclusão pelo site): dono ou admin. */
export async function archiveImage(
  imageId: string,
  user: EligibleUser,
  supabase: Client = createServiceRoleClient(),
): Promise<ImageRow> {
  const env = getServerEnv();
  const buckets = getBuckets(env);
  const image = await getImage(supabase, imageId);

  const isOwner = image.owner_discord_id !== null && image.owner_discord_id === user.discordId;
  if (!isOwner && !user.access.canDeleteAny) {
    throw new AppError('FORBIDDEN', 'Você só pode excluir imagens enviadas por você.');
  }

  const { data: archivingData, error: beginError } = await supabase.rpc('begin_archive', {
    p_image_id: imageId,
    p_actor: user.discordId,
    p_actor_name: user.displayName,
  });
  if (beginError) {
    throw normalizeError(beginError, 'PROCESSING_FAILED');
  }
  const archiving = archivingData as ImageRow;
  if (!archiving.storage_path) {
    throw new AppError('INVALID_STATE');
  }

  const { error: moveError } = await supabase.storage
    .from(buckets.originals)
    .move(archiving.storage_path, archiving.storage_path, {
      destinationBucket: buckets.archive,
    });
  if (moveError) {
    throw new AppError('PROCESSING_FAILED', 'Não foi possível mover a imagem para o arquivo.', {
      cause: moveError,
    });
  }

  if (archiving.thumb_path) {
    const { error: thumbError } = await supabase.storage
      .from(buckets.thumbnails)
      .remove([archiving.thumb_path]);
    if (thumbError) {
      // O original já está no archive. Completamos o arquivamento e a miniatura
      // órfã será removida pela limpeza (nunca é referenciada por available).
      console.error('[archive] falha ao remover miniatura:', thumbError);
    }
  }

  const { data: archivedData, error: completeError } = await supabase.rpc('complete_archive', {
    p_image_id: imageId,
  });
  if (completeError) {
    throw normalizeError(completeError, 'PROCESSING_FAILED');
  }

  return archivedData as ImageRow;
}

/** Lista imagens arquivadas com prévias via URL assinada temporária. */
export async function listArchive(
  options: {
    cursor?: string | null;
    limit?: number;
    supabase?: Client;
  } = {},
): Promise<ArchiveListResult> {
  const env = getServerEnv();
  const buckets = getBuckets(env);
  const supabase = options.supabase ?? createServiceRoleClient();
  const limit = Math.min(Math.max(options.limit ?? 30, 1), 100);

  let query = supabase
    .from('images')
    .select('*')
    .eq('status', 'archived')
    .order('archived_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(limit + 1);

  if (options.cursor) {
    const cursor = decodeCursor(options.cursor);
    query = query.or(
      `archived_at.lt.${cursor.archivedAt},and(archived_at.eq.${cursor.archivedAt},id.lt.${cursor.id})`,
    );
  }

  const { data, error } = await query;
  if (error) {
    throw new AppError('PROCESSING_FAILED', undefined, { cause: error });
  }

  const rows = (data ?? []) as ImageRow[];
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;

  const previewUrls = new Map<string, string>();
  const paths = page.map((row) => row.storage_path).filter((path): path is string => Boolean(path));
  if (paths.length > 0) {
    const { data: signed, error: signError } = await supabase.storage
      .from(buckets.archive)
      .createSignedUrls(paths, 3600);
    if (!signError && signed) {
      for (const item of signed) {
        if (item.path && item.signedUrl) {
          previewUrls.set(item.path, item.signedUrl);
        }
      }
    }
  }

  const { data: archiveRows, error: archiveBytesError } = await supabase
    .from('storage_objects')
    .select('size_bytes')
    .eq('bucket', buckets.archive as 'upperarchive');
  if (archiveBytesError) {
    throw new AppError('PROCESSING_FAILED', undefined, { cause: archiveBytesError });
  }
  const archiveBytes = ((archiveRows ?? []) as Array<{ size_bytes: number }>).reduce(
    (sum, row) => sum + Number(row.size_bytes),
    0,
  );

  const last = page.at(-1);
  const items: ArchivedImageDTO[] = page.map((row) => ({
    id: row.id,
    title: row.title,
    uploaderName: row.uploader_name,
    isLegacy: row.source === 'legacy_upperbase',
    mimeType: row.mime_type,
    sizeBytes: Number(row.size_bytes),
    width: row.width,
    height: row.height,
    createdAt: row.created_at,
    finalizedAt: row.finalized_at,
    archivedAt: row.archived_at,
    archivedByName: row.archived_by_name,
    archivedByDiscordId: row.archived_by_discord_id,
    previewUrl: row.storage_path ? (previewUrls.get(row.storage_path) ?? null) : null,
  }));

  return {
    items,
    nextCursor:
      hasMore && last?.archived_at
        ? encodeCursor({ archivedAt: last.archived_at, id: last.id })
        : null,
    archiveBytes,
  };
}

/** Restaura imagem do archive para a galeria (apenas admin). */
export async function restoreImage(
  imageId: string,
  _admin: EligibleUser,
  supabase: Client = createServiceRoleClient(),
): Promise<ImageRow> {
  const env = getServerEnv();
  const buckets = getBuckets(env);
  const image = await getImage(supabase, imageId);

  if (image.status === 'available') return image;
  if (image.status !== 'archived') {
    throw new AppError('INVALID_STATE');
  }
  if (!image.storage_path) {
    throw new AppError('INVALID_STATE');
  }

  const { data: restoringData, error: beginError } = await supabase.rpc('begin_restore', {
    p_image_id: imageId,
    p_reserve_bytes: THUMBNAIL_HEADROOM_BYTES,
    p_limit_bytes: env.STORAGE_LIMIT_BYTES,
  });
  if (beginError) {
    const appError = normalizeError(beginError, 'RESTORE_FAILED');
    throw appError;
  }

  const restoring = restoringData as ImageRow;
  if (restoring.status === 'available') return restoring;
  const storagePath = restoring.storage_path;
  if (!storagePath) {
    await supabase.rpc('abort_restore', { p_image_id: imageId }).then(() => undefined, () => undefined);
    throw new AppError('RESTORE_FAILED');
  }

  const thumbPath = `${image.id}.webp`;
  let movedToOriginals = false;
  let thumbUploaded = false;

  try {
    const { error: moveError } = await supabase.storage
      .from(buckets.archive)
      .move(storagePath, storagePath, { destinationBucket: buckets.originals });
    if (moveError) {
      throw new AppError('RESTORE_FAILED', undefined, { cause: moveError });
    }
    movedToOriginals = true;

    const { data: blob, error: downloadError } = await supabase.storage
      .from(buckets.originals)
      .download(storagePath);
    if (downloadError || !blob) {
      throw new AppError('RESTORE_FAILED', undefined, { cause: downloadError });
    }

    const buffer = Buffer.from(await blob.arrayBuffer());
    await validateImage(buffer, { expectedMime: restoring.mime_type });
    const thumbnail = await makeThumbnail(buffer);

    const { error: thumbError } = await supabase.storage
      .from(buckets.thumbnails)
      .upload(thumbPath, thumbnail.buffer, { contentType: 'image/webp', upsert: true });
    if (thumbError) {
      throw new AppError('RESTORE_FAILED', undefined, { cause: thumbError });
    }
    thumbUploaded = true;

    const { data: restoredData, error: completeError } = await supabase.rpc('complete_restore', {
      p_image_id: imageId,
      p_thumb_path: thumbPath,
      p_thumb_size_bytes: thumbnail.sizeBytes,
      p_limit_bytes: env.STORAGE_LIMIT_BYTES,
    });
    if (completeError) {
      const appError = normalizeError(completeError, 'RESTORE_FAILED');
      throw appError;
    }

    return restoredData as ImageRow;
  } catch (error) {
    // Reversão best-effort: devolve o original ao archive e remove miniatura.
    if (thumbUploaded) {
      await supabase.storage.from(buckets.thumbnails).remove([thumbPath]);
    }
    if (movedToOriginals) {
      const { error: revertError } = await supabase.storage
        .from(buckets.originals)
        .move(storagePath, storagePath, { destinationBucket: buckets.archive });
      if (revertError) {
        console.error('[archive] falha ao reverter movimentação de restauração:', revertError);
        throw normalizeError(error, 'RESTORE_FAILED');
      }
    }
    await supabase.rpc('abort_restore', { p_image_id: imageId }).then(() => undefined, () => undefined);
    throw normalizeError(error, 'RESTORE_FAILED');
  }
}

/** Exclui permanentemente um item arquivado (apenas admin). */
export async function purgeArchivedImage(
  imageId: string,
  _admin: EligibleUser,
  supabase: Client = createServiceRoleClient(),
): Promise<{ freedBytes: number }> {
  const env = getServerEnv();
  const buckets = getBuckets(env);
  const image = await getImage(supabase, imageId);

  if (image.status !== 'archived' && image.status !== 'deleting') {
    throw new AppError('INVALID_STATE');
  }
  if (!image.storage_path) {
    throw new AppError('INVALID_STATE');
  }

  const { data: deletingData, error: beginError } = await supabase.rpc('begin_purge', {
    p_image_id: imageId,
  });
  if (beginError) {
    throw normalizeError(beginError, 'PROCESSING_FAILED');
  }
  const deleting = deletingData as ImageRow;
  const storagePath = deleting.storage_path ?? image.storage_path;

  const { error: removeError } = await supabase.storage
    .from(buckets.archive)
    .remove([storagePath]);
  if (removeError) {
    throw new AppError('PROCESSING_FAILED', 'Não foi possível excluir o arquivo permanentemente.', {
      cause: removeError,
    });
  }

  const { error: completeError } = await supabase.rpc('complete_purge', {
    p_image_id: imageId,
  });
  if (completeError) {
    throw normalizeError(completeError, 'PROCESSING_FAILED');
  }

  return { freedBytes: Number(image.size_bytes) };
}
