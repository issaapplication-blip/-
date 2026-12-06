-- Every redemption request must explicitly name the partner center; token ownership is checked in SQL.
-- This branch is used to run the same CI suite against the complete admin/QR implementation.
begin;

create or replace function private.redeem_partner_coupon_at_center(
  p_token text,
  p_gross_amount numeric,
  p_partner_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v record;
  v_discount numeric;
  v_fee numeric;
  v_customer_due numeric;
  v_partner_net numeric;
  v_redemption uuid;
begin
  if auth.uid() is null then raise exception 'authentication_required'; end if;
  if p_partner_id is null then raise exception 'center_required'; end if;
  if p_gross_amount is null or p_gross_amount<=0 then raise exception 'invalid_gross_amount'; end if;
  if length(coalesce(p_token,''))<32 then raise exception 'invalid_or_used_code'; end if;

  select c.id,c.partner_id,c.referral_id,c.offer_id,
         o.customer_discount_percent,o.platform_fee_percent,o.agreed_discount_percent,o.currency,
         p.name as partner_name,o.service_label
  into v
  from public.rafiq_partner_coupons c
  join public.rafiq_partner_offers o on o.id=c.offer_id and o.partner_id=c.partner_id
  join public.rafiq_partners p on p.id=c.partner_id
  where c.token_hash=encode(extensions.digest(p_token,'sha256'),'hex')
    and c.partner_id=p_partner_id
    and c.status='issued'
    and c.expires_at>now()
    and o.is_active
    and (o.starts_at is null or o.starts_at<=now())
    and (o.ends_at is null or o.ends_at>=now())
    and p.contract_status='active'
    and private.is_partner_user(p_partner_id)
  for update of c;

  if not found then raise exception 'invalid_or_used_code_or_wrong_center'; end if;

  v_discount:=round(p_gross_amount*v.customer_discount_percent/100,2);
  v_fee:=round(p_gross_amount*v.platform_fee_percent/100,2);
  v_customer_due:=round(p_gross_amount-v_discount,2);
  v_partner_net:=round(p_gross_amount-v_discount-v_fee,2);

  update public.rafiq_partner_coupons
  set status='redeemed',redeemed_at=now()
  where id=v.id and partner_id=p_partner_id and status='issued';
  if not found then raise exception 'invalid_or_used_code'; end if;

  insert into public.rafiq_partner_redemptions(
    coupon_id,referral_id,partner_id,offer_id,gross_amount,
    customer_discount_percent,platform_fee_percent,customer_discount_amount,
    platform_fee_amount,customer_due_amount,partner_net_amount,currency,redeemed_by
  ) values (
    v.id,v.referral_id,v.partner_id,v.offer_id,p_gross_amount,
    v.customer_discount_percent,v.platform_fee_percent,v_discount,
    v_fee,v_customer_due,v_partner_net,v.currency,auth.uid()
  ) returning id into v_redemption;

  update public.rafiq_referrals
  set status='redeemed',redeemed_at=now()
  where id=v.referral_id and partner_id=p_partner_id;

  insert into public.rafiq_partner_audit(partner_id,actor_id,action,details)
  values(v.partner_id,auth.uid(),'coupon_redeemed',jsonb_build_object(
    'redemption_id',v_redemption,'gross_amount',p_gross_amount,'platform_fee',v_fee,
    'center_bound',true
  ));

  return jsonb_build_object(
    'redemption_id',v_redemption,'partner_id',v.partner_id,
    'partner_name',v.partner_name,'service_label',v.service_label,
    'gross_amount',p_gross_amount,'customer_discount_percent',v.customer_discount_percent,
    'customer_discount_amount',v_discount,'customer_due_amount',v_customer_due,
    'platform_fee_percent',v.platform_fee_percent,'platform_fee_amount',v_fee,
    'partner_net_amount',v_partner_net,'currency',v.currency,'redeemed_at',now()
  );
end;
$$;

revoke all on function private.redeem_partner_coupon_at_center(text,numeric,uuid) from public,anon;
grant execute on function private.redeem_partner_coupon_at_center(text,numeric,uuid) to authenticated;

create or replace function public.rafiq_redeem_partner_coupon_at_center(
  p_token text,p_gross_amount numeric,p_partner_id uuid
) returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.redeem_partner_coupon_at_center(p_token,p_gross_amount,p_partner_id);
$$;

revoke all on function public.rafiq_redeem_partner_coupon_at_center(text,numeric,uuid) from public,anon;
grant execute on function public.rafiq_redeem_partner_coupon_at_center(text,numeric,uuid) to authenticated;

-- Disable the older center-agnostic redemption endpoint so every redemption supplies a center id.
revoke all on function public.rafiq_redeem_partner_coupon(text,numeric) from public,anon,authenticated;
revoke all on function private.redeem_partner_coupon(text,numeric) from public,anon,authenticated;

-- Allow manager-only cancellation through the existing admin_all RLS policies.
grant update on public.rafiq_partner_coupons,public.rafiq_referrals to authenticated;

commit;
