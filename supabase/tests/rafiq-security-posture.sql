-- RAFIQ read-only security posture regression checks.
-- Safe to run against production: this file contains SELECT/metadata checks only.
-- The role-simulation transactions use synthetic UUIDs and always ROLLBACK.

DO $assert$
DECLARE
  v_tables integer;
  v_rls integer;
  v_definers integer;
  v_missing_path integer;
  v_anon_execute integer;
  v_anon_public_functions integer;
  v_public_execute integer;
  v_anon_public_write_policies integer;
  v_guardless integer;
  v_private_buckets integer;
  v_med_public_policy text;
  v_med_admin_policy text;
  v_report_public_policy text;
BEGIN
  SELECT count(*), count(*) FILTER (WHERE c.relrowsecurity)
    INTO v_tables, v_rls
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE c.relkind = 'r' AND n.nspname = 'public';

  IF v_tables = 0 OR v_rls <> v_tables THEN
    RAISE EXCEPTION 'RLS inventory mismatch: % tables, % with RLS', v_tables, v_rls;
  END IF;

  SELECT count(*),
         count(*) FILTER (WHERE NOT EXISTS (
           SELECT 1 FROM unnest(coalesce(p.proconfig, ARRAY[]::text[])) c
           WHERE c LIKE 'search_path=%'
         )),
         count(*) FILTER (WHERE has_function_privilege('anon', p.oid, 'EXECUTE')),
         count(*) FILTER (WHERE has_function_privilege('public', p.oid, 'EXECUTE'))
    INTO v_definers, v_missing_path, v_anon_execute, v_public_execute
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE p.prosecdef AND n.nspname NOT IN ('pg_catalog','information_schema');

  IF v_definers = 0 OR v_missing_path <> 0 THEN
    RAISE EXCEPTION 'SECURITY DEFINER inventory mismatch: % functions, % without fixed search_path', v_definers, v_missing_path;
  END IF;
  IF v_anon_execute <> 0 OR v_public_execute <> 0 THEN
    RAISE EXCEPTION 'SECURITY DEFINER exposure: anon %, PUBLIC %', v_anon_execute, v_public_execute;
  END IF;

  SELECT count(*) INTO v_anon_public_write_policies
  FROM pg_policies
  WHERE schemaname = 'public'
    AND ('anon' = ANY(roles) OR 'public' = ANY(roles))
    AND cmd IN ('INSERT', 'UPDATE', 'DELETE', 'ALL');

  IF v_anon_public_write_policies <> 0 THEN
    RAISE EXCEPTION 'Anonymous/public write policies detected: %', v_anon_public_write_policies;
  END IF;

  SELECT count(*) INTO v_guardless
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE p.prosecdef AND n.nspname = 'public'
    AND has_function_privilege('authenticated', p.oid, 'EXECUTE')
    AND p.proname <> 'is_admin'
    AND pg_get_functiondef(p.oid) NOT ILIKE '%is_admin()%'
    AND pg_get_functiondef(p.oid) NOT ILIKE '%rafig_can_review_discounts()%';

  IF v_guardless <> 0 THEN
    RAISE EXCEPTION 'Authenticated SECURITY DEFINER functions without an admin/reviewer guard: %', v_guardless;
  END IF;

  IF NOT (
    pg_get_functiondef('public.is_admin()'::regprocedure) ILIKE '%google%'
    AND pg_get_functiondef('public.is_admin()'::regprocedure) ILIKE '%oauth%'
    AND pg_get_functiondef('public.is_admin()'::regprocedure) ILIKE '%status%'
  ) THEN
    RAISE EXCEPTION 'Google OAuth / active-admin identity guard changed';
  END IF;

  SELECT count(*) INTO v_private_buckets
  FROM storage.buckets
  WHERE name IN ('private_documents','rafiq-contracts') AND public = false;

  IF v_private_buckets <> 2 THEN
    RAISE EXCEPTION 'Private storage bucket configuration mismatch: %', v_private_buckets;
  END IF;

  IF has_schema_privilege('anon','public','CREATE')
     OR has_schema_privilege('authenticated','public','CREATE')
     OR has_schema_privilege('anon','extensions','CREATE')
     OR has_schema_privilege('authenticated','extensions','CREATE') THEN
    RAISE EXCEPTION 'Untrusted role can CREATE in a SECURITY DEFINER search_path schema';
  END IF;

  IF has_table_privilege('anon','public.application_intakes','SELECT')
     OR has_table_privilege('anon','public.audit_logs','SELECT')
     OR has_table_privilege('anon','public.rafiq_partner_users','SELECT') THEN
    RAISE EXCEPTION 'Anonymous role has unexpected access to sensitive tables';
  END IF;

  IF has_table_privilege('anon','public.rafiq_partners','SELECT')
     OR has_table_privilege('anon','public.rafiq_partner_ads','SELECT')
     OR has_table_privilege('anon','public.rafiq_partner_offers','SELECT')
     OR has_table_privilege('anon','public.rafiq_pharmacies','SELECT')
     OR has_table_privilege('anon','public.rafiq_pharmacy_availability_reports','SELECT')
     OR has_table_privilege('anon','public.rafiq_gsdp_warehouses','SELECT')
     OR has_column_privilege('anon','public.rafiq_partners','billing_email','SELECT')
     OR has_column_privilege('anon','public.rafiq_partners','settlement_frequency','SELECT')
     OR has_column_privilege('anon','public.rafiq_partner_offers','platform_fee_percent','SELECT')
     OR has_column_privilege('anon','public.rafiq_partner_ads','created_by','SELECT')
     OR has_column_privilege('anon','public.rafiq_pharmacies','directory_fingerprint','SELECT')
     OR has_column_privilege('anon','public.rafiq_pharmacy_availability_reports','reported_by','SELECT')
     OR has_column_privilege('anon','public.rafiq_pharmacy_availability_reports','source_note','SELECT')
     OR has_column_privilege('anon','public.rafiq_gsdp_warehouses','source_url','SELECT') THEN
    RAISE EXCEPTION 'Anonymous role can read private columns from a public directory table';
  END IF;

  IF NOT has_column_privilege('anon','public.rafiq_partners','name','SELECT')
     OR NOT has_column_privilege('anon','public.rafiq_partner_offers','customer_discount_percent','SELECT')
     OR NOT has_column_privilege('anon','public.rafiq_pharmacies','name','SELECT')
     OR NOT has_column_privilege('anon','public.rafiq_pharmacy_availability_reports','status','SELECT')
     OR NOT has_column_privilege('anon','public.rafiq_gsdp_warehouses','company_name','SELECT') THEN
    RAISE EXCEPTION 'Anonymous role lost a required public directory column';
  END IF;

  SELECT count(*) INTO v_anon_public_functions
  FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
  WHERE n.nspname='public' AND has_function_privilege('anon',p.oid,'EXECUTE');
  IF v_anon_public_functions <> 0 THEN
    RAISE EXCEPTION 'Unexpected public-schema RPCs executable by anon: %',v_anon_public_functions;
  END IF;

  SELECT qual INTO v_med_public_policy
  FROM pg_policies
  WHERE schemaname='public' AND tablename='rafiq_medication_catalog'
    AND policyname='Public can read verified marketed RAFIQ medication catalog';
  IF v_med_public_policy IS NULL
     OR v_med_public_policy NOT ILIKE '%registration_verified_at%'
     OR v_med_public_policy NOT ILIKE '%registration_number%' THEN
    RAISE EXCEPTION 'Public medication SELECT policy does not require verified registration evidence';
  END IF;

  SELECT qual INTO v_med_admin_policy
  FROM pg_policies
  WHERE schemaname='public' AND tablename='rafiq_medication_catalog'
    AND policyname='Admins can review published marketed RAFIQ medication catalog';
  IF v_med_admin_policy IS NULL OR v_med_admin_policy NOT ILIKE '%is_admin()%' THEN
    RAISE EXCEPTION 'Medication review policy is missing the active-admin guard';
  END IF;

  IF has_column_privilege('anon','public.rafiq_medication_catalog','pharmacist_margin','SELECT')
     OR has_column_privilege('authenticated','public.rafiq_medication_catalog','pharmacist_margin','SELECT') THEN
    RAISE EXCEPTION 'Internal pharmacist margin is exposed to browser API roles';
  END IF;

  SELECT qual INTO v_report_public_policy
  FROM pg_policies
  WHERE schemaname='public' AND tablename='rafiq_pharmacy_availability_reports'
    AND policyname='Public can read approved current verified RAFIQ availability';
  IF v_report_public_policy IS NULL
     OR v_report_public_policy NOT ILIKE '%registration_verified_at%'
     OR v_report_public_policy NOT ILIKE '%registration_number%' THEN
    RAISE EXCEPTION 'Public availability reports are not restricted to verified medications';
  END IF;
