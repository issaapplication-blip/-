-- RAFIQ discounts: private review workflow + tightly scoped public listing.
-- Additive only: no existing tables, rows, functions, or policies are removed.

begin;

create table if not exists public.rafig_discount_reviewers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  active boolean not null default true,
  granted_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rafig_discount_offers (
  id uuid primary key default gen_random_uuid(),
  jotform_form_id text not null,
  jotform_submission_id text not null unique,
  center_name text not null,
  center_contact_name text,
  center_contact_phone text,
  service_type text,
  offer_title text not null,
  offer_description text,
  discount_type text,
  proposed_discount_value numeric(12,2),
  proposed_discount_label text,
  proposed_minimum numeric(12,2),
  proposed_maximum numeric(12,2),
  proposed_coupon_code text,
  approved_discount_label text,
  coupon_code text,
  currency text,
  branches text[] not null default '{}',
  regions text[] not null default '{}',
  terms text,
  starts_on date,
  ends_on date,
  review_status text not null default 'pending_review'
    check (review_status in ('pending_review','needs_changes','approved','rejected')),
  reviewer_recommendation text
    check (reviewer_recommendation is null or reviewer_recommendation in ('recommend_approve','request_changes','flag')),
  reviewer_note text,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  manager_note text,
  manager_decided_by uuid references auth.users(id) on delete set null,
  manager_decided_at timestamptz,
  publication_status text not null default 'draft'
    check (publication_status in ('draft','scheduled','published','paused','expired')),
  scheduled_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rafig_discount_dates_valid check (starts_on is null or ends_on is null or ends_on >= starts_on),
  constraint rafig_discount_approved_publish_consistency check (
    publication_status <> 'published' or review_status = 'approved'
  )
);

create unique index if not exists rafig_discount_coupon_code_unique
  on public.rafig_discount_offers (lower(coupon_code))
  where coupon_code is not null and length(trim(coupon_code)) > 0;

create index if not exists rafig_discount_offers_review_idx
  on public.rafig_discount_offers (review_status, created_at desc);

create index if not exists rafig_discount_offers_public_idx
  on public.rafig_discount_offers (publication_status, starts_on, ends_on);

