-- RLS profile update policies call these no-argument SECURITY DEFINER helpers.
-- Authenticated users may execute them for their own JWT identity; anonymous callers may not.
REVOKE ALL ON FUNCTION public.current_app_role() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.current_app_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_app_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_app_status() TO authenticated;
