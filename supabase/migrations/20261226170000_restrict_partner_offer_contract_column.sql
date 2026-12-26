-- Keep the customer-facing discount public while hiding RAFIQ's negotiated contract rate.
-- This migration does not change partner/admin access or any offer rows.
BEGIN;
REVOKE SELECT (agreed_discount_percent)
  ON TABLE public.rafiq_partner_offers
  FROM anon;
COMMIT;

NOTIFY pgrst, 'reload schema';