create table if not exists public.rafig_discount_audit (
  id bigint generated always as identity primary key,
  offer_id uuid references public.rafig_discount_offers(id) on delete set null,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.rafig_discount_reviewers enable row level security;
alter table public.rafig_discount_offers enable row level security;
alter table public.rafig_discount_audit enable row level security;

create or replace function public.rafig_can_review_discounts()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select public.is_admin()
    or exists (
      select 1
      from public.rafig_discount_reviewers r
      join public.profiles p on p.id = r.user_id
      where r.user_id = (select auth.uid())
        and r.active = true
        and lower(coalesce(p.status,'')) = 'active'
    );
$function$;

revoke all on function public.rafig_can_review_discounts() from public, anon;
grant execute on function public.rafig_can_review_discounts() to authenticated;

drop policy if exists "Discount reviewers can read offers" on public.rafig_discount_offers;
create policy "Discount reviewers can read offers"
  on public.rafig_discount_offers for select to authenticated
  using (public.rafig_can_review_discounts());

drop policy if exists "Managers can read discount reviewers" on public.rafig_discount_reviewers;
create policy "Managers can read discount reviewers"
  on public.rafig_discount_reviewers for select to authenticated
  using (public.is_admin());

drop policy if exists "Managers can read discount audit" on public.rafig_discount_audit;
create policy "Managers can read discount audit"
  on public.rafig_discount_audit for select to authenticated
  using (public.is_admin());

revoke all on public.rafig_discount_offers from anon, authenticated;
grant select on public.rafig_discount_offers to authenticated;

-- Anonymous access is limited to the exact public-listing columns and rows.
-- This allows the public view to run as SECURITY INVOKER without exposing
-- center contacts, reviewer notes, Jotform identifiers, or manager metadata.
grant select (
  id, center_name, service_type, offer_title, approved_discount_label,
  coupon_code, currency, branches, regions, terms, starts_on, ends_on,
  review_status, publication_status
) on public.rafig_discount_offers to anon;

drop policy if exists "Public can read approved current discount offers"
  on public.rafig_discount_offers;
create policy "Public can read approved current discount offers"
  on public.rafig_discount_offers for select to anon
  using (
    review_status = 'approved'
    and publication_status = 'published'
    and starts_on <= current_date
    and ends_on >= current_date
    and nullif(trim(coalesce(approved_discount_label,'')), '') is not null
    and nullif(trim(coalesce(coupon_code,'')), '') is not null
  );
-- Explicit server-only grants are required for the webhook importer on projects
-- that no longer auto-grant Data API privileges to newly created tables.
grant select, insert on public.rafig_discount_offers to service_role;
revoke all on public.rafig_discount_reviewers from anon, authenticated;
grant select on public.rafig_discount_reviewers to authenticated;
revoke all on public.rafig_discount_audit from anon, authenticated;
grant select on public.rafig_discount_audit to authenticated;
grant insert on public.rafig_discount_audit to service_role;
grant usage, select on sequence public.rafig_discount_audit_id_seq to service_role;

create or replace function public.rafig_discount_assign_reviewer(p_email text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid;
begin
  if not public.is_admin() then
    raise exception 'manager_only';
  end if;
  if p_email is null or length(trim(p_email)) < 5 then
    raise exception 'valid_email_required';
  end if;

  select u.id into v_user_id
  from auth.users u
  join public.profiles p on p.id = u.id
  where lower(u.email) = lower(trim(p_email))
    and lower(coalesce(p.status,'')) = 'active'
  limit 1;

  if v_user_id is null then
    raise exception 'active_existing_account_not_found';
  end if;

  insert into public.rafig_discount_reviewers(user_id, active, granted_by)
  values (v_user_id, true, (select auth.uid()))
  on conflict (user_id) do update
    set active = true, granted_by = (select auth.uid()), updated_at = now();

  insert into public.rafig_discount_audit(actor_id, action, details)
  values ((select auth.uid()), 'discount_reviewer_assigned', jsonb_build_object('user_id', v_user_id));

  return v_user_id;
end;
$function$;

revoke all on function public.rafig_discount_assign_reviewer(text) from public, anon;
grant execute on function public.rafig_discount_assign_reviewer(text) to authenticated;

create or replace function public.rafig_discount_remove_reviewer(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_rows integer;
begin
  if not public.is_admin() then
    raise exception 'manager_only';
  end if;

  update public.rafig_discount_reviewers
    set active = false, updated_at = now()
    where user_id = p_user_id and active = true;
  get diagnostics v_rows = row_count;

  insert into public.rafig_discount_audit(actor_id, action, details)
  values ((select auth.uid()), 'discount_reviewer_revoked', jsonb_build_object('user_id', p_user_id));

  return v_rows > 0;
end;
$function$;

revoke all on function public.rafig_discount_remove_reviewer(uuid) from public, anon;
grant execute on function public.rafig_discount_remove_reviewer(uuid) to authenticated;

create or replace function public.rafig_discount_list_reviewers()
returns table(user_id uuid, email text, active boolean, granted_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if not public.is_admin() then
    raise exception 'manager_only';
  end if;

  return query
    select r.user_id, u.email::text, r.active, r.created_at
    from public.rafig_discount_reviewers r
    join auth.users u on u.id = r.user_id
    order by r.created_at desc;
end;
$function$;

revoke all on function public.rafig_discount_list_reviewers() from public, anon;
grant execute on function public.rafig_discount_list_reviewers() to authenticated;

create or replace function public.rafig_discount_review_offer(
  p_offer_id uuid,
  p_recommendation text,
  p_note text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if not public.rafig_can_review_discounts() then
    raise exception 'discount_review_access_required';
  end if;
  if p_recommendation not in ('recommend_approve','request_changes','flag') then
    raise exception 'invalid_recommendation';
  end if;

  update public.rafig_discount_offers
    set reviewer_recommendation = p_recommendation,
        reviewer_note = nullif(trim(coalesce(p_note,'')), ''),
        reviewed_by = (select auth.uid()),
        reviewed_at = now(),
        updated_at = now()
    where id = p_offer_id;

  if not found then
    raise exception 'discount_offer_not_found';
  end if;

  insert into public.rafig_discount_audit(offer_id, actor_id, action, details)
  values (p_offer_id, (select auth.uid()), 'reviewer_recommendation_saved',
    jsonb_build_object('recommendation', p_recommendation));

  return true;
end;
$function$;

revoke all on function public.rafig_discount_review_offer(uuid,text,text) from public, anon;
grant execute on function public.rafig_discount_review_offer(uuid,text,text) to authenticated;

create or replace function public.rafig_discount_manager_decide_offer(
  p_offer_id uuid,
  p_review_status text,
  p_publication_status text default 'draft',
  p_public_discount_label text default null,
  p_coupon_code text default null,
  p_starts_on date default null,
  p_ends_on date default null,
  p_terms text default null,
  p_note text default null,
  p_scheduled_at timestamptz default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_old_status text;
begin
  if not public.is_admin() then
    raise exception 'manager_only';
  end if;
  if p_review_status not in ('needs_changes','approved','rejected') then
    raise exception 'invalid_review_status';
  end if;
  if p_publication_status not in ('draft','scheduled','published','paused','expired') then
    raise exception 'invalid_publication_status';
  end if;
  if p_publication_status = 'scheduled' and (p_scheduled_at is null or p_scheduled_at <= now()) then
    raise exception 'future_scheduled_publish_time_required';
  end if;
  if p_publication_status = 'published' then
    if p_review_status <> 'approved' then raise exception 'approval_required_before_publish'; end if;
    if nullif(trim(coalesce(p_public_discount_label,'')), '') is null then raise exception 'public_discount_label_required'; end if;
    if nullif(trim(coalesce(p_coupon_code,'')), '') is null then raise exception 'unique_coupon_code_required'; end if;
    if p_starts_on is null or p_ends_on is null or p_ends_on < p_starts_on then raise exception 'valid_offer_dates_required'; end if;
    if p_starts_on > current_date or p_ends_on < current_date then
      if p_publication_status <> 'scheduled' then raise exception 'offer_not_currently_valid'; end if;
    end if;
  end if;

  select review_status into v_old_status
  from public.rafig_discount_offers where id = p_offer_id for update;
  if not found then raise exception 'discount_offer_not_found'; end if;

  update public.rafig_discount_offers
    set review_status = p_review_status,
        publication_status = p_publication_status,
        approved_discount_label = nullif(trim(coalesce(p_public_discount_label,'')), ''),
        coupon_code = nullif(trim(coalesce(p_coupon_code,'')), ''),
        starts_on = coalesce(p_starts_on, starts_on),
        ends_on = coalesce(p_ends_on, ends_on),
        terms = coalesce(p_terms, terms),
        manager_note = nullif(trim(coalesce(p_note,'')), ''),
        manager_decided_by = (select auth.uid()),
        manager_decided_at = now(),
        scheduled_at = p_scheduled_at,
        published_at = case when p_publication_status = 'published' then now() else null end,
        updated_at = now()
    where id = p_offer_id;

  insert into public.rafig_discount_audit(offer_id, actor_id, action, details)
  values (p_offer_id, (select auth.uid()), 'manager_decision_saved',
    jsonb_build_object('previous_review_status', v_old_status,
      'review_status', p_review_status, 'publication_status', p_publication_status));

  return true;
end;
$function$;

revoke all on function public.rafig_discount_manager_decide_offer(uuid,text,text,text,text,date,date,text,text,timestamptz) from public, anon;
grant execute on function public.rafig_discount_manager_decide_offer(uuid,text,text,text,text,date,date,text,text,timestamptz) to authenticated;

create or replace function public.rafig_discount_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  new.updated_at = now();
  return new;
end;
$function$;

drop trigger if exists rafig_discount_offers_touch_updated_at on public.rafig_discount_offers;
create trigger rafig_discount_offers_touch_updated_at
  before update on public.rafig_discount_offers
  for each row execute function public.rafig_discount_touch_updated_at();

create or replace view public.rafig_public_discounts
with (security_barrier = true, security_invoker = true)
as
select
  id,
  center_name,
  service_type,
  offer_title,
  approved_discount_label as discount_label,
  coupon_code,
  currency,
  branches,
  regions,
  terms,
  starts_on,
  ends_on
from public.rafig_discount_offers
where review_status = 'approved'
  and publication_status = 'published'
  and starts_on <= current_date
  and ends_on >= current_date
  and nullif(trim(coalesce(approved_discount_label,'')), '') is not null
  and nullif(trim(coalesce(coupon_code,'')), '') is not null;

comment on view public.rafig_public_discounts is
  'Public-safe whitelist: only approved, published, currently valid offers. Never add internal contact, review, or submission data here.';

revoke all on public.rafig_public_discounts from public;
grant select on public.rafig_public_discounts to anon, authenticated;

commit;
