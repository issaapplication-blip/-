-- Run after the public-directory privilege fixture and proposed migration.
-- Verifies that public page queries still work while internal columns are blocked.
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

  IF has_table_privilege('anon','public.rafiq_partners','INSERT')
     OR has_table_privilege('anon','public.rafiq_partners','UPDATE')
     OR has_table_privilege('anon','public.rafiq_partners','DELETE')
     OR has_table_privilege('anon','public.rafiq_partner_ads','INSERT')
     OR has_table_privilege('anon','public.rafiq_partner_offers','UPDATE')
     OR has_table_privilege('anon','public.rafiq_pharmacies','DELETE')
     OR has_table_privilege('anon','public.rafiq_pharmacy_availability_reports','INSERT')
     OR has_table_privilege('anon','public.rafiq_gsdp_warehouses','UPDATE') THEN
    RAISE EXCEPTION 'Anonymous write privilege remains on a public directory table';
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
     OR NOT has_column_privilege('anon','public.rafiq_partner_offers','agreed_discount_percent','SELECT')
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


  IF NOT has_function_privilege('authenticated','public.current_app_role()','EXECUTE')
     OR NOT has_function_privilege('authenticated','public.current_app_status()','EXECUTE')
     OR has_function_privilege('anon','public.current_app_role()','EXECUTE')
     OR has_function_privilege('anon','public.current_app_status()','EXECUTE') THEN
    RAISE EXCEPTION 'Profile guard helper execution grants are incorrect';
  END IF;

END
$privileges$;

BEGIN;
SET LOCAL ROLE anon;
DO $public_queries$
DECLARE
  v_count integer;
BEGIN
  SELECT count(id) INTO v_count
  FROM public.rafiq_partners
  WHERE category='laboratory' AND contract_status='active' AND publication_status='published';
  IF v_count <> 1 THEN RAISE EXCEPTION 'Public partner directory query failed or exposed unpublished rows: %',v_count; END IF;

  SELECT count(id) INTO v_count
  FROM public.rafiq_partner_ads
  WHERE category='laboratory' AND status='approved'
    AND (starts_at IS NULL OR starts_at<=now()) AND (ends_at IS NULL OR ends_at>=now())
;
  IF v_count <> 1 THEN RAISE EXCEPTION 'Public approved advertisement query failed: %',v_count; END IF;

  SELECT count(partner_id) INTO v_count
  FROM public.rafiq_partner_offers
  WHERE partner_id='20000000-0000-4000-8000-000000000001' AND is_active;
  IF v_count <> 1 THEN RAISE EXCEPTION 'Public active offer query failed: %',v_count; END IF;

  SELECT count(customer_discount_percent) INTO v_count
  FROM public.rafiq_partner_offers
  WHERE partner_id='20000000-0000-4000-8000-000000000001' AND is_active;
  IF v_count <> 1 THEN RAISE EXCEPTION 'Public customer discount field is not readable: %',v_count; END IF;

  SELECT count(price_details) INTO v_count
  FROM public.rafiq_partner_offers
  WHERE partner_id='20000000-0000-4000-8000-000000000001' AND is_active;
  IF v_count <> 1 THEN RAISE EXCEPTION 'Public offer price details are not readable: %',v_count; END IF;

  SELECT count(r.id) INTO v_count
  FROM public.rafiq_pharmacy_availability_reports r
  JOIN public.rafiq_pharmacies p ON p.id=r.pharmacy_id
  WHERE r.approval_status='approved' AND r.valid_until>now()
    AND p.verification_status='verified' AND p.publication_status='published';
  IF v_count <> 1 THEN RAISE EXCEPTION 'Public verified availability query failed: %',v_count; END IF;

  SELECT count(company_name) INTO v_count
  FROM public.rafiq_gsdp_warehouses
  WHERE publication_status='published' AND certification_expires_on>=CURRENT_DATE
