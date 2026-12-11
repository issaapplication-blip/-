-- Provide a safe server-side coupon preview without granting access to token_hash.
begin;

create or replace function private.preview_partner_coupon_at_center(
  p_token text,
  p_partner_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if auth.uid() is null then
    raise exception 'authentication_required';
  end if;
  if p_partner_id is null or not private.is_partner_user(p_partner_id) then
    raise exception 'partner_access_denied';
  end if;
  if coalesce(p_token, '') !~ '^[0-9a-fA-F]{48}$' then
    raise exception 'invalid_or_used_code';
  end if;

  select jsonb_build_object(
    'coupon_id', c.id,
    'partner_id', c.partner_id,
    'referral_id', c.referral_id,
    'offer_id', c.offer_id,
    'expires_at', c.expires_at,
    'customer_reference', r.customer_reference,
    'service_label', r.service_label,
    'partner_name', p.name,
    'offer_title', o.title,
    'agreed_discount_percent', o.agreed_discount_percent,
    'customer_discount_percent', o.customer_discount_percent,
    'platform_fee_percent', o.platform_fee_percent,
    'currency', o.currency,
    'price_details', o.price_details,
    'terms', o.terms
  )
  into v_result
  from public.rafiq_partner_coupons c
  join public.rafiq_referrals r
    on r.id = c.referral_id and r.partner_id = c.partner_id
  join public.rafiq_partner_offers o
    on o.id = c.offer_id and o.partner_id = c.partner_id
  join public.rafiq_partners p on p.id = c.partner_id
  where c.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
    and c.partner_id = p_partner_id
    and c.status = 'issued'
    and c.expires_at > now()
    and r.status = 'issued'
    and o.is_active
    and (o.starts_at is null or o.starts_at <= now())
    and (o.ends_at is null or o.ends_at >= now())
    and p.contract_status = 'active';

  if v_result is null then
    raise exception 'invalid_or_used_code_or_wrong_center';
  end if;

  return v_result;
end;
$$;

revoke all on function private.preview_partner_coupon_at_center(text, uuid) from public, anon;
grant execute on function private.preview_partner_coupon_at_center(text, uuid) to authenticated;

create or replace function public.rafiq_preview_partner_coupon_at_center(
  p_token text,
  p_partner_id uuid
) returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.preview_partner_coupon_at_center(p_token, p_partner_id);
$$;

revoke all on function public.rafiq_preview_partner_coupon_at_center(text, uuid) from public, anon;
grant execute on function public.rafiq_preview_partner_coupon_at_center(text, uuid) to authenticated;

commit;
