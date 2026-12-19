-- RAFIQ LNDI detailed record staging
-- Only complete official Ministry individual detail rows are saved here.
-- The source's L.L. price is retained as source metadata and does not overwrite
-- the current RAFIQ public-price catalogue.

create table if not exists public.rafiq_moph_lndi_detail_staging (
  record_id bigint primary key
    references public.rafiq_moph_lndi_import_staging(record_id) on delete cascade,
  ministry_code text,
  registration_number text,
  official_name text,
  dosage text,
  presentation text,
  dosage_form text,
  route_of_administration text,
  agent text,
  laboratory text,
  country text,
  ministry_price_lbp numeric,
  ministry_price_raw text,
  pharmacist_margin numeric,
  price_stratum text,
  responsible_party_name text,
  responsible_party_country text,
  exchange_date date,
  subsidy_raw text,
  source_record_url text not null,
  source_checked_at timestamptz not null default now(),
  raw_detail_row jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists rafiq_moph_lndi_detail_registration_idx
  on public.rafiq_moph_lndi_detail_staging (registration_number);
create index if not exists rafiq_moph_lndi_detail_agent_idx
  on public.rafiq_moph_lndi_detail_staging (lower(agent));
create index if not exists rafiq_moph_lndi_detail_laboratory_idx
  on public.rafiq_moph_lndi_detail_staging (lower(laboratory));

alter table public.rafiq_moph_lndi_detail_staging enable row level security;
revoke all on table public.rafiq_moph_lndi_detail_staging from public, anon, authenticated;
grant all on table public.rafiq_moph_lndi_detail_staging to service_role;