;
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
  SELECT count(agreed_discount_percent) INTO v_count
  FROM public.rafiq_partner_offers
  WHERE partner_id='20000000-0000-4000-8000-000000000001' AND is_active;
  IF v_count <> 1 THEN RAISE EXCEPTION 'Public center discount display is not readable: %',v_count; END IF;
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

BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','90000000-0000-4000-8000-000000000001',true);
DO $profile_rls$
DECLARE
  v_rows integer;
BEGIN
  SELECT count(*) INTO v_rows FROM public.profiles
  WHERE id='90000000-0000-4000-8000-000000000002';
  IF v_rows <> 0 THEN RAISE EXCEPTION 'User read another profile: %',v_rows; END IF;

  UPDATE public.profiles SET display_name='Owner safe edit'
  WHERE id='90000000-0000-4000-8000-000000000001';
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN RAISE EXCEPTION 'Owner could not update a safe profile field: %',v_rows; END IF;

  UPDATE public.profiles SET display_name='Cross-user edit'
  WHERE id='90000000-0000-4000-8000-000000000002';
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 0 THEN RAISE EXCEPTION 'User updated another profile: %',v_rows; END IF;

  BEGIN
    UPDATE public.profiles SET role='admin'
    WHERE id='90000000-0000-4000-8000-000000000001';
    RAISE EXCEPTION 'User unexpectedly escalated profile role';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    UPDATE public.profiles SET status='active_admin'
    WHERE id='90000000-0000-4000-8000-000000000001';
    RAISE EXCEPTION 'User unexpectedly changed protected profile status';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END
$profile_rls$;
ROLLBACK;


BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','90000000-0000-4000-8000-000000000001',true);
DO $authenticated_public_isolation$
DECLARE v_count integer;
BEGIN
  SELECT count(*) INTO v_count FROM public.rafiq_partners;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Ordinary authenticated user read partner records: %',v_count; END IF;
  SELECT count(*) INTO v_count FROM public.rafiq_partner_offers;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Ordinary authenticated user read partner offers: %',v_count; END IF;
  SELECT count(*) INTO v_count FROM public.rafiq_partner_ads;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Ordinary authenticated user read partner ads: %',v_count; END IF;
  SELECT count(*) INTO v_count FROM public.rafiq_pharmacies;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Ordinary authenticated user read pharmacy internal metadata: %',v_count; END IF;
  SELECT count(*) INTO v_count FROM public.rafiq_pharmacy_availability_reports;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Ordinary authenticated user read availability reporter data: %',v_count; END IF;
  SELECT count(*) INTO v_count FROM public.rafiq_gsdp_warehouses;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Ordinary authenticated user read warehouse source metadata: %',v_count; END IF;
  SELECT count(*) INTO v_count FROM public.rafiq_medication_catalog;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Ordinary authenticated user read public catalog through authenticated role: %',v_count; END IF;
END
$authenticated_public_isolation$;
ROLLBACK;

BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','90000000-0000-4000-8000-000000000004',true);
DO $partner_isolation$
DECLARE v_count integer;
BEGIN
  SELECT count(*) INTO v_count FROM public.rafiq_partners
  WHERE id='20000000-0000-4000-8000-000000000001';
  IF v_count <> 1 THEN RAISE EXCEPTION 'Partner cannot read its own partner row: %',v_count; END IF;
  SELECT count(*) INTO v_count FROM public.rafiq_partners
  WHERE id='20000000-0000-4000-8000-000000000003';
  IF v_count <> 0 THEN RAISE EXCEPTION 'Partner read another partner row: %',v_count; END IF;
  SELECT count(*) INTO v_count FROM public.rafiq_partner_offers
  WHERE partner_id='20000000-0000-4000-8000-000000000001';
  IF v_count <> 1 THEN RAISE EXCEPTION 'Partner cannot read its own offer: %',v_count; END IF;
  SELECT count(*) INTO v_count FROM public.rafiq_partner_offers
  WHERE partner_id='20000000-0000-4000-8000-000000000003';
  IF v_count <> 0 THEN RAISE EXCEPTION 'Partner read another partner offer: %',v_count; END IF;
  SELECT count(platform_fee_percent) INTO v_count FROM public.rafiq_partner_offers
  WHERE partner_id='20000000-0000-4000-8000-000000000001';
  IF v_count <> 1 THEN RAISE EXCEPTION 'Partner cannot read its own agreed fee details: %',v_count; END IF;
