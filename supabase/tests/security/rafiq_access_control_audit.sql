-- RAFIQ security regression checks. Read-only assertions; no data is changed.
do $audit$
declare
  v_bad text;
begin
  -- Every public table must enforce RLS.
  select string_agg(format('%I.%I', n.nspname, c.relname), ', ')
    into v_bad
  from pg_class c
  join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public' and c.relkind='r' and not c.relrowsecurity;
  if v_bad is not null then
    raise exception 'RLS disabled on public tables: %', v_bad;
  end if;

  -- Anonymous role must not read, modify, or delete public-schema tables.
  -- The only intended anonymous table operations are published-hospital SELECT
  -- and partner-application INSERT.
  select string_agg(c.relname, ', ')
    into v_bad
  from pg_class c
  join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public' and c.relkind='r'
    and (
      (has_table_privilege('anon',c.oid,'SELECT') and c.relname <> 'hospitals')
      or has_table_privilege('anon',c.oid,'UPDATE')
      or has_table_privilege('anon',c.oid,'DELETE')
      or (has_table_privilege('anon',c.oid,'INSERT') and c.relname <> 'rafiq_partner_applications')
    );
  if v_bad is not null then
    raise exception 'Unexpected anonymous table privileges: %', v_bad;
  end if;

  -- No anonymous execution of SECURITY DEFINER functions in public.
  select string_agg(p.proname, ', ')
    into v_bad
  from pg_proc p
  join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and p.prosecdef
    and has_function_privilege('anon',p.oid,'EXECUTE');
  if v_bad is not null then
    raise exception 'Anonymous can execute SECURITY DEFINER functions: %', v_bad;
  end if;

  -- Every authenticated-callable SECURITY DEFINER RPC must have an explicit
  -- admin/reviewer authorization gate. The two predicate helpers are excluded.
  select string_agg(p.proname, ', ')
    into v_bad
  from pg_proc p
  join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and p.prosecdef
    and has_function_privilege('authenticated',p.oid,'EXECUTE')
    and p.proname not in ('is_admin','rafig_can_review_discounts')
    and pg_get_functiondef(p.oid) not ilike '%is_admin()%'
    and pg_get_functiondef(p.oid) not ilike '%rafig_can_review_discounts()%';
  if v_bad is not null then
    raise exception 'Authenticated SECURITY DEFINER RPC lacks explicit admin/reviewer guard: %', v_bad;
  end if;

  -- Private documents bucket must remain private.
  if exists (select 1 from storage.buckets where id='private_documents' and public is true) then
    raise exception 'private_documents bucket is public';
  end if;

  -- Admin-only reporting views must not be selectable by public or signed-in
  -- non-admin users through direct grants.
  if exists (
    select 1 from pg_class c
    join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname in ('admin_application_folders','admin_application_folder_counts')
      and (has_table_privilege('anon',c.oid,'SELECT') or has_table_privilege('authenticated',c.oid,'SELECT'))
  ) then
    raise exception 'Admin reporting view has direct SELECT grants';
  end if;

  -- Self-service profile changes must preserve the role/status values.
  if not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='profiles'
      and policyname='Users can update safe profile fields'
      and with_check ilike '%current_app_role%'
      and with_check ilike '%current_app_status%'
  ) then
    raise exception 'Profile self-update policy does not preserve role and status';
  end if;
end
$audit$;

-- Operational status (review manually): MFA enrollment for active administrators.
select count(*) filter (where p.role='admin' and p.status='active') as active_admins,
       count(distinct f.user_id) filter (
         where p.role='admin' and p.status='active' and f.status='verified'
       ) as active_admins_with_verified_mfa
from public.profiles p
left join auth.mfa_factors f on f.user_id=p.id;
