-- Require a verified second factor for all admin-gated RLS policies and SECURITY DEFINER RPCs.
-- Admin UI completes Supabase TOTP enrollment/challenge before invoking is_admin().
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT (SELECT auth.jwt() ->> 'aal') = 'aal2'
    AND EXISTS (
      SELECT 1
      FROM public.profiles AS p
      WHERE p.id = (SELECT auth.uid())
        AND lower(coalesce(p.role, '')) = 'admin'
        AND lower(coalesce(p.status, '')) = 'active'
    );
$function$;

COMMENT ON FUNCTION public.is_admin() IS
  'Returns true only for an active RAFIQ admin authenticated with Supabase MFA assurance level aal2.';
