begin;

-- Public pages must not read partner-specific prices, discounts, agreement terms or commission.
drop policy if exists rafiq_offers_public_read on public.rafiq_partner_offers;

-- Remove any table-level grant and all legacy column-level grants from unauthenticated visitors.
revoke all privileges on table public.rafiq_partner_offers from anon;
revoke select (
  id,
  partner_id,
  title,
  service_label,
  terms,
  agreed_discount_percent,
  customer_discount_percent,
  platform_fee_percent,
  currency,
  starts_at,
  ends_at,
  is_active,
  approved_by,
  approved_at,
  created_by,
  created_at,
  updated_at,
  price_details
) on table public.rafiq_partner_offers from anon;

-- Keep authenticated admin and linked-institution policies and grants unchanged.
commit;
