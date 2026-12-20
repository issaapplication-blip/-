-- Run after the public-directory privilege fixture and proposed migration.
-- Verifies that public page queries still work while internal columns and future defaults are blocked.
DO $privileges$
BEGIN
  IF has_table_privilege('anon','public.rafiq_partners','SELECT')
     OR has_table_privilege('anon','public.rafiq_partner_ads','SELECT')
     OR has_table_privilege('anon','public.rafiq_partner_offers','SELECT')
     OR has_table_privilege('anon','public.rafiq_pharmacies','SELECT')
     OR has_table_privilege('anon','public.rafiq_pharmacy_availability_reports','SELECT')
     OR has_table_privilege('anon','public.rafiq_gsdp_warehouses','SELECT') THEN
    RAISE EXCEPTION 'Anonymous table-wide SELECT remains on a restricted directory table';
  END IF;

  IF NOT has_column_privilege('anon','public.rafiq_partners','name','SELECT')
     OR has_column_privilege('anon','public.rafiq_partners','billing_email','SELECT')
     OR has_column_privilege('anon','public.rafiq_partners','billing_contact_name','SELECT')
     OR has_column_privilege('anon','public.rafiq_partners','settlement_frequency','SELECT')
     OR has_column_privilege('anon','public.rafiq_partners','settlement_close_time','SELECT')
     OR has_column_privilege('anon','public.rafiq_partners','settlement_timezone','SELECT') THEN
    RAISE EXCEPTION 'Partner public/private column privilege boundary is incorrect';
  END IF;

  IF NOT has_column_privilege('anon','public.rafiq_partner_ads','title','SELECT')
     OR has_column_privilege('anon','public.rafiq_partner_ads','created_by','SELECT')
     OR has_column_privilege('anon','public.rafiq_partner_ads','approved_by','SELECT') THEN
    RAISE EXCEPTION 'Partner advertisement public/private column privilege boundary is incorrect';
  END IF;

  IF NOT has_column_privilege('anon','public.rafiq_partner_offers','customer_discount_percent','SELECT')
     OR has_column_privilege('anon','public.rafiq_partner_offers','platform_fee_percent','SELECT')
     OR has_column_privilege('anon','public.rafiq_partner_offers','approved_by','SELECT')
     OR has_column_privilege('anon','public.rafiq_partner_offers','created_by','SELECT') THEN
    RAISE EXCEPTION 'Partner offer public/private column privilege boundary is incorrect';
  END IF;

  IF NOT has_column_privilege('anon','public.rafiq_pharmacies','name','SELECT')
     OR has_column_privilege('anon','public.rafiq_pharmacies','directory_fingerprint','SELECT')
     OR has_column_privilege('anon','public.rafiq_pharmacies','source_url','SELECT')
     OR has_column_privilege('anon','public.rafiq_pharmacies','source_checked_at','SELECT') THEN
    RAISE EXCEPTION 'Pharmacy directory public/private column privilege boundary is incorrect';
  END IF;

  IF NOT has_column_privilege('anon','public.rafiq_pharmacy_availability_reports','status','SELECT')
     OR has_column_privilege('anon','public.rafiq_pharmacy_availability_reports','reported_by','SELECT')
     OR has_column_privilege('anon','public.rafiq_pharmacy_availability_reports','verified_by','SELECT')
     OR has_column_privilege('anon','public.rafiq_pharmacy_availability_reports','source_note','SELECT') THEN
    RAISE EXCEPTION 'Pharmacy availability public/private column privilege boundary is incorrect';
  END IF;

  IF NOT has_column_privilege('anon','public.rafiq_gsdp_warehouses','company_name','SELECT')
     OR has_column_privilege('anon','public.rafiq_gsdp_warehouses','source_url','SELECT')
     OR has_column_privilege('anon','public.rafiq_gsdp_warehouses','source_checked_at','SELECT') THEN
    RAISE EXCEPTION 'GSDP directory public/private column privilege boundary is incorrect';
  END IF;

  IF NOT has_column_privilege('authenticated','public.rafiq_partners','billing_email','SELECT')
     OR NOT has_column_privilege('authenticated','public.rafiq_partner_offers','platform_fee_percent','SELECT') THEN
    RAISE EXCEPTION 'Authenticated partner/admin privileges were unexpectedly reduced';
  END IF;

  IF has_function_privilege('anon','public.calculate_platform_commission(numeric,numeric,numeric)','EXECUTE')
     OR has_function_privilege('anon','public.rafig_discount_touch_updated_at()','EXECUTE')
     OR has_function_privilege('anon','public.rafiq_validate_partner_ad()','EXECUTE') THEN
    RAISE EXCEPTION 'Anonymous execution remains on non-public calculation/trigger helpers';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_default_acl d
    CROSS JOIN LATERAL aclexplode(d.defaclacl) acl
    WHERE d.defaclrole='supabase_admin'::regrole
      AND d.defaclnamespace='public'::regnamespace
      AND (
        (d.defaclobjtype='r' AND acl.grantee IN ('anon'::regrole,0))
        OR (d.defaclobjtype='f' AND acl.grantee IN ('anon'::regrole,0))
        OR (d.defaclobjtype='S' AND acl.grantee IN ('anon'::regrole,0))
      )
  ) THEN
    RAISE EXCEPTION 'Unsafe anon/PUBLIC default privileges remain for supabase_admin in public schema';
  END IF;
