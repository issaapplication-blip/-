-- Keep the partner device RPCs as SECURITY INVOKER API wrappers.
-- Privileged implementation stays in the non-exposed private schema with explicit authorization checks.
begin;

create or replace function private.register_partner_device(
  p_partner_id uuid,
  p_device_key uuid,
  p_device_label text default 'جهاز المركز'
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
  v_id uuid;
begin
  if auth.uid() is null then raise exception 'authentication_required'; end if;
  if p_partner_id is null or p_device_key is null then raise exception 'device_identity_required'; end if;
  if not private.is_partner_user(p_partner_id) then raise exception 'partner_access_denied'; end if;

  perform pg_advisory_xact_lock(hashtextextended(p_partner_id::text, 0));

  select id into v_id
  from public.rafiq_partner_devices
  where partner_id = p_partner_id and device_key = p_device_key and is_active
  for update;

  if v_id is not null then
    update public.rafiq_partner_devices
    set user_id = auth.uid(),
        device_label = left(coalesce(nullif(trim(p_device_label), ''), 'جهاز المركز'), 80),
        last_seen_at = now()
    where id = v_id;

    select count(*) into v_count
    from public.rafiq_partner_devices
    where partner_id = p_partner_id and is_active;

    return jsonb_build_object('allowed', true, 'active_devices', v_count, 'limit', 2, 'device_id', v_id);
  end if;

  select count(*) into v_count
  from public.rafiq_partner_devices
  where partner_id = p_partner_id and is_active;

  if v_count >= 2 then
    return jsonb_build_object('allowed', false, 'active_devices', v_count, 'limit', 2);
  end if;

  insert into public.rafiq_partner_devices(partner_id, user_id, device_key, device_label)
  values (p_partner_id, auth.uid(), p_device_key,
          left(coalesce(nullif(trim(p_device_label), ''), 'جهاز المركز'), 80))
  returning id into v_id;

  return jsonb_build_object('allowed', true, 'active_devices', v_count + 1, 'limit', 2, 'device_id', v_id);
end;
$$;

revoke all on function private.register_partner_device(uuid, uuid, text) from public, anon;
grant execute on function private.register_partner_device(uuid, uuid, text) to authenticated;

create or replace function public.rafiq_register_partner_device(
  p_partner_id uuid,
  p_device_key uuid,
  p_device_label text default 'جهاز المركز'
) returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.register_partner_device(p_partner_id, p_device_key, p_device_label);
$$;

revoke all on function public.rafiq_register_partner_device(uuid, uuid, text) from public, anon;
grant execute on function public.rafiq_register_partner_device(uuid, uuid, text) to authenticated;

create or replace function private.admin_revoke_partner_device(p_device_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not coalesce(public.is_admin(), false) then raise exception 'admin_only'; end if;
  update public.rafiq_partner_devices set is_active = false where id = p_device_id and is_active;
  return found;
end;
$$;

revoke all on function private.admin_revoke_partner_device(uuid) from public, anon;
grant execute on function private.admin_revoke_partner_device(uuid) to authenticated;

create or replace function public.rafiq_admin_revoke_partner_device(p_device_id uuid)
returns boolean
language sql
security invoker
set search_path = ''
as $$
  select private.admin_revoke_partner_device(p_device_id);
$$;

revoke all on function public.rafiq_admin_revoke_partner_device(uuid) from public, anon;
grant execute on function public.rafiq_admin_revoke_partner_device(uuid) to authenticated;

commit;
