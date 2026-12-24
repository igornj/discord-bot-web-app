-- Upper Moments — funções transacionais, uso do teto e RPC do bot
-- Todas as funções internas são SECURITY DEFINER com search_path vazio e
-- execução restrita à service role. Apenas get_random_image() é executável
-- por anon.

-- ---------------------------------------------------------------------------
-- Uso de armazenamento: ledger + reservas ainda não convertidas
-- ---------------------------------------------------------------------------
create or replace function public.storage_usage_bytes()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select
    (
      coalesce((select pg_catalog.sum(so.size_bytes) from public.storage_objects so), 0)
      + coalesce(
        (select pg_catalog.sum(i.reserved_bytes) from public.images i where i.reserved_bytes > 0),
        0
      )
    )::bigint;
$$;

-- ---------------------------------------------------------------------------
-- Reserva de upload
-- ---------------------------------------------------------------------------
create or replace function public.reserve_upload(
  p_title text,
  p_owner_auth_id uuid,
  p_owner_discord_id text,
  p_uploader_name text,
  p_mime_type text,
  p_ext text,
  p_size_bytes bigint,
  p_reserved_bytes bigint,
  p_expires_at timestamptz,
  p_limit_bytes bigint
)
returns public.images
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := pg_catalog.gen_random_uuid();
  v_image public.images;
  v_usage bigint;
begin
  if p_size_bytes is null or p_size_bytes <= 0 then
    raise exception using message = 'INVALID_FILE_TYPE', errcode = 'P0001';
  end if;

  if p_ext is null or p_ext !~ '^[a-z0-9]{2,5}$' then
    raise exception using message = 'INVALID_FILE_TYPE', errcode = 'P0001';
  end if;

  if p_reserved_bytes is null or p_reserved_bytes < p_size_bytes then
    raise exception using message = 'INVALID_RESERVED_BYTES', errcode = 'P0001';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('upper_moments_storage'));

  v_usage := public.storage_usage_bytes();
  if v_usage + p_reserved_bytes > p_limit_bytes then
    raise exception using message = 'STORAGE_FULL', errcode = 'P0001';
  end if;

  insert into public.images (
    id,
    title,
    owner_auth_id,
    owner_discord_id,
    uploader_name,
    source,
    staging_path,
    mime_type,
    size_bytes,
    status,
    reserved_bytes,
    expires_at
  )
  values (
    v_id,
    p_title,
    p_owner_auth_id,
    p_owner_discord_id,
    p_uploader_name,
    'upload',
    v_id::text || '.' || p_ext,
    p_mime_type,
    p_size_bytes,
    'pending',
    p_reserved_bytes,
    p_expires_at
  )
  returning * into v_image;

  return v_image;
end;
$$;

-- ---------------------------------------------------------------------------
-- Finalização de upload (idempotente)
-- ---------------------------------------------------------------------------
create or replace function public.begin_finalize_upload(
  p_image_id uuid,
  p_storage_path text,
  p_thumb_path text
)
returns public.images
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_image public.images;
begin
  select * into v_image
  from public.images
  where id = p_image_id
  for update;

  if not found then
    raise exception using message = 'NOT_FOUND', errcode = 'P0001';
  end if;

  if v_image.status = 'available' then
    return v_image;
  end if;

  if v_image.status = 'finalizing' then
    raise exception using message = 'UPLOAD_IN_PROGRESS', errcode = 'P0001';
  end if;

  if v_image.status <> 'pending' then
    raise exception using message = 'INVALID_STATE', errcode = 'P0001';
  end if;

  if v_image.expires_at is not null and v_image.expires_at < pg_catalog.now() then
    raise exception using message = 'UPLOAD_EXPIRED', errcode = 'P0001';
  end if;

  update public.images
  set
    status = 'finalizing',
    finalizing_at = pg_catalog.now(),
    storage_path = p_storage_path,
    thumb_path = p_thumb_path
  where id = p_image_id
  returning * into v_image;

  return v_image;
end;
$$;

