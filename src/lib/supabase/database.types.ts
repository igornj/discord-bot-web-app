export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type ImageSource = 'upload' | 'legacy_upperbase';

export type ImageStatus =
  | 'pending'
  | 'finalizing'
  | 'available'
  | 'archiving'
  | 'archived'
  | 'restoring'
  | 'rejected'
  | 'deleting';

export type StorageBucket =
  | 'upperbase'
  | 'upperbase-staging'
  | 'upperbase-thumbnails'
  | 'upperarchive';

export type StorageObjectKind =
  | 'original'
  | 'thumbnail'
  | 'staging'
  | 'archive'
  | 'legacy_unindexed';

export type ImageRow = {
  id: string;
  title: string;
  owner_auth_id: string | null;
  owner_discord_id: string | null;
  uploader_name: string | null;
  source: ImageSource;
  legacy_key: string | null;
  storage_path: string | null;
  thumb_path: string | null;
  staging_path: string | null;
  mime_type: string;
  size_bytes: number;
  thumb_size_bytes: number | null;
  width: number | null;
  height: number | null;
  status: ImageStatus;
  reserved_bytes: number;
  expires_at: string | null;
  created_at: string;
  finalized_at: string | null;
  finalizing_at: string | null;
  restoring_at: string | null;
  archived_at: string | null;
  archived_by_discord_id: string | null;
  archived_by_name: string | null;
}

type ImageInsert = Partial<ImageRow> &
  Pick<ImageRow, 'title' | 'mime_type' | 'size_bytes' | 'status'>;

export type StorageObjectRow = {
  id: string;
  bucket: StorageBucket;
  object_path: string;
  kind: StorageObjectKind;
  size_bytes: number;
  image_id: string | null;
  legacy_key: string | null;
  created_at: string;
  last_seen_at: string;
}

type StorageObjectInsert = Partial<StorageObjectRow> &
  Pick<StorageObjectRow, 'bucket' | 'object_path' | 'kind' | 'size_bytes'>;

export type RandomImageRow = {
  id: string;
  storage_path: string;
  mime_type: string;
  title: string;
  uploader_name: string | null;
  source: ImageSource;
}

export interface Database {
  public: {
    Tables: {
      images: {
        Row: ImageRow;
        Insert: ImageInsert;
        Update: Partial<ImageRow>;
        Relationships: [];
      };
      storage_objects: {
        Row: StorageObjectRow;
        Insert: StorageObjectInsert;
        Update: Partial<StorageObjectRow>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      storage_usage_bytes: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      reserve_upload: {
        Args: {
          p_title: string;
          p_owner_auth_id: string;
          p_owner_discord_id: string;
          p_uploader_name: string;
          p_mime_type: string;
          p_ext: string;
          p_size_bytes: number;
          p_reserved_bytes: number;
          p_expires_at: string;
          p_limit_bytes: number;
        };
        Returns: ImageRow;
      };
      begin_finalize_upload: {
        Args: {
          p_image_id: string;
          p_storage_path: string;
          p_thumb_path: string;
        };
        Returns: ImageRow;
      };
      complete_finalize_upload: {
        Args: {
          p_image_id: string;
          p_size_bytes: number;
          p_thumb_size_bytes: number;
          p_width: number;
          p_height: number;
          p_limit_bytes: number;
        };
        Returns: ImageRow;
      };
      begin_archive: {
        Args: {
          p_image_id: string;
          p_actor: string;
          p_actor_name?: string | null;
        };
        Returns: ImageRow;
      };
      complete_archive: {
        Args: { p_image_id: string };
        Returns: ImageRow;
      };
      begin_restore: {
        Args: {
          p_image_id: string;
          p_reserve_bytes: number;
          p_limit_bytes: number;
        };
        Returns: ImageRow;
      };
      complete_restore: {
        Args: {
          p_image_id: string;
          p_thumb_path: string;
          p_thumb_size_bytes: number;
          p_limit_bytes: number;
        };
        Returns: ImageRow;
      };
      abort_restore: {
        Args: { p_image_id: string };
        Returns: ImageRow;
      };
      begin_purge: {
        Args: { p_image_id: string };
        Returns: ImageRow;
      };
      complete_purge: {
        Args: { p_image_id: string };
        Returns: ImageRow | null;
      };
      get_random_image: {
        Args: Record<PropertyKey, never>;
        Returns: RandomImageRow[];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
