-- RAFIQ partner two-device binding and server-verified referral preview
create table if not exists public.rafiq_partner_devices (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.rafiq_partners(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  device_key uuid not null,
  device_label text not null default 'جهاز المركز',
  is_active boolean not null default true,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique (partner_id, device_key)
);
create index if not exists rafiq_partner_devices_partner_active_idx
  on public.rafiq_partner_devices(partner_id, is_active, last_seen_at desc);
alter table public.rafiq_partner_devices enable row level security;
drop policy if exists rafiq_partner_devices_admin_all on public.rafiq_partner_devices;
create policy rafiq_partner_devices_admin_all on public.rafiq_partner_devices
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists rafiq_partner_devices_staff_read on public.rafiq_partner_devices;
create policy rafiq_partner_devices_staff_read on public.rafiq_partner_devices
  for select to authenticated using (private.is_partner_user(partner_id) and user_id = auth.uid());

create or replace function public.rafiq_register_partner_device(
  p_partner_id uuid, p_device_key uuid, p_device_label text default 'جهاز المركز'
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v_count integer; v_id uuid;
begin
  if auth.uid() is null then raise exception 'authentication_required'; end if;
  if p_partner_id is null or p_device_key is null then raise exception 'device_identity_required'; end if;
  if not private.is_partner_user(p_partner_id) then raise exception 'partner_access_denied'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_partner_id::text, 0));
  select id into v_id from public.rafiq_partner_devices
    where partner_id=p_partner_id and device_key=p_device_key and is_active
    for update;
  if v_id is not null then
    update public.rafiq_partner_devices
      set user_id=auth.uid(), device_label=left(coalesce(nullif(trim(p_device_label),''),'جهاز المركز'),80),
          last_seen_at=now()
      where id=v_id;
    select count(*) into v_count from public.rafiq_partner_devices
      where partner_id=p_partner_id and is_active;
    return jsonb_build_object('allowed',true,'active_devices',v_count,'limit',2,'device_id',v_id);
  end if;
  select count(*) into v_count from public.rafiq_partner_devices
    where partner_id=p_partner_id and is_active;
  if v_count >= 2 then
    return jsonb_build_object('allowed',false,'active_devices',v_count,'limit',2);
  end if;
  insert into public.rafiq_partner_devices(partner_id,user_id,device_key,device_label)
    values(p_partner_id,auth.uid(),p_device_key,left(coalesce(nullif(trim(p_device_label),''),'جهاز المركز'),80))
    returning id into v_id;
  return jsonb_build_object('allowed',true,'active_devices',v_count+1,'limit',2,'device_id',v_id);
end;
$$;

create or replace function public.rafiq_admin_revoke_partner_device(p_device_id uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if not coalesce(public.is_admin(),false) then raise exception 'admin_only'; end if;
  update public.rafiq_partner_devices set is_active=false
    where id=p_device_id and is_active;
  return found;
end;
$$;
revoke all on function public.rafiq_register_partner_device(uuid,uuid,text) from public, anon;
grant execute on function public.rafiq_register_partner_device(uuid,uuid,text) to authenticated;
revoke all on function public.rafiq_admin_revoke_partner_device(uuid) from public, anon;
grant execute on function public.rafiq_admin_revoke_partner_device(uuid) to authenticated;
