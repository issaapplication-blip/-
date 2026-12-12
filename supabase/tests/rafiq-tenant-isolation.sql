-- Isolated, rollback-only tenant and private-storage RLS integration test.
-- Executed only against the ephemeral Supabase CLI database in GitHub Actions.
-- Synthetic users and partner rows are never sent to production.

BEGIN;

INSERT INTO auth.users (
  id, aud, role, email, email_confirmed_at, raw_app_meta_data,
  raw_user_meta_data, created_at, updated_at, is_sso_user, is_anonymous
) VALUES
  ('10000000-0000-4000-8000-000000000001','authenticated','authenticated','ci-partner-a@rafiq.invalid',now(),'{"provider":"email","providers":["email"]}','{"full_name":"CI Partner A"}',now(),now(),false,false),
  ('10000000-0000-4000-8000-000000000002','authenticated','authenticated','ci-partner-b@rafiq.invalid',now(),'{"provider":"email","providers":["email"]}','{"full_name":"CI Partner B"}',now(),now(),false,false);

INSERT INTO public.rafiq_partners (
  id, slug, category, name, contract_status, publication_status
) VALUES
  ('20000000-0000-4000-8000-000000000001','ci-partner-a','laboratory','CI Partner A','pending','draft'),
  ('20000000-0000-4000-8000-000000000002','ci-partner-b','laboratory','CI Partner B','pending','draft');

INSERT INTO public.rafiq_partner_users (partner_id,user_id,role,is_active) VALUES
  ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','staff',true),
  ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','staff',true);

INSERT INTO public.rafiq_partner_offers (
  id,partner_id,title,service_label,agreed_discount_percent,
  customer_discount_percent,platform_fee_percent,currency,is_active
) VALUES
  ('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','CI offer A','CI service A',30,10,5,'USD',false),
  ('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','CI offer B','CI service B',30,10,5,'USD',false);

INSERT INTO public.rafiq_daily_settlements (partner_id,statement_date,currency,redemption_count,total_due)
VALUES
  ('20000000-0000-4000-8000-000000000001','2026-12-01','USD',1,100),
  ('20000000-0000-4000-8000-000000000002','2026-12-01','USD',1,200);

INSERT INTO public.rafiq_weekly_settlements (partner_id,period_start,period_end,due_on,currency,total_due)
VALUES
  ('20000000-0000-4000-8000-000000000001','2026-11-30','2026-12-06','2026-12-15','USD',100),
  ('20000000-0000-4000-8000-000000000002','2026-11-30','2026-12-06','2026-12-15','USD',200);

INSERT INTO public.rafiq_partner_contract_documents (
  partner_id,storage_path,file_name,mime_type,file_size,document_type
) VALUES
  ('20000000-0000-4000-8000-000000000001','ci-test/partner-a.pdf','partner-a.pdf','application/pdf',1024,'signed_contract'),
  ('20000000-0000-4000-8000-000000000002','ci-test/partner-b.pdf','partner-b.pdf','application/pdf',1024,'signed_contract');

INSERT INTO public.rafiq_partner_devices (partner_id,user_id,device_key,device_label)
VALUES
  ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','CI device A'),
  ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000002','CI device B');

INSERT INTO storage.objects (bucket_id,name,owner,owner_id,metadata)
VALUES
  ('private_documents','10000000-0000-4000-8000-000000000001/document.pdf','10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','{"mimetype":"application/pdf","size":1024}'),
  ('private_documents','10000000-0000-4000-8000-000000000002/document.pdf','10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','{"mimetype":"application/pdf","size":1024}'),
  ('rafiq-contracts','ci-test/partner-a.pdf','10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','{"mimetype":"application/pdf","size":1024}');

-- Anonymous cannot see unpublished partner records, inactive offers, or private files.
SET LOCAL ROLE anon;
DO $anon$
BEGIN
  IF (SELECT count(*) FROM public.rafiq_partners WHERE id IN ('20000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002')) <> 0 THEN
    RAISE EXCEPTION 'anon can read unpublished partner records';
  END IF;
  IF (SELECT count(*) FROM public.rafiq_partner_offers WHERE id IN ('30000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002')) <> 0 THEN
    RAISE EXCEPTION 'anon can read inactive partner offers';
  END IF;
  IF (SELECT count(*) FROM storage.objects WHERE name LIKE '%/document.pdf' OR bucket_id='rafiq-contracts') <> 0 THEN
    RAISE EXCEPTION 'anon can read private storage objects';
  END IF;
END
$anon$;

-- Partner A can see only A's records and cannot change prices or manage contracts.
RESET ROLE;
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated","app_metadata":{"providers":["email"]},"amr":[{"method":"password"}]}';
SET LOCAL request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';
DO $partner_a$
DECLARE
  v_rows integer := 0;
  v_denied boolean := false;
