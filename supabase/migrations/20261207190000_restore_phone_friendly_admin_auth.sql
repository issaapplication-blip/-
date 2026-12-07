-- Restore RAFIQ admin access without mandatory TOTP/AAL2.
-- Email/password remains the primary sign-in; Google OAuth remains an alternate sign-in.
-- Authorization still requires an active admin profile. No users, factors, or QR services are modified.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles AS p
    WHERE p.id = (SELECT auth.uid())
      AND lower(coalesce(p.role, '')) = 'admin'
      AND lower(coalesce(p.status, '')) = 'active'
  );
$function$;

COMMENT ON FUNCTION public.is_admin() IS
  'Returns true only for an authenticated RAFIQ user with an active admin profile. TOTP/AAL2 is not mandatory for phone-based admin access.';
