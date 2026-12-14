begin;
alter table public.rafiq_medication_catalog
  add column if not exists moph_code text,
  add column if not exists presentation text,
  add column if not exists agent text,
  add column if not exists manufacturer text,
  add column if not exists country text,
  add column if not exists public_price_lbp numeric(14,2),
  add column if not exists public_price_usd numeric(14,4),
  add column if not exists pharmacist_margin numeric(6,2),
  add column if not exists price_stratum text,
  add column if not exists price_effective_date date,
  add column if not exists market_status text not null default 'marketed';
alter table public.rafiq_pharmacies
  add column if not exists source_checked_at timestamptz,
  add column if not exists directory_fingerprint text generated always as (
    md5(
      lower(trim(name)) || '|' ||
      lower(trim(governorate)) || '|' ||
      lower(coalesce(district,'')) || '|' ||
      lower(coalesce(address,'')) || '|' ||
      regexp_replace(coalesce(public_phone,''), '[[:space:]]+', '', 'g')
    )
  ) stored;
do $$ begin
  if not exists (select 1 from pg_constraint where conname='rafiq_medication_catalog_market_status_check') then
    alter table public.rafiq_medication_catalog add constraint rafiq_medication_catalog_market_status_check
      check (market_status in ('marketed','non_marketed','primary_registered'));
  end if;
end $$;
create unique index if not exists rafiq_medication_catalog_moph_code_uq
  on public.rafiq_medication_catalog(moph_code) where moph_code is not null;
create unique index if not exists rafiq_pharmacies_directory_fingerprint_uq
  on public.rafiq_pharmacies(directory_fingerprint);
create index if not exists rafiq_medication_catalog_code_lookup
  on public.rafiq_medication_catalog(moph_code) where publication_status='published';
comment on column public.rafiq_medication_catalog.moph_code is 'Official Ministry of Public Health marketed-drug catalogue code.';
comment on column public.rafiq_medication_catalog.public_price_lbp is 'Public price in Lebanese pounds from the dated MOPH list; informational only.';
comment on column public.rafiq_pharmacies.directory_fingerprint is 'Deterministic deduplication key for official OPL directory imports; contains no personal pharmacist name.';
commit;