END
$assert$;

BEGIN;
SET LOCAL ROLE anon;
DO $anon$
DECLARE
  v_tables integer;
  v_active integer;
  v_hospitals integer;
BEGIN
  SELECT count(*), count(*) FILTER (WHERE row_security_active(c.oid))
    INTO v_tables, v_active
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE c.relkind = 'r' AND n.nspname = 'public';

  IF v_tables = 0 OR v_active <> v_tables THEN
    RAISE EXCEPTION 'RLS is not active for anon on all public tables: %/%', v_active, v_tables;
  END IF;

  SELECT count(*) INTO v_hospitals FROM public.hospitals;
  IF v_hospitals < 0 THEN RAISE EXCEPTION 'Invalid public directory count'; END IF;

  IF EXISTS (
    SELECT 1 FROM public.rafiq_medication_catalog
    WHERE publication_status='published'
      AND market_status='marketed'
      AND (registration_verified_at IS NULL OR nullif(btrim(registration_number),'') IS NULL)
  ) THEN
    RAISE EXCEPTION 'Anonymous API can read a medication without verified registration evidence';
  END IF;
END
$anon$;
ROLLBACK;

BEGIN;
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","app_metadata":{"providers":["email"]},"amr":[{"method":"password"}]}';
SET LOCAL request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';
DO $authenticated$
DECLARE
  v_tables integer;
  v_active integer;
  v_denied boolean := false;