create or replace function public.complete_finalize_upload(
  p_image_id uuid,
  p_size_bytes bigint,
  p_thumb_size_bytes bigint,
  p_width integer,
  p_height integer,
  p_limit_bytes bigint
)
returns public.images
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_image public.images;
  v_other_bytes bigint;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('upper_moments_storage'));

  select * into v_image
  from public.images
  where id = p_image_id
  for update;

  if not found then
    raise exception using message = 'NOT_FOUND', errcode = 'P0001';
  end if;

  if v_image.status = 'available' then
    return v_image;
  end if;

  if v_image.status <> 'finalizing' then
    raise exception using message = 'INVALID_STATE', errcode = 'P0001';
  end if;

  select coalesce(pg_catalog.sum(so.size_bytes), 0)
  into v_other_bytes
  from public.storage_objects so;

  select v_other_bytes + coalesce(pg_catalog.sum(i.reserved_bytes), 0)
  into v_other_bytes
  from public.images i
  where i.id <> p_image_id and i.reserved_bytes > 0;

  if v_other_bytes + p_size_bytes + p_thumb_size_bytes > p_limit_bytes then
    update public.images
    set status = 'rejected', reserved_bytes = 0, expires_at = null
    where id = p_image_id
    returning * into v_image;

    return v_image;
  end if;

  insert into public.storage_objects (bucket, object_path, kind, size_bytes, image_id, legacy_key)
  values
    ('upperbase', v_image.storage_path, 'original', p_size_bytes, v_image.id, null),
    (
      'upperbase-thumbnails',
      v_image.thumb_path,
      'thumbnail',
      p_thumb_size_bytes,
      v_image.id,
      null
    ),
    ('upperbase-staging', v_image.staging_path, 'staging', p_size_bytes, v_image.id, null)
  on conflict (bucket, object_path) do update
  set
    kind = excluded.kind,
    size_bytes = excluded.size_bytes,
    image_id = excluded.image_id,
    last_seen_at = pg_catalog.now();

  update public.images
  set
    status = 'available',
    size_bytes = p_size_bytes,
    thumb_size_bytes = p_thumb_size_bytes,
    width = p_width,
    height = p_height,
    reserved_bytes = 0,
    expires_at = null,
    finalized_at = pg_catalog.now(),
    staging_path = null
  where id = p_image_id
  returning * into v_image;

  return v_image;
end;
$$;

-- ---------------------------------------------------------------------------
-- Arquivamento (exclusão pelo site)
-- ---------------------------------------------------------------------------
create or replace function public.begin_archive(
  p_image_id uuid,
  p_actor text,
  p_actor_name text default null
)
returns public.images
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_image public.images;
begin
  select * into v_image
  from public.images
  where id = p_image_id
  for update;

  if not found then
    raise exception using message = 'NOT_FOUND', errcode = 'P0001';
  end if;

  if v_image.status <> 'available' then
    raise exception using message = 'INVALID_STATE', errcode = 'P0001';
  end if;

  update public.images
  set
    status = 'archiving',
    archived_at = pg_catalog.now(),
    archived_by_discord_id = p_actor,
    archived_by_name = p_actor_name
  where id = p_image_id
  returning * into v_image;

  return v_image;
end;
$$;

create or replace function public.complete_archive(p_image_id uuid)
returns public.images
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_image public.images;
begin
  select * into v_image
  from public.images
  where id = p_image_id
  for update;

  if not found then
    raise exception using message = 'NOT_FOUND', errcode = 'P0001';
  end if;

  if v_image.status = 'archived' then
    return v_image;
  end if;

  if v_image.status <> 'archiving' then
    raise exception using message = 'INVALID_STATE', errcode = 'P0001';
  end if;

  update public.storage_objects
  set
    bucket = 'upperarchive',
    kind = 'archive',
    last_seen_at = pg_catalog.now()
  where bucket = 'upperbase'
    and object_path = v_image.storage_path;

  if not found then
    insert into public.storage_objects (bucket, object_path, kind, size_bytes, image_id, legacy_key)
    values (
      'upperarchive',
      v_image.storage_path,
      'archive',
      v_image.size_bytes,
      v_image.id,
      v_image.legacy_key
    )
    on conflict (bucket, object_path) do update
    set
      kind = 'archive',
      size_bytes = excluded.size_bytes,
      image_id = excluded.image_id,
      legacy_key = excluded.legacy_key,
      last_seen_at = pg_catalog.now();
  end if;

  delete from public.storage_objects
  where bucket = 'upperbase-thumbnails'
    and (
      image_id = v_image.id
      or (v_image.thumb_path is not null and object_path = v_image.thumb_path)
    );

  update public.images
  set
    status = 'archived',
    thumb_path = null,
    thumb_size_bytes = null
  where id = p_image_id
  returning * into v_image;

  return v_image;
