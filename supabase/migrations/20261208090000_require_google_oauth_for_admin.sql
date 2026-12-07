-- Require a Google-linked identity and an OAuth-authenticated session for RAFIQ admin access.
-- This is enforced in the database, not only by hiding password fields in the UI.
-- TOTP/AAL2 is not required on the phone; enable Google 2-Step Verification on the Google account.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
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

COMMENT ON FUNCTION public.is_admin() IS
  'Returns true only for an active RAFIQ admin using a Google-linked OAuth session. Email/password sessions are not authorized for admin operations.';
