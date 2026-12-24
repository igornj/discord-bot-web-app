-- Upper Moments — esquema base
-- Tabelas de metadados (images) e ledger de armazenamento (storage_objects).
-- Buckets: upperbase (existente), upperbase-staging, upperbase-thumbnails, upperarchive.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- images
-- ---------------------------------------------------------------------------
create table if not exists public.images (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  owner_auth_id uuid null,
  owner_discord_id text null,
  uploader_name text null,
  source text not null default 'upload',
  legacy_key text null,
  storage_path text null,
  thumb_path text null,
  staging_path text null,
  mime_type text not null,
  size_bytes bigint not null default 0 check (size_bytes >= 0),
  thumb_size_bytes bigint null check (thumb_size_bytes is null or thumb_size_bytes >= 0),
  width integer null check (width is null or width > 0),
  height integer null check (height is null or height > 0),
  status text not null,
  reserved_bytes bigint not null default 0 check (reserved_bytes >= 0),
  expires_at timestamptz null,
  created_at timestamptz not null default now(),
  finalized_at timestamptz null,
  finalizing_at timestamptz null,
  restoring_at timestamptz null,
  archived_at timestamptz null,
  archived_by_discord_id text null,
  archived_by_name text null,
  constraint images_source_check check (source in ('upload', 'legacy_upperbase')),
  constraint images_status_check check (
    status in (
      'pending',
      'finalizing',
      'available',
      'archiving',
      'archived',
      'restoring',
      'rejected',
      'deleting'
    )
  ),
  constraint images_legacy_fields_check check (
    (
      source = 'legacy_upperbase'
      and legacy_key is not null
      and owner_auth_id is null
      and owner_discord_id is null
      and uploader_name is null
    )
    or (
      source = 'upload'
      and legacy_key is null
      and title is not null
      and owner_auth_id is not null
      and owner_discord_id is not null
      and uploader_name is not null
    )
  ),
  constraint images_storage_path_required_check check (
    status not in ('available', 'archiving', 'archived', 'restoring', 'deleting')
    or storage_path is not null
  )
);

create unique index if not exists images_legacy_key_unique
  on public.images (legacy_key)
  where legacy_key is not null;

create index if not exists images_status_finalized_idx
  on public.images (status, finalized_at desc, id desc);

create index if not exists images_owner_discord_idx
  on public.images (owner_discord_id);

create index if not exists images_status_expires_idx
  on public.images (status, expires_at);

create index if not exists images_status_finalizing_idx
  on public.images (status, finalizing_at);

create index if not exists images_status_archived_idx
  on public.images (status, archived_at desc, id desc);

-- ---------------------------------------------------------------------------
-- storage_objects (ledger)
-- ---------------------------------------------------------------------------
create table if not exists public.storage_objects (
  id uuid primary key default gen_random_uuid(),
  bucket text not null,
  object_path text not null,
  kind text not null,
  size_bytes bigint not null check (size_bytes >= 0),
  image_id uuid null references public.images (id) on delete set null,
  legacy_key text null,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  constraint storage_objects_bucket_check check (
    bucket in ('upperbase', 'upperbase-staging', 'upperbase-thumbnails', 'upperarchive')
  ),
  constraint storage_objects_kind_check check (
    kind in ('original', 'thumbnail', 'staging', 'archive', 'legacy_unindexed')
  ),
  constraint storage_objects_bucket_path_unique unique (bucket, object_path)
);

create index if not exists storage_objects_image_id_idx
  on public.storage_objects (image_id);

create index if not exists storage_objects_bucket_idx
  on public.storage_objects (bucket);

create index if not exists storage_objects_kind_idx
  on public.storage_objects (kind);

-- ---------------------------------------------------------------------------
-- RLS: nenhum acesso direto para anon/authenticated; apenas service role
-- ---------------------------------------------------------------------------
alter table public.images enable row level security;
alter table public.storage_objects enable row level security;

revoke all on table public.images from public, anon, authenticated;
revoke all on table public.storage_objects from public, anon, authenticated;
grant all on table public.images to service_role;
grant all on table public.storage_objects to service_role;

-- ---------------------------------------------------------------------------
-- Buckets
-- upperbase: existente; apenas ajustamos limites para novos uploads, sem
-- recriar, renomear ou tocar nos objetos existentes.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'upperbase',
    'upperbase',
    true,
    1048576,
    array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
  ),
  (
    'upperbase-staging',
    'upperbase-staging',
    false,
    1048576,
    array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
  ),
  (
    'upperbase-thumbnails',
    'upperbase-thumbnails',
    true,
    1048576,
    array['image/webp']
  ),
  (
    'upperarchive',
    'upperarchive',
    false,
    null,
    null
  )
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
