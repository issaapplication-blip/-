-- Remove the pharmacist margin from all browser/API roles while preserving
-- the existing public medication search fields and RLS row policies.
-- service_role and the database owner retain their existing operational access.

REVOKE SELECT ON TABLE public.rafiq_medication_catalog FROM anon, authenticated;

GRANT SELECT (
  id,
  name,
  brand_name,
  active_ingredient,
  strength,
  dosage_form,
  registration_number,
  source_name,
  source_url,
  source_checked_at,
  publication_status,
  created_at,
  updated_at,
  moph_code,
  presentation,
  agent,
  manufacturer,
  country,
  public_price_lbp,
  public_price_usd,
  price_stratum,
  price_effective_date,
  market_status,
  atc_code,
  route_of_administration,
  package_description,
  registration_source,
  registration_verified_at
) ON TABLE public.rafiq_medication_catalog TO anon, authenticated;

COMMENT ON COLUMN public.rafiq_medication_catalog.pharmacist_margin IS
  'Internal pricing metadata. Not selectable by anon or authenticated API roles.';