end;
$$;

-- ---------------------------------------------------------------------------
-- Restauração
-- ---------------------------------------------------------------------------
create or replace function public.begin_restore(
  p_image_id uuid,
  p_reserve_bytes bigint,
  p_limit_bytes bigint
)
returns public.images
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_image public.images;
  v_usage bigint;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('upper_moments_storage'));

  select * into v_image
  from public.images
  where id = p_image_id
  for update;

  if not found then
    raise exception using message = 'NOT_FOUND', errcode = 'P0001';
  end if;

  if v_image.status = 'available' then
    return v_image;
  end if;

  if v_image.status <> 'archived' then
    raise exception using message = 'INVALID_STATE', errcode = 'P0001';
  end if;

  v_usage := public.storage_usage_bytes();
  if v_usage + p_reserve_bytes > p_limit_bytes then
    raise exception using message = 'STORAGE_FULL', errcode = 'P0001';
  end if;

  update public.images
  set status = 'restoring', reserved_bytes = p_reserve_bytes, restoring_at = pg_catalog.now()
  where id = p_image_id
  returning * into v_image;

  return v_image;
end;
$$;

create or replace function public.complete_restore(
  p_image_id uuid,
  p_thumb_path text,
  p_thumb_size_bytes bigint,
  p_limit_bytes bigint
)
returns public.images
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_image public.images;
  v_other_bytes bigint;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('upper_moments_storage'));

  select * into v_image
  from public.images
  where id = p_image_id
  for update;

  if not found then
    raise exception using message = 'NOT_FOUND', errcode = 'P0001';
  end if;

  if v_image.status = 'available' then
    return v_image;
  end if;

  if v_image.status <> 'restoring' then
    raise exception using message = 'INVALID_STATE', errcode = 'P0001';
  end if;

  select coalesce(pg_catalog.sum(so.size_bytes), 0)
  into v_other_bytes
  from public.storage_objects so;

  select v_other_bytes + coalesce(pg_catalog.sum(i.reserved_bytes), 0)
  into v_other_bytes
  from public.images i
  where i.id <> p_image_id and i.reserved_bytes > 0;

  if v_other_bytes + p_thumb_size_bytes > p_limit_bytes then
    raise exception using message = 'STORAGE_FULL', errcode = 'P0001';
  end if;

  update public.storage_objects
  set
    bucket = 'upperbase',
    kind = 'original',
    last_seen_at = pg_catalog.now()
  where bucket = 'upperarchive'
    and object_path = v_image.storage_path;

  if not found then
    insert into public.storage_objects (bucket, object_path, kind, size_bytes, image_id, legacy_key)
    values (
      'upperbase',
      v_image.storage_path,
      'original',
      v_image.size_bytes,
      v_image.id,
      v_image.legacy_key
    )
    on conflict (bucket, object_path) do update
    set
      kind = 'original',
      size_bytes = excluded.size_bytes,
      image_id = excluded.image_id,
      legacy_key = excluded.legacy_key,
      last_seen_at = pg_catalog.now();
  end if;

  delete from public.storage_objects
  where bucket = 'upperbase-thumbnails'
    and image_id = v_image.id;

  insert into public.storage_objects (bucket, object_path, kind, size_bytes, image_id, legacy_key)
  values (
    'upperbase-thumbnails',
    p_thumb_path,
    'thumbnail',
    p_thumb_size_bytes,
    v_image.id,
    v_image.legacy_key
  )
  on conflict (bucket, object_path) do update
  set
    kind = 'thumbnail',
    size_bytes = excluded.size_bytes,
    image_id = excluded.image_id,
    legacy_key = excluded.legacy_key,
    last_seen_at = pg_catalog.now();

  update public.images
  set
    status = 'available',
    thumb_path = p_thumb_path,
    thumb_size_bytes = p_thumb_size_bytes,
    reserved_bytes = 0,
    restoring_at = null,
    archived_at = null,
    archived_by_discord_id = null,
    archived_by_name = null
  where id = p_image_id
  returning * into v_image;

  return v_image;
end;
$$;