BEGIN
  SELECT count(*), count(*) FILTER (WHERE row_security_active(c.oid))
    INTO v_tables, v_active
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE c.relkind = 'r' AND n.nspname = 'public';

  IF v_tables = 0 OR v_active <> v_tables THEN
    RAISE EXCEPTION 'RLS is not active for authenticated on all public tables: %/%', v_active, v_tables;
  END IF;

  IF auth.uid() <> '11111111-1111-4111-8111-111111111111'::uuid OR public.is_admin() THEN
    RAISE EXCEPTION 'Synthetic non-admin identity was not enforced';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.rafiq_medication_catalog
    WHERE publication_status='published'
      AND market_status='marketed'
      AND (registration_verified_at IS NULL OR nullif(btrim(registration_number),'') IS NULL)
  ) THEN
    RAISE EXCEPTION 'Ordinary authenticated member can read a medication without verified registration evidence';
  END IF;

  IF (SELECT count(*) FROM public.application_intakes) <> 0
     OR (SELECT count(*) FROM public.audit_logs) <> 0
     OR (SELECT count(*) FROM public.rafiq_partner_users) <> 0
     OR (SELECT count(*) FROM public.rafiq_daily_settlements) <> 0
     OR (SELECT count(*) FROM public.rafiq_weekly_settlements) <> 0
     OR (SELECT count(*) FROM public.rafiq_partner_redemptions) <> 0
     OR (SELECT count(*) FROM public.rafiq_partner_contract_documents) <> 0 THEN
    RAISE EXCEPTION 'Synthetic non-admin identity can see restricted data';
  END IF;

  IF private.is_partner_user('22222222-2222-4222-8222-222222222222'::uuid) THEN
    RAISE EXCEPTION 'Unassigned synthetic user was treated as a partner member';
  END IF;

  BEGIN
    PERFORM public.admin_dashboard_counts();
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'admin_only' THEN
      v_denied := true;
    ELSE
      RAISE;
    END IF;
  END;

  IF NOT v_denied THEN
    RAISE EXCEPTION 'Non-admin RPC invocation was not rejected';
  END IF;
END
$authenticated$;
ROLLBACK;
