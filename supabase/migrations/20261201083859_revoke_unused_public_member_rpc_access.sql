-- Revoke stale public member lookup RPCs that are no longer used by the public RAFIQ site.
-- These SECURITY DEFINER functions exposed member names/status by barcode token
-- or aggregate counts to anonymous callers through the default PUBLIC EXECUTE grant.
-- Current public barcode page explicitly does not validate legacy membership codes.

begin;
revoke all on function public.public_member_barcode(text) from public, anon, authenticated;
revoke all on function public.public_member_count() from public, anon, authenticated;
commit;
