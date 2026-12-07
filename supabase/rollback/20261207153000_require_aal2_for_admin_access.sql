-- Rollback: restore the previous active-admin check without the AAL2 requirement.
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
  'Returns true only for an active RAFIQ admin.';
