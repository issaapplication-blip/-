-- Restrict anonymous access to the public columns required by RAFIQ's public directories.
-- Keep row-level publication/verification policies intact; authenticated partner/admin access is unchanged.
BEGIN;

-- Supabase's supabase_admin defaults in public previously granted anon broad access
-- to newly created tables, functions, and sequences. Require explicit grants instead.
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public
  REVOKE ALL ON TABLES FROM anon, PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public
  REVOKE ALL ON FUNCTIONS FROM anon, PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM anon, PUBLIC;

-- Partner records: public directory fields and policy predicates only.
REVOKE ALL PRIVILEGES ON TABLE public.rafiq_partners FROM anon, PUBLIC;
GRANT SELECT (
  id, category, name, description, region, address,
  public_phone, public_whatsapp, website, services, logo_url,
  contract_status, publication_status
) ON TABLE public.rafiq_partners TO anon;

-- Approved advertisements: hide creator/approver identities and internal timestamps.
REVOKE ALL PRIVILEGES ON TABLE public.rafiq_partner_ads FROM anon, PUBLIC;
GRANT SELECT (
  id, partner_id, category, advertiser_name, title, description,
  image_url, contact_phone, contact_whatsapp, website_url,
  starts_at, ends_at, status, created_at
) ON TABLE public.rafiq_partner_ads TO anon;

-- Active offers: platform fee and internal approval/creator IDs remain private.
REVOKE ALL PRIVILEGES ON TABLE public.rafiq_partner_offers FROM anon, PUBLIC;
GRANT SELECT (
  partner_id, title, service_label, agreed_discount_percent,
  customer_discount_percent, currency, terms, price_details,
  starts_at, ends_at, is_active
) ON TABLE public.rafiq_partner_offers TO anon;

-- Verified pharmacy directory: hide fingerprints and source-maintenance metadata.
REVOKE ALL PRIVILEGES ON TABLE public.rafiq_pharmacies FROM anon, PUBLIC;
GRANT SELECT (
  id, name, governorate, district, locality, address, public_phone,
  verification_status, publication_status
) ON TABLE public.rafiq_pharmacies TO anon;

-- Availability: public status and expiry only; reporter IDs and internal notes stay private.
REVOKE ALL PRIVILEGES ON TABLE public.rafiq_pharmacy_availability_reports FROM anon, PUBLIC;
GRANT SELECT (
  id, pharmacy_id, medication_id, status, report_channel,
  approval_status, reported_at, valid_until
) ON TABLE public.rafiq_pharmacy_availability_reports TO anon;

-- GSDP directory: publish the facility and certification details used by the page only.
REVOKE ALL PRIVILEGES ON TABLE public.rafiq_gsdp_warehouses FROM anon, PUBLIC;
GRANT SELECT (
  company_name, facility_address, certification_date,
  certification_expires_on, publication_status
) ON TABLE public.rafiq_gsdp_warehouses TO anon;

-- Pure calculation and trigger helpers are not public RPC endpoints.
REVOKE EXECUTE ON FUNCTION public.calculate_platform_commission(numeric, numeric, numeric) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.rafig_discount_touch_updated_at() FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.rafiq_validate_partner_ad() FROM anon, PUBLIC;

COMMIT;

-- Refresh PostgREST's schema cache after column-level privilege changes.
NOTIFY pgrst, 'reload schema';