END
$privileges$;

BEGIN;
SET LOCAL ROLE anon;
DO $public_queries$
DECLARE
  v_count integer;
BEGIN
  SELECT count(*) INTO v_count
  FROM public.rafiq_partners
  WHERE category='laboratory' AND contract_status='active' AND publication_status='published';
  IF v_count <> 1 THEN RAISE EXCEPTION 'Public partner directory query failed or exposed unpublished rows: %',v_count; END IF;

  SELECT count(*) INTO v_count
  FROM public.rafiq_partner_ads
  WHERE category='laboratory' AND status='approved'
    AND (starts_at IS NULL OR starts_at<=now()) AND (ends_at IS NULL OR ends_at>=now())
  ORDER BY created_at;
  IF v_count <> 1 THEN RAISE EXCEPTION 'Public approved advertisement query failed: %',v_count; END IF;

  SELECT count(*) INTO v_count
  FROM public.rafiq_partner_offers
  WHERE partner_id='20000000-0000-4000-8000-000000000001' AND is_active;
  IF v_count <> 1 THEN RAISE EXCEPTION 'Public active offer query failed: %',v_count; END IF;

  SELECT count(*) INTO v_count
  FROM public.rafiq_pharmacy_availability_reports r
  JOIN public.rafiq_pharmacies p ON p.id=r.pharmacy_id
  WHERE r.approval_status='approved' AND r.valid_until>now()
    AND p.verification_status='verified' AND p.publication_status='published';
  IF v_count <> 1 THEN RAISE EXCEPTION 'Public verified availability query failed: %',v_count; END IF;

  SELECT count(*) INTO v_count
  FROM public.rafiq_gsdp_warehouses
  WHERE publication_status='published' AND certification_expires_on>=CURRENT_DATE
  ORDER BY company_name;
  IF v_count <> 1 THEN RAISE EXCEPTION 'Public GSDP directory query failed: %',v_count; END IF;

  BEGIN
    EXECUTE 'SELECT * FROM public.rafiq_partners';
    RAISE EXCEPTION 'anon unexpectedly selected every partner column';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    EXECUTE 'SELECT billing_email FROM public.rafiq_partners';
    RAISE EXCEPTION 'anon unexpectedly read partner billing email';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    EXECUTE 'SELECT platform_fee_percent FROM public.rafiq_partner_offers';
    RAISE EXCEPTION 'anon unexpectedly read platform fee';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    EXECUTE 'SELECT created_by FROM public.rafiq_partner_ads';
    RAISE EXCEPTION 'anon unexpectedly read advertisement creator ID';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    EXECUTE 'SELECT directory_fingerprint FROM public.rafiq_pharmacies';
    RAISE EXCEPTION 'anon unexpectedly read pharmacy directory fingerprint';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    EXECUTE 'SELECT reported_by FROM public.rafiq_pharmacy_availability_reports';
    RAISE EXCEPTION 'anon unexpectedly read availability reporter ID';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    EXECUTE 'SELECT source_url FROM public.rafiq_gsdp_warehouses';
    RAISE EXCEPTION 'anon unexpectedly read internal GSDP source metadata';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END
$public_queries$;
ROLLBACK;

-- Verify objects created later by supabase_admin do not silently grant anon access.
SET ROLE supabase_admin;
CREATE TABLE public.future_anon_table_probe (id integer);
CREATE FUNCTION public.future_anon_function_probe() RETURNS integer
  LANGUAGE sql IMMUTABLE AS $$ SELECT 1 $$;
CREATE SEQUENCE public.future_anon_sequence_probe;
RESET ROLE;

DO $future_defaults$
BEGIN
  IF has_table_privilege('anon','public.future_anon_table_probe','SELECT')
     OR has_function_privilege('anon','public.future_anon_function_probe()','EXECUTE')
     OR has_sequence_privilege('anon','public.future_anon_sequence_probe','USAGE') THEN
    RAISE EXCEPTION 'Future objects created by supabase_admin still inherit anonymous privileges';
  END IF;
END
$future_defaults$;
