import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import { getServerEnv } from '@/lib/env';
import { THUMBNAIL_HEADROOM_BYTES } from '@/lib/images/validation';
import { calculateStorageStatus } from '@/lib/storage/capacity';
import type { Database, ImageRow } from '@/lib/supabase/database.types';
import type { StorageSnapshot } from '@/types/api';

type Client = SupabaseClient<Database>;

export type StorageStatus = StorageSnapshot;

const ACCEPTED_STATUSES: ImageRow['status'][] = [
  'available',
  'archiving',
  'archived',
  'restoring',
  'deleting',
];

export async function getStorageUsageBytes(supabase: Client): Promise<number> {
  const { data, error } = await supabase.rpc('storage_usage_bytes');
  if (error) {
    throw new Error(`Falha ao calcular uso de armazenamento: ${error.message}`);
  }
  return Number(data ?? 0);
}

export async function getAverageImageBytes(supabase: Client): Promise<number> {
  const env = getServerEnv();
  const { data, error } = await supabase
    .from('images')
    .select('size_bytes, thumb_size_bytes')
    .in('status', ACCEPTED_STATUSES)
    .gt('size_bytes', 0)
    .limit(5000);

  if (error) {
    throw new Error(`Falha ao calcular média de imagens: ${error.message}`);
  }

  const rows = (data ?? []) as Array<Pick<ImageRow, 'size_bytes' | 'thumb_size_bytes'>>;
  if (rows.length === 0) return env.PLANNING_AVERAGE_BYTES;

  const total = rows.reduce((sum, row) => {
    const original = Number(row.size_bytes);
    const thumbnail =
      row.thumb_size_bytes === null
        ? THUMBNAIL_HEADROOM_BYTES
        : Math.min(Number(row.thumb_size_bytes), THUMBNAIL_HEADROOM_BYTES);
    return sum + original + thumbnail;
  }, 0);

  return Math.max(1, Math.round(total / rows.length));
}

export async function getStorageStatus(supabase: Client): Promise<StorageStatus> {
  const env = getServerEnv();
  const [usedBytes, averageImageBytes] = await Promise.all([
    getStorageUsageBytes(supabase),
    getAverageImageBytes(supabase),
  ]);

  return calculateStorageStatus({
    usedBytes,
    limitBytes: env.STORAGE_LIMIT_BYTES,
    warningPercent: env.STORAGE_WARNING_PERCENT,
    averageImageBytes,
  });
}
