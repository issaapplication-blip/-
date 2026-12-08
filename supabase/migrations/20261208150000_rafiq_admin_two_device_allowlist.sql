-- RAFIQ manager device allowlist: one phone + one computer (maximum two)
create table if not exists public.rafiq_admin_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_key uuid not null,
  device_label text not null default 'جهاز المدير',
  is_active boolean not null default true,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique (user_id, device_key)
);
create index if not exists rafiq_admin_devices_user_active_idx
  on public.rafiq_admin_devices(user_id, is_active, last_seen_at desc);

create table if not exists public.rafiq_admin_device_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_key uuid not null,
  device_label text not null default 'جهاز المدير',
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  requested_at timestamptz not null default now(),
  reviewed_at timestamptz,
  unique (user_id, device_key)
);
alter table public.rafiq_admin_devices enable row level security;
alter table public.rafiq_admin_device_requests enable row level security;

drop policy if exists rafiq_admin_devices_read_self on public.rafiq_admin_devices;
create policy rafiq_admin_devices_read_self on public.rafiq_admin_devices
  for select to authenticated using (user_id = (select auth.uid()) and coalesce(public.is_admin(),false));
drop policy if exists rafiq_admin_device_requests_read_self on public.rafiq_admin_device_requests;
create policy rafiq_admin_device_requests_read_self on public.rafiq_admin_device_requests
  for select to authenticated using (user_id = (select auth.uid()) and coalesce(public.is_admin(),false));
grant select on public.rafiq_admin_devices, public.rafiq_admin_device_requests to authenticated;

create or replace function public.rafiq_register_admin_device(
  p_device_key uuid, p_device_label text default 'جهاز المدير'
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_device_id uuid;
  v_count integer;
begin
  if v_user is null or not coalesce(public.is_admin(),false) then
    raise exception 'admin_only';
  end if;
  if p_device_key is null then raise exception 'device_identity_required'; end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 0));

  select id into v_device_id
    from public.rafiq_admin_devices
    where user_id=v_user and device_key=p_device_key and is_active
    for update;
  if v_device_id is not null then
    update public.rafiq_admin_devices set
      device_label=left(coalesce(nullif(trim(p_device_label),''),'جهاز المدير'),80),
      last_seen_at=now()
      where id=v_device_id;
    select count(*) into v_count from public.rafiq_admin_devices
      where user_id=v_user and is_active;
    return jsonb_build_object('allowed',true,'active_devices',v_count,'limit',2,'device_id',v_device_id);
  end if;

  select count(*) into v_count from public.rafiq_admin_devices
    where user_id=v_user and is_active;
  if v_count=0 then
    insert into public.rafiq_admin_devices(user_id,device_key,device_label)
      values(v_user,p_device_key,left(coalesce(nullif(trim(p_device_label),''),'جهاز المدير'),80))
      returning id into v_device_id;
    return jsonb_build_object('allowed',true,'active_devices',1,'limit',2,'device_id',v_device_id,'first_device',true);
  end if;

  insert into public.rafiq_admin_device_requests(user_id,device_key,device_label,status,requested_at,reviewed_at)
    values(v_user,p_device_key,left(coalesce(nullif(trim(p_device_label),''),'جهاز المدير'),80),'pending',now(),null)
    on conflict (user_id,device_key) do update set
      device_label=excluded.device_label,status='pending',requested_at=now(),reviewed_at=null;
  return jsonb_build_object('allowed',false,'approval_required',true,'active_devices',v_count,'limit',2);
end;
$$;

create or replace function public.rafiq_approve_admin_device(
  p_request_id uuid, p_approver_device_key uuid
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_request public.rafiq_admin_device_requests%rowtype;
  v_count integer;
  v_device_id uuid;
begin
  if v_user is null or not coalesce(public.is_admin(),false) then raise exception 'admin_only'; end if;
  if p_approver_device_key is null or not exists (
    select 1 from public.rafiq_admin_devices d
    where d.user_id=v_user and d.device_key=p_approver_device_key and d.is_active
  ) then raise exception 'approval_device_not_authorized'; end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 0));
  select * into v_request from public.rafiq_admin_device_requests
    where id=p_request_id and user_id=v_user and status='pending'
    for update;
  if not found then raise exception 'device_request_not_found'; end if;

  select count(*) into v_count from public.rafiq_admin_devices
    where user_id=v_user and is_active;
  if v_count >= 2 then
    return jsonb_build_object('approved',false,'reason','device_limit_reached','active_devices',v_count,'limit',2);
  end if;

  insert into public.rafiq_admin_devices(user_id,device_key,device_label,is_active,last_seen_at)
    values(v_user,v_request.device_key,v_request.device_label,true,now())
    on conflict (user_id,device_key) do update set
      device_label=excluded.device_label,is_active=true,last_seen_at=now();
  update public.rafiq_admin_device_requests set status='approved',reviewed_at=now() where id=v_request.id;
  select id into v_device_id from public.rafiq_admin_devices
    where user_id=v_user and device_key=v_request.device_key;
  return jsonb_build_object('approved',true,'device_id',v_device_id,'active_devices',v_count+1,'limit',2);
end;
$$;

create or replace function public.rafiq_revoke_admin_device(
  p_device_id uuid, p_current_device_key uuid
) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null or not coalesce(public.is_admin(),false) then raise exception 'admin_only'; end if;
  if p_current_device_key is null or not exists (
    select 1 from public.rafiq_admin_devices d
    where d.user_id=v_user and d.device_key=p_current_device_key and d.is_active
  ) then raise exception 'current_device_not_authorized'; end if;
  update public.rafiq_admin_devices set is_active=false
    where id=p_device_id and user_id=v_user and is_active and device_key<>p_current_device_key;
  return found;
end;
$$;

revoke all on function public.rafiq_register_admin_device(uuid,text) from public, anon;
grant execute on function public.rafiq_register_admin_device(uuid,text) to authenticated;
revoke all on function public.rafiq_approve_admin_device(uuid,uuid) from public, anon;
grant execute on function public.rafiq_approve_admin_device(uuid,uuid) to authenticated;
revoke all on function public.rafiq_revoke_admin_device(uuid,uuid) from public, anon;
grant execute on function public.rafiq_revoke_admin_device(uuid,uuid) to authenticated;
