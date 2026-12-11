-- Enforce opaque non-personal references and keep coupon token hashes private.
begin;

create or replace function private.issue_partner_coupon(
  p_partner_id uuid,
  p_offer_id uuid,
  p_customer_reference text,
  p_expires_at timestamptz default (now() + interval '7 days')
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_offer record;
  v_referral_id uuid;
  v_token text;
  v_reference text := upper(trim(coalesce(p_customer_reference, '')));
begin
  if not coalesce(public.is_admin(), false) then
    raise exception 'admin_only';
  end if;

  if v_reference !~ '^RFQ-[0-9]{8}-[A-F0-9]{8}$' then
    raise exception 'invalid_non_personal_reference';
  end if;

  if p_expires_at <= now() or p_expires_at > now() + interval '30 days' then
    raise exception 'invalid_expiry';
  end if;

  select o.*, p.name as partner_name
    into v_offer
  from public.rafiq_partner_offers o
  join public.rafiq_partners p on p.id = o.partner_id
  where o.id = p_offer_id
    and o.partner_id = p_partner_id
    and o.is_active
    and p.contract_status = 'active'
    and (o.starts_at is null or o.starts_at <= now())
    and (o.ends_at is null or o.ends_at >= now())
  for update of o;

  if not found then
    raise exception 'partner_offer_not_active';
  end if;

  v_token := encode(extensions.gen_random_bytes(24), 'hex');

  insert into public.rafiq_referrals(
    partner_id, offer_id, customer_reference, service_label, created_by
  )
  values (
    p_partner_id, p_offer_id, v_reference, v_offer.service_label, auth.uid()
  )
  returning id into v_referral_id;

  insert into public.rafiq_partner_coupons(
    partner_id, referral_id, offer_id, token_hash, code_prefix, issued_by, expires_at
  )
  values (
    p_partner_id,
    v_referral_id,
    p_offer_id,
    encode(extensions.digest(v_token, 'sha256'), 'hex'),
    upper(substr(v_token, 1, 8)),
    auth.uid(),
    p_expires_at
  );

  insert into public.rafiq_partner_audit(partner_id, actor_id, action, details)
  values (
    p_partner_id,
    auth.uid(),
    'coupon_issued',
    jsonb_build_object('referral_id', v_referral_id, 'offer_id', p_offer_id)
  );

  return jsonb_build_object(
    'token', v_token,
    'referral_id', v_referral_id,
    'partner_name', v_offer.partner_name,
    'expires_at', p_expires_at
  );
end;
$$;

revoke all on function private.issue_partner_coupon(uuid, uuid, text, timestamptz) from public, anon;
grant execute on function private.issue_partner_coupon(uuid, uuid, text, timestamptz) to authenticated;

revoke all privileges on table public.rafiq_partner_coupons from authenticated;
revoke select (id, partner_id, referral_id, offer_id, token_hash, code_prefix, status, issued_by, issued_at, expires_at, redeemed_at)
  on table public.rafiq_partner_coupons from authenticated;
revoke update (id, partner_id, referral_id, offer_id, token_hash, code_prefix, status, issued_by, issued_at, expires_at, redeemed_at)
  on table public.rafiq_partner_coupons from authenticated;

grant select (id, partner_id, referral_id, offer_id, code_prefix, status, issued_at, expires_at, redeemed_at)
  on table public.rafiq_partner_coupons to authenticated;
grant update (status)
  on table public.rafiq_partner_coupons to authenticated;

commit;
