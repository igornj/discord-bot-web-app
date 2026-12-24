export const DEFAULT_BUCKETS = {
  originals: 'upperbase',
  staging: 'upperbase-staging',
  thumbnails: 'upperbase-thumbnails',
  archive: 'upperarchive',
} as const;

export interface Buckets {
  originals: string;
  staging: string;
  thumbnails: string;
  archive: string;
}

export interface BucketEnv {
  SUPABASE_ORIGINALS_BUCKET: string;
  SUPABASE_STAGING_BUCKET: string;
  SUPABASE_THUMBNAILS_BUCKET: string;
  SUPABASE_ARCHIVE_BUCKET: string;
}

export function getBuckets(env: BucketEnv): Buckets {
  return {
    originals: env.SUPABASE_ORIGINALS_BUCKET,
    staging: env.SUPABASE_STAGING_BUCKET,
    thumbnails: env.SUPABASE_THUMBNAILS_BUCKET,
    archive: env.SUPABASE_ARCHIVE_BUCKET,
  };
}

export const ALL_BUCKET_NAMES = [
  DEFAULT_BUCKETS.originals,
  DEFAULT_BUCKETS.staging,
  DEFAULT_BUCKETS.thumbnails,
  DEFAULT_BUCKETS.archive,
] as const;

export function isBucketName(value: string): boolean {
  return (ALL_BUCKET_NAMES as readonly string[]).includes(value);
}