BEGIN
  IF (SELECT count(*) FROM public.rafiq_partners WHERE id='20000000-0000-4000-8000-000000000001') <> 1
     OR (SELECT count(*) FROM public.rafiq_partners WHERE id='20000000-0000-4000-8000-000000000002') <> 0 THEN
    RAISE EXCEPTION 'partner A cross-tenant partner isolation failed';
  END IF;
  IF (SELECT count(*) FROM public.rafiq_partner_users WHERE user_id=auth.uid()) <> 1
     OR (SELECT count(*) FROM public.rafiq_partner_users WHERE user_id='10000000-0000-4000-8000-000000000002') <> 0 THEN
    RAISE EXCEPTION 'partner A membership isolation failed';
  END IF;
  IF (SELECT count(*) FROM public.rafiq_partner_offers WHERE partner_id='20000000-0000-4000-8000-000000000001') <> 1
     OR (SELECT count(*) FROM public.rafiq_partner_offers WHERE partner_id='20000000-0000-4000-8000-000000000002') <> 0 THEN
    RAISE EXCEPTION 'partner A offer isolation failed';
  END IF;
  IF (SELECT count(*) FROM public.rafiq_daily_settlements WHERE partner_id='20000000-0000-4000-8000-000000000001') <> 1
     OR (SELECT count(*) FROM public.rafiq_daily_settlements WHERE partner_id='20000000-0000-4000-8000-000000000002') <> 0 THEN
    RAISE EXCEPTION 'partner A daily settlement isolation failed';
  END IF;
  IF (SELECT count(*) FROM public.rafiq_weekly_settlements WHERE partner_id='20000000-0000-4000-8000-000000000001') <> 1
     OR (SELECT count(*) FROM public.rafiq_weekly_settlements WHERE partner_id='20000000-0000-4000-8000-000000000002') <> 0 THEN
    RAISE EXCEPTION 'partner A weekly settlement isolation failed';
  END IF;
  IF (SELECT count(*) FROM public.rafiq_partner_contract_documents) <> 0 THEN
    RAISE EXCEPTION 'partner staff can read administrative contract documents';
  END IF;
  IF (SELECT count(*) FROM public.rafiq_partner_devices WHERE user_id=auth.uid()) <> 1
     OR (SELECT count(*) FROM public.rafiq_partner_devices WHERE user_id='10000000-0000-4000-8000-000000000002') <> 0 THEN
    RAISE EXCEPTION 'partner A device isolation failed';
  END IF;
  IF (SELECT count(*) FROM storage.objects WHERE bucket_id='private_documents' AND name LIKE '10000000-0000-4000-8000-000000000001/%') <> 1
     OR (SELECT count(*) FROM storage.objects WHERE bucket_id='private_documents' AND name LIKE '10000000-0000-4000-8000-000000000002/%') <> 0
     OR (SELECT count(*) FROM storage.objects WHERE bucket_id='rafiq-contracts') <> 0 THEN
    RAISE EXCEPTION 'partner A private storage isolation failed';
  END IF;

  BEGIN
    UPDATE public.rafiq_partner_offers SET agreed_discount_percent=1
      WHERE id='30000000-0000-4000-8000-000000000001';
    GET DIAGNOSTICS v_rows = ROW_COUNT;
  EXCEPTION WHEN insufficient_privilege THEN
    v_rows := 0;
  END;
  IF v_rows <> 0 THEN RAISE EXCEPTION 'partner staff changed an agreed price'; END IF;

  BEGIN
    INSERT INTO public.rafiq_partner_offers (
      partner_id,title,service_label,agreed_discount_percent,
      customer_discount_percent,platform_fee_percent,currency
    ) VALUES ('20000000-0000-4000-8000-000000000001','forbidden','forbidden',30,10,5,'USD');
  EXCEPTION WHEN insufficient_privilege THEN
    v_denied := true;
  END;
  IF NOT v_denied THEN RAISE EXCEPTION 'partner staff created an offer without admin approval'; END IF;

  v_denied := false;
  BEGIN
    PERFORM public.admin_dashboard_counts();
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM='admin_only' THEN v_denied := true; ELSE RAISE; END IF;
  END;
  IF NOT v_denied THEN RAISE EXCEPTION 'partner staff invoked an admin RPC'; END IF;
END
$partner_a$;

-- Partner B sees only B's records; it cannot use A's membership as an oracle.
SET LOCAL request.jwt.claims = '{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated","app_metadata":{"providers":["email"]},"amr":[{"method":"password"}]}';
SET LOCAL request.jwt.claim.sub = '10000000-0000-4000-8000-000000000002';
DO $partner_b$
BEGIN
  IF (SELECT count(*) FROM public.rafiq_partners WHERE id='20000000-0000-4000-8000-000000000002') <> 1
     OR (SELECT count(*) FROM public.rafiq_partners WHERE id='20000000-0000-4000-8000-000000000001') <> 0 THEN
    RAISE EXCEPTION 'partner B cross-tenant partner isolation failed';
  END IF;
  IF (SELECT count(*) FROM public.rafiq_partner_offers WHERE partner_id='20000000-0000-4000-8000-000000000002') <> 1
     OR (SELECT count(*) FROM public.rafiq_partner_offers WHERE partner_id='20000000-0000-4000-8000-000000000001') <> 0 THEN
    RAISE EXCEPTION 'partner B offer isolation failed';
  END IF;
  IF (SELECT count(*) FROM public.rafiq_daily_settlements WHERE partner_id='20000000-0000-4000-8000-000000000002') <> 1
     OR (SELECT count(*) FROM public.rafiq_daily_settlements WHERE partner_id='20000000-0000-4000-8000-000000000001') <> 0 THEN
    RAISE EXCEPTION 'partner B daily settlement isolation failed';
  END IF;
  IF (SELECT count(*) FROM storage.objects WHERE bucket_id='private_documents' AND name LIKE '10000000-0000-4000-8000-000000000002/%') <> 1
     OR (SELECT count(*) FROM storage.objects WHERE bucket_id='private_documents' AND name LIKE '10000000-0000-4000-8000-000000000001/%') <> 0
     OR (SELECT count(*) FROM storage.objects WHERE bucket_id='rafiq-contracts') <> 0 THEN
    RAISE EXCEPTION 'partner B private storage isolation failed';
  END IF;
END
$partner_b$;

ROLLBACK;
