-- Staged hardening only: require AAL2 for every administrator action.
-- Do NOT apply until every active administrator has enrolled and verified MFA.
-- The preflight aborts safely rather than locking administrators out.

do $preflight$
declare
  v_active_admins integer;
  v_admins_with_mfa integer;
begin
  select count(*) into v_active_admins
  from public.profiles
  where lower(coalesce(role,''))='admin'
    and lower(coalesce(status,''))='active';

  select count(distinct f.user_id) into v_admins_with_mfa
  from auth.mfa_factors f
  join public.profiles p on p.id=f.user_id
  where lower(coalesce(p.role,''))='admin'
    and lower(coalesce(p.status,''))='active'
    and f.status='verified';

  if v_active_admins > 0 and v_admins_with_mfa < v_active_admins then
    raise exception 'RAFIQ_MFA_ROLLOUT_BLOCKED: enroll and verify MFA for every active admin before applying this migration';
  end if;
end
$preflight$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select
    coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2'
    and exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and lower(coalesce(p.role, '')) = 'admin'
        and lower(coalesce(p.status, '')) = 'active'
    );
$function$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;