END
$partner_isolation$;
ROLLBACK;

BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','90000000-0000-4000-8000-000000000003',true);
DO $admin_visibility$
DECLARE v_count integer;
BEGIN
  SELECT count(*) INTO v_count FROM public.rafiq_partners;
  IF v_count <> 3 THEN RAISE EXCEPTION 'Admin cannot read all partner rows: %',v_count; END IF;
  SELECT count(*) INTO v_count FROM public.rafiq_partner_offers;
  IF v_count <> 2 THEN RAISE EXCEPTION 'Admin cannot read all offers: %',v_count; END IF;
  SELECT count(*) INTO v_count FROM public.rafiq_partner_ads;
  IF v_count <> 1 THEN RAISE EXCEPTION 'Admin cannot read all ads: %',v_count; END IF;
  SELECT count(*) INTO v_count FROM public.rafiq_pharmacies;
  IF v_count <> 1 THEN RAISE EXCEPTION 'Admin cannot read pharmacies: %',v_count; END IF;
  SELECT count(*) INTO v_count FROM public.rafiq_pharmacy_availability_reports;
  IF v_count <> 1 THEN RAISE EXCEPTION 'Admin cannot read availability reports: %',v_count; END IF;
  SELECT count(*) INTO v_count FROM public.rafiq_gsdp_warehouses;
  IF v_count <> 1 THEN RAISE EXCEPTION 'Admin cannot read warehouses: %',v_count; END IF;
  SELECT count(*) INTO v_count FROM public.rafiq_medication_catalog;
  IF v_count <> 1 THEN RAISE EXCEPTION 'Admin cannot read medication catalog: %',v_count; END IF;
END
$admin_visibility$;
ROLLBACK;

DO $cron_privileges$
BEGIN
  IF has_schema_privilege('anon','cron','USAGE')
     OR has_schema_privilege('authenticated','cron','USAGE')
     OR has_schema_privilege('service_role','cron','USAGE') THEN
    RAISE EXCEPTION 'Application roles retain pg_cron schema access';
  END IF;
  IF has_function_privilege('anon','cron.schedule(text,text)','EXECUTE')
     OR has_function_privilege('authenticated','cron.schedule(text,text)','EXECUTE')
     OR has_function_privilege('service_role','cron.schedule(text,text)','EXECUTE')
     OR has_function_privilege('anon','cron.unschedule(bigint)','EXECUTE')
     OR has_function_privilege('authenticated','cron.unschedule(bigint)','EXECUTE')
     OR has_function_privilege('service_role','cron.unschedule(bigint)','EXECUTE')
     OR has_function_privilege('anon','cron.job_cache_invalidate()','EXECUTE') THEN
    RAISE EXCEPTION 'Application roles retain pg_cron function execution';
  END IF;
  IF has_table_privilege('anon','cron.job','SELECT')
     OR has_table_privilege('authenticated','cron.job','SELECT')
     OR has_table_privilege('service_role','cron.job','SELECT')
     OR has_table_privilege('anon','cron.job_run_details','SELECT')
     OR has_table_privilege('anon','cron.job_run_details','DELETE') THEN
    RAISE EXCEPTION 'Application roles retain pg_cron table access';
  END IF;
  IF NOT has_schema_privilege('postgres','cron','USAGE')
     OR NOT has_function_privilege('postgres','cron.schedule(text,text)','EXECUTE') THEN
    RAISE EXCEPTION 'Database owner lost pg_cron management access';
  END IF;
  IF (SELECT count(*) FROM cron.job) <> 1
     OR (SELECT count(*) FROM cron.job_run_details) <> 1 THEN
    RAISE EXCEPTION 'pg_cron migration changed existing job history';
  END IF;
END
$cron_privileges$;
