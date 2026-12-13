-- New public-schema functions created by postgres must explicitly grant
-- EXECUTE to the application roles that require them.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated;
