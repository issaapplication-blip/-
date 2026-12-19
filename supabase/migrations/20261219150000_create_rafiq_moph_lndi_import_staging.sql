-- RAFIQ LNDI source staging
-- Source: Lebanon Ministry of Public Health, National Drug Index (LNDI).
-- Staging records are restricted to service_role; no public read policy is created.

create table if not exists public.rafiq_moph_lndi_import_staging (
  record_id bigint primary key,
  brand_name text not null,
  atc_code text,
  bg_class text,
  ingredients_description text,
  strength text,
  dosage_form text,
  ministry_price_lbp numeric,
  ministry_price_raw text,
  source_letter text,
  source_page integer,
  source_page_url text not null,
  source_record_url text not null,
  source_checked_at timestamptz not null default now(),
  raw_source_row jsonb not null default '{}'::jsonb,
  match_status text not null default 'pending'
    check (match_status in ('pending','matched_exact','matched_multiple','unmatched','reviewed')),
  matched_catalog_id uuid references public.rafiq_medication_catalog(id) on delete set null,
  matched_catalog_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists rafiq_moph_lndi_brand_idx
  on public.rafiq_moph_lndi_import_staging (lower(brand_name));
create index if not exists rafiq_moph_lndi_atc_idx
  on public.rafiq_moph_lndi_import_staging (atc_code);
create index if not exists rafiq_moph_lndi_match_status_idx
  on public.rafiq_moph_lndi_import_staging (match_status);

alter table public.rafiq_moph_lndi_import_staging enable row level security;
revoke all on table public.rafiq_moph_lndi_import_staging from public, anon, authenticated;
grant all on table public.rafiq_moph_lndi_import_staging to service_role;
