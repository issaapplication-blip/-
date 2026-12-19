-- Column-level access assertions for the public medication catalog.
DO $assert$
BEGIN
  IF has_table_privilege('anon', 'public.rafiq_medication_catalog', 'SELECT')
     OR has_table_privilege('authenticated', 'public.rafiq_medication_catalog', 'SELECT') THEN
    RAISE EXCEPTION 'Browser roles unexpectedly retain table-level SELECT';
  END IF;

  IF has_column_privilege('anon', 'public.rafiq_medication_catalog', 'pharmacist_margin', 'SELECT')
     OR has_column_privilege('authenticated', 'public.rafiq_medication_catalog', 'pharmacist_margin', 'SELECT') THEN
    RAISE EXCEPTION 'pharmacist_margin is still selectable by a browser role';
  END IF;

  IF NOT has_column_privilege('anon', 'public.rafiq_medication_catalog', 'name', 'SELECT')
     OR NOT has_column_privilege('anon', 'public.rafiq_medication_catalog', 'public_price_lbp', 'SELECT')
     OR NOT has_column_privilege('authenticated', 'public.rafiq_medication_catalog', 'registration_number', 'SELECT') THEN
    RAISE EXCEPTION 'Expected public medication search columns lost SELECT access';
  END IF;

  IF NOT has_table_privilege('service_role', 'public.rafiq_medication_catalog', 'SELECT')
     OR NOT has_column_privilege('service_role', 'public.rafiq_medication_catalog', 'pharmacist_margin', 'SELECT') THEN
    RAISE EXCEPTION 'service_role operational access changed unexpectedly';
  END IF;
END
$assert$;

BEGIN;
SET LOCAL ROLE anon;
DO $anon$
BEGIN
  BEGIN
    EXECUTE 'SELECT pharmacist_margin FROM public.rafiq_medication_catalog LIMIT 1';
    RAISE EXCEPTION 'anon unexpectedly selected pharmacist_margin';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  PERFORM (SELECT count(*) FROM public.rafiq_medication_catalog WHERE publication_status='published' AND market_status='marketed');
END
$anon$;
ROLLBACK;

BEGIN;
SET LOCAL ROLE authenticated;
DO $authenticated$
BEGIN
  BEGIN
    EXECUTE 'SELECT pharmacist_margin FROM public.rafiq_medication_catalog LIMIT 1';
    RAISE EXCEPTION 'authenticated unexpectedly selected pharmacist_margin';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END
$authenticated$;
ROLLBACK;
