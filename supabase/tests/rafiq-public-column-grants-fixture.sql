-- Disposable PostgreSQL fixture for public-directory column privilege regression.
-- This database is isolated in GitHub Actions; no production records are used.
DO $roles$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='supabase_admin') THEN CREATE ROLE supabase_admin NOLOGIN; END IF;
END
$roles$;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role, supabase_admin;
GRANT CREATE ON SCHEMA public TO supabase_admin;

-- Profile guard-function fixture: mirrors the production self-update policy.
CREATE SCHEMA IF NOT EXISTS auth;
CREATE OR REPLACE FUNCTION auth.uid()
RETURNS uuid LANGUAGE sql STABLE
AS $auth_uid$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $auth_uid$;
GRANT USAGE ON SCHEMA auth TO authenticated;
GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY,
  role text NOT NULL DEFAULT 'family',
  status text NOT NULL DEFAULT 'active',
  display_name text NOT NULL
);
INSERT INTO public.profiles (id, role, status, display_name) VALUES
  ('90000000-0000-4000-8000-000000000001','family','active','Owner test account'),
  ('90000000-0000-4000-8000-000000000002','family','active','Other test account'),
  ('90000000-0000-4000-8000-000000000003','admin','active','Admin test account'),
  ('90000000-0000-4000-8000-000000000004','partner','active','Partner test account');
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
CREATE POLICY profiles_select_own ON public.profiles FOR SELECT TO authenticated
  USING (id=(SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.current_app_role()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$ SELECT role FROM public.profiles WHERE id=(SELECT auth.uid()) $function$;
CREATE OR REPLACE FUNCTION public.current_app_status()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$ SELECT status FROM public.profiles WHERE id=(SELECT auth.uid()) $function$;
REVOKE ALL ON FUNCTION public.current_app_role() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.current_app_status() FROM PUBLIC, anon, authenticated;
CREATE POLICY profiles_update_safe ON public.profiles FOR UPDATE TO authenticated
  USING (id=(SELECT auth.uid()))
  WITH CHECK (
    id=(SELECT auth.uid())
    AND role=(SELECT public.current_app_role())
    AND status=(SELECT public.current_app_status())
  );

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id=(SELECT auth.uid()) AND role='admin' AND status='active'
  )
$function$;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

CREATE TABLE public.rafiq_partners (
  id uuid PRIMARY KEY, category text NOT NULL, name text NOT NULL,
  description text, region text, address text, public_phone text,
  public_whatsapp text, website text, services text[] NOT NULL DEFAULT '{}',
  logo_url text, contract_status text NOT NULL, publication_status text NOT NULL,
  billing_contact_name text, billing_email text, billing_whatsapp text,
  settlement_frequency text NOT NULL DEFAULT 'monthly',
  settlement_close_time time NOT NULL DEFAULT '16:00',
  settlement_timezone text NOT NULL DEFAULT 'Asia/Beirut',
  created_by uuid, created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(), slug text
);

CREATE TABLE public.rafiq_partner_users (
  user_id uuid NOT NULL, partner_id uuid NOT NULL, is_active boolean NOT NULL DEFAULT true,
  PRIMARY KEY (user_id,partner_id)
);
ALTER TABLE public.rafiq_partner_users ENABLE ROW LEVEL SECURITY;
CREATE SCHEMA private;
CREATE OR REPLACE FUNCTION private.is_partner_user(p_partner_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.rafiq_partner_users pu
    WHERE pu.partner_id=p_partner_id AND pu.user_id=(SELECT auth.uid()) AND pu.is_active
  )
$function$;
GRANT USAGE ON SCHEMA private TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_partner_user(uuid) TO authenticated;

CREATE TABLE public.rafiq_partner_ads (
  id uuid PRIMARY KEY, partner_id uuid, category text NOT NULL,
  advertiser_name text NOT NULL, title text NOT NULL, description text,
  image_url text, contact_phone text, contact_whatsapp text, website_url text,
  starts_at timestamptz, ends_at timestamptz, status text NOT NULL,
  created_by uuid, approved_by uuid, approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.rafiq_partner_offers (
  id uuid PRIMARY KEY, partner_id uuid NOT NULL, title text NOT NULL,
  service_label text NOT NULL, agreed_discount_percent numeric NOT NULL,
  customer_discount_percent numeric NOT NULL, platform_fee_percent numeric NOT NULL,
  currency text NOT NULL, terms text, price_details text,
  starts_at timestamptz, ends_at timestamptz, is_active boolean NOT NULL DEFAULT false,
  approved_by uuid, approved_at timestamptz, created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.rafiq_pharmacies (
  id uuid PRIMARY KEY, name text NOT NULL, governorate text NOT NULL,
  district text, locality text, address text, public_phone text, website text,
  verification_status text NOT NULL, publication_status text NOT NULL,
  source_name text, source_url text, verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  source_checked_at timestamptz, directory_fingerprint text
);

CREATE TABLE public.rafiq_medication_catalog (
  id uuid PRIMARY KEY, publication_status text NOT NULL, market_status text NOT NULL,
  registration_verified_at timestamptz, registration_number text
);

CREATE TABLE public.rafiq_pharmacy_availability_reports (
  id uuid PRIMARY KEY, pharmacy_id uuid NOT NULL, medication_id uuid NOT NULL,
  status text NOT NULL, report_channel text NOT NULL, approval_status text NOT NULL,
  reported_by uuid, verified_by uuid, source_note text,
  reported_at timestamptz NOT NULL DEFAULT now(), valid_until timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.rafiq_gsdp_warehouses (
  id uuid PRIMARY KEY, company_name text NOT NULL, facility_address text NOT NULL,
  certification_date date, certification_expires_on date NOT NULL,
  source_name text, source_url text, source_checked_at timestamptz,
  publication_status text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.rafiq_partners, public.rafiq_partner_ads,
  public.rafiq_partner_offers, public.rafiq_pharmacies,
  public.rafiq_pharmacy_availability_reports, public.rafiq_gsdp_warehouses,
  public.rafiq_medication_catalog TO authenticated;

GRANT SELECT (
  id,category,name,description,region,address,public_phone,public_whatsapp,website,
  services,logo_url,contract_status,publication_status
) ON TABLE public.rafiq_partners TO anon;
GRANT SELECT (
  id,partner_id,category,advertiser_name,title,description,image_url,contact_phone,
  contact_whatsapp,website_url,starts_at,ends_at,status,created_at
) ON TABLE public.rafiq_partner_ads TO anon;
GRANT SELECT (
  partner_id,title,service_label,agreed_discount_percent,customer_discount_percent,
  currency,terms,price_details,starts_at,ends_at,is_active
) ON TABLE public.rafiq_partner_offers TO anon;
GRANT SELECT (
  id,name,governorate,district,locality,address,public_phone,verification_status,publication_status
) ON TABLE public.rafiq_pharmacies TO anon;
GRANT SELECT (
  id,pharmacy_id,medication_id,status,report_channel,approval_status,reported_at,valid_until
) ON TABLE public.rafiq_pharmacy_availability_reports TO anon;
GRANT SELECT (
  company_name,facility_address,certification_date,certification_expires_on,publication_status
) ON TABLE public.rafiq_gsdp_warehouses TO anon;
GRANT SELECT (
  id,publication_status,market_status,registration_verified_at,registration_number
) ON TABLE public.rafiq_medication_catalog TO anon;

ALTER TABLE public.rafiq_partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rafiq_partner_ads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rafiq_partner_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rafiq_pharmacies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rafiq_medication_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rafiq_pharmacy_availability_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rafiq_gsdp_warehouses ENABLE ROW LEVEL SECURITY;

CREATE POLICY rafiq_partners_public_read ON public.rafiq_partners FOR SELECT TO anon,authenticated
  USING (contract_status='active' AND publication_status='published');
CREATE POLICY rafiq_partners_staff_read ON public.rafiq_partners FOR SELECT TO authenticated
  USING (private.is_partner_user(id));
CREATE POLICY rafiq_partners_admin_all ON public.rafiq_partners FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY rafiq_partner_ads_public_read ON public.rafiq_partner_ads FOR SELECT TO anon,authenticated
  USING (status='approved' AND (starts_at IS NULL OR starts_at<=now())
    AND (ends_at IS NULL OR ends_at>=now())
    AND (partner_id IS NULL OR EXISTS (
      SELECT 1 FROM public.rafiq_partners p
      WHERE p.id=partner_id AND p.category=rafiq_partner_ads.category
        AND p.contract_status='active' AND p.publication_status='published'
    )));
CREATE POLICY rafiq_partner_ads_admin_all ON public.rafiq_partner_ads FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY rafiq_offers_public_read ON public.rafiq_partner_offers FOR SELECT TO anon,authenticated
  USING (is_active AND (starts_at IS NULL OR starts_at<=now())
    AND (ends_at IS NULL OR ends_at>=now())
    AND EXISTS (
      SELECT 1 FROM public.rafiq_partners p
      WHERE p.id=partner_id AND p.contract_status='active' AND p.publication_status='published'
    ));
CREATE POLICY rafiq_offers_staff_read ON public.rafiq_partner_offers FOR SELECT TO authenticated
  USING (private.is_partner_user(partner_id));
CREATE POLICY rafiq_offers_admin_all ON public.rafiq_partner_offers FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Public can read published verified RAFIQ pharmacies" ON public.rafiq_pharmacies FOR SELECT TO anon,authenticated
  USING (verification_status='verified' AND publication_status='published');
CREATE POLICY "Public can read verified marketed RAFIQ medication catalog" ON public.rafiq_medication_catalog FOR SELECT TO anon,authenticated
  USING (publication_status='published' AND market_status='marketed'
    AND registration_verified_at IS NOT NULL AND nullif(btrim(registration_number),'') IS NOT NULL);
CREATE POLICY "Admins can review published marketed RAFIQ medication catalog" ON public.rafiq_medication_catalog FOR SELECT TO authenticated
  USING (public.is_admin() AND publication_status='published' AND market_status='marketed');
CREATE POLICY "Public can read approved current verified RAFIQ availability" ON public.rafiq_pharmacy_availability_reports FOR SELECT TO anon,authenticated
  USING (approval_status='approved' AND valid_until>now()
    AND EXISTS (
      SELECT 1 FROM public.rafiq_pharmacies p
      WHERE p.id=pharmacy_id AND p.verification_status='verified' AND p.publication_status='published'
    )
    AND EXISTS (
      SELECT 1 FROM public.rafiq_medication_catalog m
      WHERE m.id=medication_id AND m.publication_status='published'
        AND m.market_status='marketed' AND m.registration_verified_at IS NOT NULL
        AND nullif(btrim(m.registration_number),'') IS NOT NULL
    ));
CREATE POLICY "Public can read current published GSDP warehouses" ON public.rafiq_gsdp_warehouses FOR SELECT TO anon,authenticated
  USING (publication_status='published' AND certification_expires_on>=CURRENT_DATE);

INSERT INTO public.rafiq_partners (
  id,category,name,description,region,address,public_phone,public_whatsapp,website,services,
  contract_status,publication_status,billing_contact_name,billing_email,billing_whatsapp,
  settlement_frequency,settlement_close_time,settlement_timezone,created_by,slug
) VALUES
  ('20000000-0000-4000-8000-000000000001','laboratory','Published Test Partner','Public description','North','Public address','111','222','https://example.test',ARRAY['Lab'],
   'active','published','Private Billing Contact','billing@example.invalid','333','weekly','15:00','Asia/Beirut','10000000-0000-4000-8000-000000000001','published-test'),
  ('20000000-0000-4000-8000-000000000002','laboratory','Draft Test Partner','Private draft','North','Private address',null,null,null,ARRAY[]::text[],
   'pending','draft','Draft Contact','draft@example.invalid','444','monthly','16:00','Asia/Beirut','10000000-0000-4000-8000-000000000002','draft-test'),
  ('20000000-0000-4000-8000-000000000003','radiology_center','Second Published Partner','Public description','South','Public address 2','444','555','https://example2.test',ARRAY['Imaging'],
   'active','published','Second Private Billing','second-billing@example.invalid','666','monthly','16:00','Asia/Beirut','10000000-0000-4000-8000-000000000003','second-published');

INSERT INTO public.rafiq_partner_users(user_id,partner_id,is_active)
VALUES ('90000000-0000-4000-8000-000000000004','20000000-0000-4000-8000-000000000001',true);

INSERT INTO public.rafiq_partner_ads (
  id,partner_id,category,advertiser_name,title,description,image_url,contact_phone,
  contact_whatsapp,website_url,starts_at,ends_at,status,created_by,approved_by,approved_at
) VALUES
  ('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','laboratory','Public Advertiser','Public Ad','Public ad text',null,'111','222',null,now()-interval '1 day',now()+interval '1 day','approved','10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',now());

INSERT INTO public.rafiq_partner_offers (
  id,partner_id,title,service_label,agreed_discount_percent,customer_discount_percent,
  platform_fee_percent,currency,terms,price_details,starts_at,ends_at,is_active,
  approved_by,approved_at,created_by
) VALUES
  ('40000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',
   'Public Offer','Lab service',25,10,17.5,'USD','Public terms','Public price details',
   now()-interval '1 day',now()+interval '1 day',true,
   '10000000-0000-4000-8000-000000000001',now(),'10000000-0000-4000-8000-000000000001'),
  ('40000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000003',
   'Second Public Offer','Imaging service',20,8,12.5,'USD','Public terms 2','Public price details 2',
   now()-interval '1 day',now()+interval '1 day',true,
   '10000000-0000-4000-8000-000000000003',now(),'10000000-0000-4000-8000-000000000003');

INSERT INTO public.rafiq_pharmacies (
  id,name,governorate,district,locality,address,public_phone,website,
  verification_status,publication_status,source_name,source_url,verified_at,source_checked_at,directory_fingerprint
) VALUES
  ('50000000-0000-4000-8000-000000000001','Published Pharmacy','North','District','Town','Public address','123','https://pharmacy.example',
   'verified','published','Private source label','https://source.example',now(),now(),'private-fingerprint');

INSERT INTO public.rafiq_medication_catalog (
  id,publication_status,market_status,registration_verified_at,registration_number
) VALUES
  ('60000000-0000-4000-8000-000000000001','published','marketed',now(),'MOH-TEST-001');

INSERT INTO public.rafiq_pharmacy_availability_reports (
  id,pharmacy_id,medication_id,status,report_channel,approval_status,
  reported_by,verified_by,source_note,reported_at,valid_until
) VALUES
  ('70000000-0000-4000-8000-000000000001',
   '50000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001',
   'available','phone','approved','10000000-0000-4000-8000-000000000001',
   '10000000-0000-4000-8000-000000000001','Private verifier note',now(),now()+interval '1 day');

INSERT INTO public.rafiq_gsdp_warehouses (
  id,company_name,facility_address,certification_date,certification_expires_on,
  source_name,source_url,source_checked_at,publication_status
) VALUES
  ('80000000-0000-4000-8000-000000000001','Published Warehouse','Public facility address',
   CURRENT_DATE-10,CURRENT_DATE+30,'Official source','https://source.example',now(),'published');

CREATE FUNCTION public.calculate_platform_commission(numeric,numeric,numeric)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT '{}'::jsonb $$;
CREATE FUNCTION public.rafig_discount_touch_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END $$;
CREATE FUNCTION public.rafiq_validate_partner_ad()
RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END $$;
GRANT EXECUTE ON FUNCTION public.calculate_platform_commission(numeric,numeric,numeric) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rafig_discount_touch_updated_at() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rafiq_validate_partner_ad() TO anon, authenticated;

-- pg_cron privilege fixture: model the extension's owner-scoped job policies and PUBLIC grants.
CREATE SCHEMA cron;
CREATE TABLE cron.job (
  jobid bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username text NOT NULL
);
CREATE TABLE cron.job_run_details (
  runid bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  jobid bigint NOT NULL,
  username text NOT NULL
);
ALTER TABLE cron.job ENABLE ROW LEVEL SECURITY;
ALTER TABLE cron.job_run_details ENABLE ROW LEVEL SECURITY;
CREATE POLICY cron_job_policy ON cron.job FOR ALL TO PUBLIC
  USING (username = CURRENT_USER) WITH CHECK (username = CURRENT_USER);
CREATE POLICY cron_job_run_details_policy ON cron.job_run_details FOR ALL TO PUBLIC
  USING (username = CURRENT_USER) WITH CHECK (username = CURRENT_USER);
INSERT INTO cron.job(username) VALUES ('postgres');
INSERT INTO cron.job_run_details(jobid,username) VALUES (1,'postgres');

CREATE FUNCTION cron.schedule(schedule text, command text)
RETURNS bigint LANGUAGE sql AS $function$ SELECT 1::bigint $function$;
CREATE FUNCTION cron.schedule(job_name text, schedule text, command text)
RETURNS bigint LANGUAGE sql AS $function$ SELECT 1::bigint $function$;
CREATE FUNCTION cron.unschedule(job_id bigint)
RETURNS boolean LANGUAGE sql AS $function$ SELECT true $function$;
CREATE FUNCTION cron.unschedule(job_name text)
RETURNS boolean LANGUAGE sql AS $function$ SELECT true $function$;
CREATE FUNCTION cron.job_cache_invalidate()
RETURNS void LANGUAGE plpgsql AS $function$ BEGIN RETURN; END $function$;

GRANT ALL ON SCHEMA cron TO PUBLIC;
GRANT ALL ON TABLE cron.job, cron.job_run_details TO PUBLIC;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA cron TO PUBLIC;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA cron TO PUBLIC;
