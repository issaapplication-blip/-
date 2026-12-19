-- Disposable PostgreSQL fixture for RAFIQ medication RLS migration tests.
-- The auth helpers and is_admin() body mirror the current production implementation.
-- Runs only in an ephemeral GitHub Actions PostgreSQL service, never Supabase production.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN;
CREATE SCHEMA auth;
CREATE SCHEMA private;

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY,
  role text NOT NULL,
  status text NOT NULL
);
INSERT INTO public.profiles VALUES
  ('33333333-3333-4333-8333-333333333333', 'admin', 'active');

CREATE OR REPLACE FUNCTION auth.jwt()
RETURNS jsonb LANGUAGE sql STABLE
AS $$
  SELECT COALESCE(NULLIF(current_setting('request.jwt.claims', true), ''), '{}')::jsonb;
$$;
CREATE OR REPLACE FUNCTION auth.uid()
RETURNS uuid LANGUAGE sql STABLE
AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT
    coalesce((SELECT auth.jwt() -> 'app_metadata' -> 'providers'), '[]'::jsonb) ? 'google'
    AND coalesce((SELECT auth.jwt() -> 'amr'), '[]'::jsonb) @> '[{"method":"oauth"}]'::jsonb
    AND EXISTS (
      SELECT 1
      FROM public.profiles AS p
      WHERE p.id = (SELECT auth.uid())
        AND lower(coalesce(p.role, '')) = 'admin'
        AND lower(coalesce(p.status, '')) = 'active'
    );
$function$;
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

CREATE TABLE public.rafiq_medication_catalog (
  id integer PRIMARY KEY,
  name text NOT NULL,
  brand_name text,
  active_ingredient text,
  strength text,
  dosage_form text,
  registration_number text,
  source_name text,
  source_url text,
  source_checked_at timestamptz,
  publication_status text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  moph_code text,
  presentation text,
  agent text,
  manufacturer text,
  country text,
  public_price_lbp numeric,
  public_price_usd numeric,
  pharmacist_margin numeric,
  price_stratum text,
  price_effective_date date,
  market_status text NOT NULL,
  atc_code text,
  route_of_administration text,
  package_description text,
  registration_source text,
  registration_verified_at timestamptz
);
CREATE TABLE public.rafiq_pharmacies (
  id integer PRIMARY KEY,
  verification_status text NOT NULL,
  publication_status text NOT NULL
);
CREATE TABLE public.rafiq_pharmacy_availability_reports (
  id integer PRIMARY KEY,
  pharmacy_id integer NOT NULL,
  medication_id integer NOT NULL,
  approval_status text NOT NULL,
  valid_until timestamptz NOT NULL
);

ALTER TABLE public.rafiq_medication_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rafiq_pharmacies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rafiq_pharmacy_availability_reports ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.rafiq_medication_catalog,
  public.rafiq_pharmacies,
  public.rafiq_pharmacy_availability_reports TO anon, authenticated;
GRANT SELECT ON public.rafiq_medication_catalog TO service_role;

CREATE POLICY "Public can read published marketed RAFIQ medication catalog"
ON public.rafiq_medication_catalog FOR SELECT TO anon, authenticated
USING (publication_status = 'published' AND market_status = 'marketed');

CREATE POLICY "Public can read verified published pharmacies"
ON public.rafiq_pharmacies FOR SELECT TO anon, authenticated
USING (verification_status = 'verified' AND publication_status = 'published');

CREATE POLICY "Public can read approved current marketed RAFIQ availability reports"
ON public.rafiq_pharmacy_availability_reports FOR SELECT TO anon, authenticated
USING (
  approval_status = 'approved'
  AND valid_until > now()
  AND EXISTS (
    SELECT 1 FROM public.rafiq_pharmacies p
    WHERE p.id = pharmacy_id
      AND p.verification_status = 'verified'
      AND p.publication_status = 'published'
  )
);

INSERT INTO public.rafiq_medication_catalog
  (id, name, publication_status, market_status, registration_verified_at, registration_number, pharmacist_margin)
VALUES
  (1, 'Verified Medicine', 'published', 'marketed', now(), 'LB-REG-001', 20.00),
  (2, 'Unverified Medicine', 'published', 'marketed', NULL, 'LB-REG-002', 15.00),
  (3, 'Blank Registration Medicine', 'published', 'marketed', now(), '   ', 10.00);
INSERT INTO public.rafiq_pharmacies VALUES
  (10, 'verified', 'published');
INSERT INTO public.rafiq_pharmacy_availability_reports VALUES
  (100, 10, 1, 'approved', now() + interval '1 day'),
  (101, 10, 2, 'approved', now() + interval '1 day');
