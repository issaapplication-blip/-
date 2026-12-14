begin;
alter table public.rafiq_medication_catalog
  add column if not exists atc_code text,
  add column if not exists route_of_administration text,
  add column if not exists package_description text,
  add column if not exists registration_source text,
  add column if not exists registration_verified_at timestamptz;
create index if not exists rafiq_medication_catalog_atc_code_idx
  on public.rafiq_medication_catalog(atc_code)
  where atc_code is not null and publication_status='published';
comment on column public.rafiq_medication_catalog.atc_code is 'ATC code only when matched to an official MOPH record.';
comment on column public.rafiq_medication_catalog.registration_source is 'Official MOPH registration evidence used for metadata verification.';
commit;
