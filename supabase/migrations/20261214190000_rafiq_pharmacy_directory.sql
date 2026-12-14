begin;

create table if not exists public.rafiq_pharmacies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 180),
  governorate text not null,
  district text,
  locality text,
  address text,
  public_phone text,
  website text,
  verification_status text not null default 'pending'
    check (verification_status in ('pending','verified','rejected')),
  publication_status text not null default 'draft'
    check (publication_status in ('draft','published','archived')),
  source_name text,
  source_url text,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rafiq_medication_catalog (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 180),
  brand_name text,
  active_ingredient text,
  strength text,
  dosage_form text,
  registration_number text,
  source_name text,
  source_url text,
  source_checked_at timestamptz,
  publication_status text not null default 'draft'
    check (publication_status in ('draft','published','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rafiq_pharmacy_availability_reports (
  id uuid primary key default gen_random_uuid(),
  pharmacy_id uuid not null references public.rafiq_pharmacies(id) on delete restrict,
  medication_id uuid not null references public.rafiq_medication_catalog(id) on delete restrict,
  status text not null check (status in ('available','limited','unavailable')),
  report_channel text not null check (report_channel in ('pharmacy_verified','community')),
  approval_status text not null default 'pending'
    check (approval_status in ('pending','approved','rejected')),
  reported_by uuid references auth.users(id) on delete set null,
  verified_by uuid references auth.users(id) on delete set null,
  source_note text,
  reported_at timestamptz not null default now(),
  valid_until timestamptz not null,
  created_at timestamptz not null default now(),
  constraint rafiq_pharmacy_report_validity check (valid_until > reported_at)
);

create index if not exists rafiq_pharmacies_public_lookup
  on public.rafiq_pharmacies (governorate, district, locality)
  where verification_status = 'verified' and publication_status = 'published';

create index if not exists rafiq_medication_catalog_name_lookup
  on public.rafiq_medication_catalog (lower(name))
  where publication_status = 'published';

create index if not exists rafiq_pharmacy_reports_public_fresh
  on public.rafiq_pharmacy_availability_reports (reported_at desc, valid_until)
  where approval_status = 'approved';

alter table public.rafiq_pharmacies enable row level security;
alter table public.rafiq_medication_catalog enable row level security;
alter table public.rafiq_pharmacy_availability_reports enable row level security;

revoke all on public.rafiq_pharmacies from anon, authenticated;
revoke all on public.rafiq_medication_catalog from anon, authenticated;
revoke all on public.rafiq_pharmacy_availability_reports from anon, authenticated;

grant select on public.rafiq_pharmacies to anon, authenticated;
grant select on public.rafiq_medication_catalog to anon, authenticated;
grant select on public.rafiq_pharmacy_availability_reports to anon, authenticated;

drop policy if exists "Public can read published verified RAFIQ pharmacies" on public.rafiq_pharmacies;
create policy "Public can read published verified RAFIQ pharmacies"
  on public.rafiq_pharmacies for select to anon, authenticated
  using (verification_status = 'verified' and publication_status = 'published');

drop policy if exists "Public can read published RAFIQ medication catalog" on public.rafiq_medication_catalog;
create policy "Public can read published RAFIQ medication catalog"
  on public.rafiq_medication_catalog for select to anon, authenticated
  using (publication_status = 'published');

drop policy if exists "Public can read approved current RAFIQ availability reports" on public.rafiq_pharmacy_availability_reports;
create policy "Public can read approved current RAFIQ availability reports"
  on public.rafiq_pharmacy_availability_reports for select to anon, authenticated
  using (
    approval_status = 'approved'
    and valid_until > now()
    and exists (
      select 1 from public.rafiq_pharmacies p
      where p.id = pharmacy_id
        and p.verification_status = 'verified'
        and p.publication_status = 'published'
    )
    and exists (
      select 1 from public.rafiq_medication_catalog m
      where m.id = medication_id
        and m.publication_status = 'published'
    )
  );

comment on table public.rafiq_pharmacies is
  'RAFIQ Lebanon pharmacy directory. Public visibility requires management verification and publication.';
comment on table public.rafiq_medication_catalog is
  'RAFIQ medication reference catalog. Entries require source review before publication.';
comment on table public.rafiq_pharmacy_availability_reports is
  'RAFIQ pharmacy availability reports. Only approved, unexpired reports linked to verified published pharmacies and published medication records are public.';

commit;