create or replace function public.abort_restore(p_image_id uuid)
returns public.images
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_image public.images;
begin
  select * into v_image
  from public.images
  where id = p_image_id
  for update;

  if not found then
    raise exception using message = 'NOT_FOUND', errcode = 'P0001';
  end if;

  if v_image.status <> 'restoring' then
    raise exception using message = 'INVALID_STATE', errcode = 'P0001';
  end if;

  update public.images
  set
    status = 'archived',
    reserved_bytes = 0,
    restoring_at = null,
    thumb_path = null,
    thumb_size_bytes = null
  where id = p_image_id
  returning * into v_image;

  return v_image;
end;
$$;

-- ---------------------------------------------------------------------------
-- Exclusão permanente (purga do archive)
-- ---------------------------------------------------------------------------
create or replace function public.begin_purge(p_image_id uuid)
returns public.images
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_image public.images;
begin
  select * into v_image
  from public.images
  where id = p_image_id
  for update;

  if not found then
    raise exception using message = 'NOT_FOUND', errcode = 'P0001';
  end if;

  if v_image.status = 'deleting' then
    return v_image;
  end if;

  if v_image.status <> 'archived' then
    raise exception using message = 'INVALID_STATE', errcode = 'P0001';
  end if;

  update public.images
  set status = 'deleting', reserved_bytes = 0
  where id = p_image_id
  returning * into v_image;

  return v_image;
end;
$$;

create or replace function public.complete_purge(p_image_id uuid)
returns public.images
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_image public.images;
begin
  select * into v_image
  from public.images
  where id = p_image_id
  for update;

  if not found then
    return null;
  end if;

  if v_image.status <> 'deleting' then
    raise exception using message = 'INVALID_STATE', errcode = 'P0001';
  end if;

  delete from public.storage_objects
  where bucket = 'upperarchive'
    and object_path = v_image.storage_path;

  delete from public.storage_objects
  where image_id = v_image.id;

  delete from public.images
  where id = v_image.id;

  return v_image;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC pública para o bot: sorteia uma imagem disponível
-- ---------------------------------------------------------------------------
create or replace function public.get_random_image()
returns table (
  id uuid,
  storage_path text,
  mime_type text,
  title text,
  uploader_name text,
  source text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    i.id,
    i.storage_path,
    i.mime_type,
    i.title,
    i.uploader_name,
    i.source
  from public.images i
  where i.status = 'available'
    and i.storage_path is not null
  order by pg_catalog.random()
  limit 1;
$$;

-- ---------------------------------------------------------------------------
-- Permissões
-- ---------------------------------------------------------------------------
revoke all on function public.storage_usage_bytes() from public, anon, authenticated;
grant execute on function public.storage_usage_bytes() to service_role;

revoke all on function public.reserve_upload(text, uuid, text, text, text, text, bigint, bigint, timestamptz, bigint)
  from public, anon, authenticated;
grant execute on function public.reserve_upload(text, uuid, text, text, text, text, bigint, bigint, timestamptz, bigint)
  to service_role;

revoke all on function public.begin_finalize_upload(uuid, text, text) from public, anon, authenticated;
grant execute on function public.begin_finalize_upload(uuid, text, text) to service_role;

revoke all on function public.complete_finalize_upload(uuid, bigint, bigint, integer, integer, bigint)
  from public, anon, authenticated;
grant execute on function public.complete_finalize_upload(uuid, bigint, bigint, integer, integer, bigint)
  to service_role;

revoke all on function public.begin_archive(uuid, text, text) from public, anon, authenticated;
grant execute on function public.begin_archive(uuid, text, text) to service_role;

revoke all on function public.complete_archive(uuid) from public, anon, authenticated;
grant execute on function public.complete_archive(uuid) to service_role;

revoke all on function public.begin_restore(uuid, bigint, bigint) from public, anon, authenticated;
grant execute on function public.begin_restore(uuid, bigint, bigint) to service_role;

revoke all on function public.complete_restore(uuid, text, bigint, bigint) from public, anon, authenticated;
grant execute on function public.complete_restore(uuid, text, bigint, bigint) to service_role;

revoke all on function public.abort_restore(uuid) from public, anon, authenticated;
grant execute on function public.abort_restore(uuid) to service_role;

revoke all on function public.begin_purge(uuid) from public, anon, authenticated;
grant execute on function public.begin_purge(uuid) to service_role;

revoke all on function public.complete_purge(uuid) from public, anon, authenticated;
grant execute on function public.complete_purge(uuid) to service_role;

revoke all on function public.get_random_image() from public, anon, authenticated, service_role;
grant execute on function public.get_random_image() to anon;
