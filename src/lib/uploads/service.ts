import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import type { EligibleUser } from '@/lib/auth/require-user';
import { getServerEnv } from '@/lib/env';
import { AppError, normalizeError } from '@/lib/http/errors';
import { sanitizeTitle } from '@/lib/images/title';
import { makeThumbnail } from '@/lib/images/thumbnail';
import {
  extensionFromPath,
  getImageTypeByMime,
  MAX_UPLOAD_BYTES,
  THUMBNAIL_HEADROOM_BYTES,
  validateImage,
} from '@/lib/images/validation';
import { getBuckets, type Buckets } from '@/lib/storage/buckets';
import { deleteLedgerEntry } from '@/lib/storage/ledger';
import { createServiceRoleClient } from '@/lib/supabase/admin';
import type { Database, ImageRow } from '@/lib/supabase/database.types';

type Client = SupabaseClient<Database>;

export interface ReserveUploadInput {
  user: EligibleUser;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

export interface ReservedUpload {
  image: ImageRow;
  upload: {
    bucket: string;
    path: string;
    token: string;
    signedUrl: string;
    expiresAt: string;
  };
}

/**
 * Valida o payload de reserva (título técnico, formato declarado e tamanho).
 */
export function validateReserveInput(input: {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}): { title: string; mimeType: string; ext: string; sizeBytes: number } {
  if (typeof input.fileName !== 'string' || input.fileName.trim().length === 0) {
    throw new AppError('VALIDATION_ERROR', 'Informe o nome do arquivo.');
  }
  if (typeof input.sizeBytes !== 'number' || !Number.isInteger(input.sizeBytes) || input.sizeBytes <= 0) {
    throw new AppError('VALIDATION_ERROR', 'Tamanho de arquivo inválido.');
  }
  if (input.sizeBytes > MAX_UPLOAD_BYTES) {
    throw new AppError('FILE_TOO_LARGE');
  }

  const imageType = getImageTypeByMime(input.mimeType);
  if (!imageType) {
    throw new AppError('INVALID_FILE_TYPE');
  }

  return {
    title: sanitizeTitle(input.fileName),
    mimeType: imageType.mime,
    ext: imageType.ext,
    sizeBytes: input.sizeBytes,
  };
}

export async function reserveUpload(
  input: ReserveUploadInput,
  supabase: Client = createServiceRoleClient(),
): Promise<ReservedUpload> {
  const env = getServerEnv();
  const buckets = getBuckets(env);
  const validated = validateReserveInput(input);

  const reservedBytes = validated.sizeBytes + THUMBNAIL_HEADROOM_BYTES;
  const expiresAt = new Date(Date.now() + env.UPLOAD_RESERVATION_TTL_SECONDS * 1000).toISOString();

  const { data, error } = await supabase.rpc('reserve_upload', {
    p_title: validated.title,
    p_owner_auth_id: input.user.authId,
    p_owner_discord_id: input.user.discordId,
    p_uploader_name: input.user.displayName,
    p_mime_type: validated.mimeType,
    p_ext: validated.ext,
    p_size_bytes: validated.sizeBytes,
    p_reserved_bytes: reservedBytes,
    p_expires_at: expiresAt,
    p_limit_bytes: env.STORAGE_LIMIT_BYTES,
  });

  if (error) {
    throw normalizeError(error, 'PROCESSING_FAILED');
  }

  const image = data as ImageRow;
  if (!image?.id || !image.staging_path) {
    throw new AppError('PROCESSING_FAILED');
  }

  const { data: signed, error: signError } = await supabase.storage
    .from(buckets.staging)
    .createSignedUploadUrl(image.staging_path, { upsert: false });

  if (signError || !signed) {
    // Libera a reserva se não foi possível emitir a URL assinada.
    await supabase
      .from('images')
      .update({
        status: 'rejected',
        reserved_bytes: 0,
        expires_at: null,
        staging_path: null,
      })
      .eq('id', image.id)
      .then(() => undefined, () => undefined);
    throw new AppError('PROCESSING_FAILED', undefined, { cause: signError });
  }

  return {
    image,
    upload: {
      bucket: buckets.staging,
      path: image.staging_path,
      token: signed.token,
      signedUrl: signed.signedUrl,
      expiresAt,
    },
  };
}

async function fetchImage(supabase: Client, imageId: string): Promise<ImageRow> {
  const { data, error } = await supabase.from('images').select('*').eq('id', imageId).maybeSingle();
  if (error) throw new AppError('PROCESSING_FAILED', undefined, { cause: error });
  if (!data) throw new AppError('NOT_FOUND');
  return data as ImageRow;
}

async function safeRemoveObject(supabase: Client, bucket: string, paths: string[]): Promise<void> {
  const validPaths = paths.filter(Boolean);
  if (validPaths.length === 0) return;
  try {
    await supabase.storage.from(bucket).remove(validPaths);
  } catch (error) {
    console.error(`[uploads] falha ao remover de ${bucket}:`, error);
  }
}

export async function markUploadRejected(
  supabase: Client,
  imageId: string,
  paths?: { bucket: string; objectPath: string | null }[],
): Promise<void> {
  for (const item of paths ?? []) {
    if (item.objectPath) {
      await deleteLedgerEntry(supabase, item.bucket, item.objectPath).catch(() => undefined);
    }
  }
  await supabase
    .from('images')
    .update({
      status: 'rejected',
      reserved_bytes: 0,
      expires_at: null,
      storage_path: null,
      thumb_path: null,
      staging_path: null,
    })
    .eq('id', imageId)
    .in('status', ['pending', 'finalizing', 'rejected']);
  await supabase.from('storage_objects').delete().eq('image_id', imageId);
}

/**
 * Finalização idempotente:
 * pending -> finalizing -> available | rejected.
 */
export async function completeUpload(
  imageId: string,
  user: EligibleUser,
  supabase: Client = createServiceRoleClient(),
): Promise<ImageRow> {
  const env = getServerEnv();
  const buckets: Buckets = getBuckets(env);

  const existing = await fetchImage(supabase, imageId);
  const isOwner = existing.owner_discord_id === user.discordId;
  if (!isOwner && !user.access.canDeleteAny) {
    throw new AppError('FORBIDDEN');
  }
  if (existing.source !== 'upload') {
    throw new AppError('INVALID_STATE');
  }
  if (existing.status === 'available') {
    return existing;
  }
  if (existing.status === 'rejected') {
    throw new AppError('INVALID_STATE');
  }

  const ext =
    extensionFromPath(existing.staging_path ?? '') ||
    getImageTypeByMime(existing.mime_type)?.ext ||
    '';
  if (!ext) {
    throw new AppError('INVALID_STATE');
  }

  const plannedStoragePath = `${existing.id}.${ext}`;
  const plannedThumbPath = `${existing.id}.webp`;

  const { data: begunData, error: beginError } = await supabase.rpc('begin_finalize_upload', {
    p_image_id: imageId,
    p_storage_path: plannedStoragePath,
    p_thumb_path: plannedThumbPath,
  });

  if (beginError) {
    const appError = normalizeError(beginError, 'PROCESSING_FAILED');
    if (appError.code === 'UPLOAD_EXPIRED') {
      const stagingPath = existing.staging_path;
      if (stagingPath) {
        await safeRemoveObject(supabase, buckets.staging, [stagingPath]);
      }
      await markUploadRejected(supabase, imageId, [
        { bucket: buckets.staging, objectPath: stagingPath },
      ]);
    }
    throw appError;
  }

  const begun = begunData as ImageRow;
  if (begun.status === 'available') {
    return begun;
  }

  const stagingPath = begun.staging_path;
  const storagePath = begun.storage_path ?? plannedStoragePath;
  const thumbPath = begun.thumb_path ?? plannedThumbPath;

  if (!stagingPath) {
    await markUploadRejected(supabase, imageId);
    throw new AppError('INVALID_STATE');
  }

  try {
    const { data: blob, error: downloadError } = await supabase.storage
      .from(buckets.staging)
      .download(stagingPath);

    if (downloadError || !blob) {
      throw new AppError('PROCESSING_FAILED', 'O arquivo enviado não foi encontrado.', {
        cause: downloadError,
      });
    }

    const buffer = Buffer.from(await blob.arrayBuffer());
    const validated = await validateImage(buffer, {
      maxBytes: MAX_UPLOAD_BYTES,
      expectedMime: begun.mime_type,
    });

    const thumbnail = await makeThumbnail(buffer);

    // Cópia server-side do staging privado para upperbase (nunca upload direto).
    const { error: copyError } = await supabase.storage
      .from(buckets.staging)
      .copy(stagingPath, storagePath, { destinationBucket: buckets.originals });

    if (copyError) {
      throw new AppError('PROCESSING_FAILED', 'Não foi possível salvar a imagem.', {
        cause: copyError,
      });
    }

    const { error: thumbError } = await supabase.storage
      .from(buckets.thumbnails)
      .upload(thumbPath, thumbnail.buffer, { contentType: 'image/webp', upsert: true });

    if (thumbError) {
      throw new AppError('PROCESSING_FAILED', 'Não foi possível salvar a miniatura.', {
        cause: thumbError,
      });
    }

    const { data: completedData, error: finalizeError } = await supabase.rpc(
      'complete_finalize_upload',
      {
        p_image_id: imageId,
        p_size_bytes: buffer.byteLength,
        p_thumb_size_bytes: thumbnail.sizeBytes,
        p_width: validated.width,
        p_height: validated.height,
        p_limit_bytes: env.STORAGE_LIMIT_BYTES,
      },
    );

    if (finalizeError) {
      throw normalizeError(finalizeError, 'PROCESSING_FAILED');
    }

    const completed = completedData as ImageRow;

    if (completed.status !== 'available') {
      await safeRemoveObject(supabase, buckets.originals, [storagePath]);
      await safeRemoveObject(supabase, buckets.thumbnails, [thumbPath]);
      await markUploadRejected(supabase, imageId, [
        { bucket: buckets.originals, objectPath: storagePath },
        { bucket: buckets.thumbnails, objectPath: thumbPath },
        { bucket: buckets.staging, objectPath: stagingPath },
      ]);
      throw new AppError('STORAGE_FULL');
    }

    // Limpeza do staging: se falhar, a reconciliação remove depois.
    await safeRemoveObject(supabase, buckets.staging, [stagingPath]);
    await deleteLedgerEntry(supabase, buckets.staging, stagingPath).catch(() => undefined);

    return completed;
  } catch (error) {
    const appError = normalizeError(error, 'PROCESSING_FAILED');

    await safeRemoveObject(supabase, buckets.originals, [storagePath]);
    await safeRemoveObject(supabase, buckets.thumbnails, [thumbPath]);
    await safeRemoveObject(supabase, buckets.staging, [stagingPath]);
    await markUploadRejected(supabase, imageId, [
      { bucket: buckets.originals, objectPath: storagePath },
      { bucket: buckets.thumbnails, objectPath: thumbPath },
      { bucket: buckets.staging, objectPath: stagingPath },
    ]);

    throw appError;
  }
}

/**
 * Cancela apenas uploads em estado `pending`.
 */
export async function cancelUpload(
  imageId: string,
  user: EligibleUser,
  supabase: Client = createServiceRoleClient(),
): Promise<void> {
  const env = getServerEnv();
  const buckets = getBuckets(env);
  const image = await fetchImage(supabase, imageId);

  const isOwner = image.owner_discord_id === user.discordId;
  if (!isOwner && !user.access.canDeleteAny) {
    throw new AppError('FORBIDDEN');
  }
  if (image.status !== 'pending') {
    throw new AppError(
      'INVALID_STATE',
      'Este upload não pode mais ser cancelado.',
    );
  }

  if (image.staging_path) {
    await safeRemoveObject(supabase, buckets.staging, [image.staging_path]);
    await deleteLedgerEntry(supabase, buckets.staging, image.staging_path).catch(() => undefined);
  }

  const { error } = await supabase
    .from('images')
    .delete()
    .eq('id', imageId)
    .eq('status', 'pending');

  if (error) {
    throw new AppError('PROCESSING_FAILED', undefined, { cause: error });
  }
}
