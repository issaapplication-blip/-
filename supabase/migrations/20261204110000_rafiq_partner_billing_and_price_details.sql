begin;
alter table public.rafiq_partners
  add column if not exists billing_contact_name text,
  add column if not exists billing_email text,
  add column if not exists billing_whatsapp text;
alter table public.rafiq_partner_offers
  add column if not exists price_details text;
grant select (price_details) on public.rafiq_partner_offers to anon;
commit;
