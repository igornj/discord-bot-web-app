import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import type { EligibleUser } from '@/lib/auth/require-user';
import { getServerEnv } from '@/lib/env';
import { AppError } from '@/lib/http/errors';
import { getBuckets } from '@/lib/storage/buckets';
import { createServiceRoleClient } from '@/lib/supabase/admin';
import type { Database, ImageRow } from '@/lib/supabase/database.types';

type Client = SupabaseClient<Database>;

export interface GalleryImageDTO {
  id: string;
  title: string;
  uploaderName: string | null;
  isLegacy: boolean;
  isOwner: boolean;
  canDelete: boolean;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  createdAt: string;
  finalizedAt: string | null;
  thumbnailUrl: string;
  originalUrl: string;
  downloadUrl: string;
}

export interface GalleryListResult {
  items: GalleryImageDTO[];
  nextCursor: string | null;
}

interface GalleryCursor {
  finalizedAt: string;
  id: string;
}

function encodeCursor(cursor: GalleryCursor): string {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
}

function decodeCursor(raw: string): GalleryCursor {
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as Partial<GalleryCursor>;
    if (
      typeof parsed.finalizedAt !== 'string' ||
      Number.isNaN(Date.parse(parsed.finalizedAt)) ||
      typeof parsed.id !== 'string' ||
      !/^[0-9a-f-]{36}$/i.test(parsed.id)
    ) {
      throw new Error('cursor inválido');
    }
    return { finalizedAt: parsed.finalizedAt, id: parsed.id };
  } catch {
    throw new AppError('VALIDATION_ERROR', 'Cursor inválido.');
  }
}

export function toGalleryImageDTO(
  row: ImageRow,
  user: EligibleUser,
  supabase: Client,
  buckets: { originals: string; thumbnails: string },
): GalleryImageDTO {
  const isLegacy = row.source === 'legacy_upperbase';
  const isOwner = !isLegacy && row.owner_discord_id === user.discordId;
  const canDelete = isOwner || user.access.canDeleteAny;
  const originalUrl = row.storage_path
    ? supabase.storage.from(buckets.originals).getPublicUrl(row.storage_path).data.publicUrl
    : '';
  const thumbnailUrl = row.thumb_path
    ? supabase.storage.from(buckets.thumbnails).getPublicUrl(row.thumb_path).data.publicUrl
    : originalUrl;

  return {
    id: row.id,
    title: row.title,
    uploaderName: isLegacy ? null : row.uploader_name,
    isLegacy,
    isOwner,
    canDelete,
    mimeType: row.mime_type,
    sizeBytes: Number(row.size_bytes),
    width: row.width,
    height: row.height,
    createdAt: row.created_at,
    finalizedAt: row.finalized_at,
    thumbnailUrl,
    originalUrl,
    downloadUrl: `/api/images/${row.id}/download`,
  };
}

export function mapAvailableImage(
  row: ImageRow,
  user: EligibleUser,
  supabase: Client = createServiceRoleClient(),
): GalleryImageDTO {
  const env = getServerEnv();
  return toGalleryImageDTO(row, user, supabase, getBuckets(env));
}

export async function listAvailableImages(options: {
  user: EligibleUser;
  cursor?: string | null;
  limit?: number;
  supabase?: Client;
}): Promise<GalleryListResult> {
  const env = getServerEnv();
  const buckets = getBuckets(env);
  const supabase = options.supabase ?? createServiceRoleClient();
  const limit = Math.min(Math.max(options.limit ?? 30, 1), 100);

  let query = supabase
    .from('images')
    .select('*')
    .eq('status', 'available')
    .order('finalized_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(limit + 1);

  if (options.cursor) {
    const cursor = decodeCursor(options.cursor);
    query = query.or(
      `finalized_at.lt.${cursor.finalizedAt},and(finalized_at.eq.${cursor.finalizedAt},id.lt.${cursor.id})`,
    );
  }

  const { data, error } = await query;
  if (error) {
    throw new AppError('PROCESSING_FAILED', undefined, { cause: error });
  }

  const rows = (data ?? []) as ImageRow[];
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const last = page.at(-1);

  return {
    items: page.map((row) => toGalleryImageDTO(row, options.user, supabase, buckets)),
    nextCursor:
      hasMore && last?.finalized_at
        ? encodeCursor({ finalizedAt: last.finalized_at, id: last.id })
        : null,
  };
}
