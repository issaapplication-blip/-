-- Behavioral assertions: public/member denial, admin review access, linked reports.
BEGIN;
SET LOCAL ROLE anon;
DO $anon$
DECLARE v_verified integer; v_unverified integer; v_reports integer;
BEGIN
  SELECT count(*) INTO v_verified FROM public.rafiq_medication_catalog WHERE id = 1;
  SELECT count(*) INTO v_unverified FROM public.rafiq_medication_catalog WHERE id IN (2,3);
  SELECT count(*) INTO v_reports FROM public.rafiq_pharmacy_availability_reports;
  IF v_verified <> 1 OR v_unverified <> 0 OR v_reports <> 1 THEN
    RAISE EXCEPTION 'anon RLS failed: verified %, unverified %, reports %', v_verified, v_unverified, v_reports;
  END IF;
END
$anon$;
ROLLBACK;

BEGIN;
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","app_metadata":{"providers":["email"]},"amr":[{"method":"password"}]}';
SET LOCAL request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';
DO $member$
DECLARE v_verified integer; v_unverified integer; v_reports integer;
BEGIN
  IF public.is_admin() THEN RAISE EXCEPTION 'ordinary member incorrectly passed is_admin'; END IF;
  SELECT count(*) INTO v_verified FROM public.rafiq_medication_catalog WHERE id = 1;
  SELECT count(*) INTO v_unverified FROM public.rafiq_medication_catalog WHERE id IN (2,3);
  SELECT count(*) INTO v_reports FROM public.rafiq_pharmacy_availability_reports;
  IF v_verified <> 1 OR v_unverified <> 0 OR v_reports <> 1 THEN
    RAISE EXCEPTION 'member RLS failed: verified %, unverified %, reports %', v_verified, v_unverified, v_reports;
  END IF;
END
$member$;
ROLLBACK;

BEGIN;
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated","app_metadata":{"providers":["google"]},"amr":[{"method":"oauth"}]}';
SET LOCAL request.jwt.claim.sub = '33333333-3333-4333-8333-333333333333';
DO $admin$
DECLARE v_verified integer; v_unverified integer; v_reports integer;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'active Google OAuth admin was not recognized'; END IF;
  SELECT count(*) INTO v_verified FROM public.rafiq_medication_catalog WHERE id = 1;
  SELECT count(*) INTO v_unverified FROM public.rafiq_medication_catalog WHERE id IN (2,3);
  SELECT count(*) INTO v_reports FROM public.rafiq_pharmacy_availability_reports;
  IF v_verified <> 1 OR v_unverified <> 2 OR v_reports <> 1 THEN
    RAISE EXCEPTION 'admin review RLS failed: verified %, unverified %, reports %', v_verified, v_unverified, v_reports;
  END IF;
END
$admin$;
ROLLBACK;
