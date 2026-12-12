-- Allow the public directory client to read only rows permitted by existing RLS policies.
-- RLS remains enabled on all three tables; partner applications remain private.
grant select on table
  public.rafiq_partners,
  public.rafiq_partner_ads,
  public.rafiq_partner_offers
to anon, authenticated;
