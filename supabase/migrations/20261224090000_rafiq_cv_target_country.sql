-- Store the applicant's target employment country for country-specific CV formatting.
-- Applied only through the normal reviewed migration process; no production migration is run by this change.
alter table public.rafiq_telegram_cv_orders
  add column if not exists target_country text;

comment on column public.rafiq_telegram_cv_orders.target_country is
  'Applicant-selected destination country or regional labor market used to tailor CV structure; not a guarantee of local hiring compliance.';
