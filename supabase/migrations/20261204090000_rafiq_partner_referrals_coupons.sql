begin;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table if not exists public.rafiq_partners (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  category text not null check (category in ('physiotherapy','laboratory','radiology_center','medical_equipment_center')),
  name text not null,
  description text,
  region text,
  address text,
  public_phone text,
  public_whatsapp text,
  website text,
  services text[] not null default '{}',
  logo_url text,
  contract_status text not null default 'pending' check (contract_status in ('pending','negotiating','active','suspended','ended')),
  publication_status text not null default 'draft' check (publication_status in ('draft','published','hidden')),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rafiq_partner_users (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.rafiq_partners(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict,
  role text not null default 'staff' check (role in ('owner','staff')),
  is_active boolean not null default true,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique(partner_id,user_id)
);

create table if not exists public.rafiq_partner_offers (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.rafiq_partners(id) on delete restrict,
  title text not null,
  service_label text not null,
  terms text,
  agreed_discount_percent numeric(5,2) not null check (agreed_discount_percent > 0 and agreed_discount_percent <= 100),
  customer_discount_percent numeric(5,2) not null check (customer_discount_percent >= 0 and customer_discount_percent <= 100),
  platform_fee_percent numeric(5,2) not null check (platform_fee_percent >= 0 and platform_fee_percent <= 100),
  currency text not null default 'USD' check (currency in ('USD','LBP')),
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default false,
  approved_by uuid references auth.users(id),
  approved_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (customer_discount_percent + platform_fee_percent <= agreed_discount_percent)
);

create table if not exists public.rafiq_referrals (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.rafiq_partners(id) on delete restrict,
  offer_id uuid not null references public.rafiq_partner_offers(id) on delete restrict,
  customer_reference text not null,
  customer_contact text,
  service_label text not null,
  status text not null default 'issued' check (status in ('issued','redeemed','cancelled','expired')),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  redeemed_at timestamptz,
  unique(partner_id,customer_reference)
);

create table if not exists public.rafiq_partner_coupons (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.rafiq_partners(id) on delete restrict,
  referral_id uuid not null unique references public.rafiq_referrals(id) on delete restrict,
  offer_id uuid not null references public.rafiq_partner_offers(id) on delete restrict,
  token_hash text not null unique,
  code_prefix text not null,
  status text not null default 'issued' check (status in ('issued','redeemed','cancelled','expired')),
  issued_by uuid references auth.users(id),
  issued_at timestamptz not null default now(),
  expires_at timestamptz not null,
  redeemed_at timestamptz
);

create table if not exists public.rafiq_partner_redemptions (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null unique references public.rafiq_partner_coupons(id) on delete restrict,
  referral_id uuid not null unique references public.rafiq_referrals(id) on delete restrict,
  partner_id uuid not null references public.rafiq_partners(id) on delete restrict,
  offer_id uuid not null references public.rafiq_partner_offers(id) on delete restrict,
  gross_amount numeric(14,2) not null check (gross_amount > 0),
  customer_discount_percent numeric(5,2) not null,
  platform_fee_percent numeric(5,2) not null,
  customer_discount_amount numeric(14,2) not null,
  platform_fee_amount numeric(14,2) not null,
  customer_due_amount numeric(14,2) not null,
  partner_net_amount numeric(14,2) not null,
  currency text not null,
  redeemed_by uuid references auth.users(id),
  redeemed_at timestamptz not null default now()
);

create table if not exists public.rafiq_weekly_settlements (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.rafiq_partners(id) on delete restrict,
  period_start date not null,
  period_end date not null,
  due_on date not null,
  total_due numeric(14,2) not null default 0,
  currency text not null,
  status text not null default 'pending' check (status in ('pending','paid','disputed')),
  transfer_reference text,
  paid_at timestamptz,
  paid_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique(partner_id,period_start),
  check (period_end >= period_start)
);

create table if not exists public.rafiq_settlement_items (
  id uuid primary key default gen_random_uuid(),
  settlement_id uuid not null references public.rafiq_weekly_settlements(id) on delete restrict,
  redemption_id uuid not null unique references public.rafiq_partner_redemptions(id) on delete restrict,
  amount numeric(14,2) not null,
  created_at timestamptz not null default now()
);

create table if not exists public.rafiq_partner_audit (
  id bigint generated always as identity primary key,
  partner_id uuid references public.rafiq_partners(id) on delete restrict,
  actor_id uuid references auth.users(id),
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists rafiq_partners_public_idx on public.rafiq_partners(category,publication_status,contract_status);
create index if not exists rafiq_partner_offers_active_idx on public.rafiq_partner_offers(partner_id,is_active,starts_at,ends_at);
create index if not exists rafiq_referrals_partner_date_idx on public.rafiq_referrals(partner_id,created_at desc);
create index if not exists rafiq_coupons_partner_status_idx on public.rafiq_partner_coupons(partner_id,status,expires_at);
create index if not exists rafiq_redemptions_partner_date_idx on public.rafiq_partner_redemptions(partner_id,redeemed_at desc);
create index if not exists rafiq_settlements_due_idx on public.rafiq_weekly_settlements(status,due_on);

create or replace function private.is_partner_user(p_partner_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.rafiq_partner_users pu
    where pu.partner_id = p_partner_id
      and pu.user_id = (select auth.uid())
      and pu.is_active = true
  );
$$;
revoke all on function private.is_partner_user(uuid) from public, anon;
grant execute on function private.is_partner_user(uuid) to authenticated;

alter table public.rafiq_partners enable row level security;
alter table public.rafiq_partner_users enable row level security;
alter table public.rafiq_partner_offers enable row level security;
alter table public.rafiq_referrals enable row level security;
alter table public.rafiq_partner_coupons enable row level security;
alter table public.rafiq_partner_redemptions enable row level security;
alter table public.rafiq_weekly_settlements enable row level security;
alter table public.rafiq_settlement_items enable row level security;
alter table public.rafiq_partner_audit enable row level security;

drop policy if exists rafiq_partners_public_read on public.rafiq_partners;
create policy rafiq_partners_public_read on public.rafiq_partners for select to anon, authenticated
using (contract_status='active' and publication_status='published');
drop policy if exists rafiq_partners_admin_all on public.rafiq_partners;
create policy rafiq_partners_admin_all on public.rafiq_partners for all to authenticated
using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists rafiq_partners_staff_read on public.rafiq_partners;
create policy rafiq_partners_staff_read on public.rafiq_partners for select to authenticated
using (private.is_partner_user(id));

drop policy if exists rafiq_partner_users_admin_all on public.rafiq_partner_users;
create policy rafiq_partner_users_admin_all on public.rafiq_partner_users for all to authenticated
using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists rafiq_partner_users_self_read on public.rafiq_partner_users;
create policy rafiq_partner_users_self_read on public.rafiq_partner_users for select to authenticated
using (user_id=(select auth.uid()));

drop policy if exists rafiq_offers_public_read on public.rafiq_partner_offers;
create policy rafiq_offers_public_read on public.rafiq_partner_offers for select to anon, authenticated
using (is_active and (starts_at is null or starts_at<=now()) and (ends_at is null or ends_at>=now())
  and exists(select 1 from public.rafiq_partners p where p.id=partner_id and p.contract_status='active' and p.publication_status='published'));
drop policy if exists rafiq_offers_admin_all on public.rafiq_partner_offers;
create policy rafiq_offers_admin_all on public.rafiq_partner_offers for all to authenticated
using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists rafiq_offers_staff_read on public.rafiq_partner_offers;
create policy rafiq_offers_staff_read on public.rafiq_partner_offers for select to authenticated
using (private.is_partner_user(partner_id));

drop policy if exists rafiq_referrals_admin_all on public.rafiq_referrals;
create policy rafiq_referrals_admin_all on public.rafiq_referrals for all to authenticated
using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists rafiq_referrals_staff_read on public.rafiq_referrals;
create policy rafiq_referrals_staff_read on public.rafiq_referrals for select to authenticated
using (private.is_partner_user(partner_id));

drop policy if exists rafiq_coupons_admin_all on public.rafiq_partner_coupons;
create policy rafiq_coupons_admin_all on public.rafiq_partner_coupons for all to authenticated
using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists rafiq_coupons_staff_read on public.rafiq_partner_coupons;
create policy rafiq_coupons_staff_read on public.rafiq_partner_coupons for select to authenticated
using (private.is_partner_user(partner_id));

drop policy if exists rafiq_redemptions_admin_read on public.rafiq_partner_redemptions;
create policy rafiq_redemptions_admin_read on public.rafiq_partner_redemptions for select to authenticated
using ((select public.is_admin()));
drop policy if exists rafiq_redemptions_staff_read on public.rafiq_partner_redemptions;
create policy rafiq_redemptions_staff_read on public.rafiq_partner_redemptions for select to authenticated
using (private.is_partner_user(partner_id));

drop policy if exists rafiq_settlements_admin_all on public.rafiq_weekly_settlements;
create policy rafiq_settlements_admin_all on public.rafiq_weekly_settlements for all to authenticated
using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists rafiq_settlements_staff_read on public.rafiq_weekly_settlements;
create policy rafiq_settlements_staff_read on public.rafiq_weekly_settlements for select to authenticated
using (private.is_partner_user(partner_id));

drop policy if exists rafiq_settlement_items_admin_read on public.rafiq_settlement_items;
create policy rafiq_settlement_items_admin_read on public.rafiq_settlement_items for select to authenticated
using ((select public.is_admin()));
drop policy if exists rafiq_settlement_items_staff_read on public.rafiq_settlement_items;
create policy rafiq_settlement_items_staff_read on public.rafiq_settlement_items for select to authenticated
using (exists(select 1 from public.rafiq_weekly_settlements s where s.id=settlement_id and private.is_partner_user(s.partner_id)));

drop policy if exists rafiq_audit_admin_read on public.rafiq_partner_audit;
create policy rafiq_audit_admin_read on public.rafiq_partner_audit for select to authenticated
using ((select public.is_admin()));

grant select (id,slug,category,name,description,region,address,public_phone,public_whatsapp,website,services,logo_url)
  on public.rafiq_partners to anon;
grant select (id,partner_id,title,service_label,terms,customer_discount_percent,currency,starts_at,ends_at)
  on public.rafiq_partner_offers to anon;
grant select,insert,update on public.rafiq_partners,public.rafiq_partner_offers to authenticated;
grant select,insert,update on public.rafiq_partner_users to authenticated;
grant select on public.rafiq_referrals,public.rafiq_partner_coupons,public.rafiq_partner_redemptions,
  public.rafiq_weekly_settlements,public.rafiq_settlement_items,public.rafiq_partner_audit to authenticated;

create or replace function private.issue_partner_coupon(
  p_partner_id uuid, p_offer_id uuid, p_customer_reference text,
  p_customer_contact text default null, p_expires_at timestamptz default (now()+interval '7 days')
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_offer record; v_referral_id uuid; v_token text;
begin
  if not coalesce(public.is_admin(),false) then raise exception 'admin_only'; end if;
  if length(trim(coalesce(p_customer_reference,'')))<3 then raise exception 'customer_reference_required'; end if;
  if p_expires_at<=now() or p_expires_at>now()+interval '30 days' then raise exception 'invalid_expiry'; end if;
  select o.*,p.name as partner_name into v_offer
  from public.rafiq_partner_offers o
  join public.rafiq_partners p on p.id=o.partner_id
  where o.id=p_offer_id and o.partner_id=p_partner_id
    and o.is_active and p.contract_status='active'
    and (o.starts_at is null or o.starts_at<=now())
    and (o.ends_at is null or o.ends_at>=now())
  for update of o;
  if not found then raise exception 'partner_offer_not_active'; end if;
  v_token:=encode(extensions.gen_random_bytes(24),'hex');
  insert into public.rafiq_referrals(partner_id,offer_id,customer_reference,customer_contact,service_label,created_by)
  values(p_partner_id,p_offer_id,trim(p_customer_reference),nullif(trim(p_customer_contact),''),v_offer.service_label,auth.uid())
  returning id into v_referral_id;
  insert into public.rafiq_partner_coupons(partner_id,referral_id,offer_id,token_hash,code_prefix,issued_by,expires_at)
  values(p_partner_id,v_referral_id,p_offer_id,encode(extensions.digest(v_token,'sha256'),'hex'),upper(substr(v_token,1,8)),auth.uid(),p_expires_at);
  insert into public.rafiq_partner_audit(partner_id,actor_id,action,details)
  values(p_partner_id,auth.uid(),'coupon_issued',jsonb_build_object('referral_id',v_referral_id,'offer_id',p_offer_id));
  return jsonb_build_object('token',v_token,'referral_id',v_referral_id,'partner_name',v_offer.partner_name,'expires_at',p_expires_at);
end;
$$;
revoke all on function private.issue_partner_coupon(uuid,uuid,text,text,timestamptz) from public,anon;
grant execute on function private.issue_partner_coupon(uuid,uuid,text,text,timestamptz) to authenticated;

create or replace function public.rafiq_issue_partner_coupon(
  p_partner_id uuid, p_offer_id uuid, p_customer_reference text,
  p_customer_contact text default null, p_expires_at timestamptz default (now()+interval '7 days')
) returns jsonb
language sql
security invoker
set search_path = ''
as $$ select private.issue_partner_coupon(p_partner_id,p_offer_id,p_customer_reference,p_customer_contact,p_expires_at); $$;
revoke all on function public.rafiq_issue_partner_coupon(uuid,uuid,text,text,timestamptz) from public,anon;
grant execute on function public.rafiq_issue_partner_coupon(uuid,uuid,text,text,timestamptz) to authenticated;

create or replace function private.redeem_partner_coupon(p_token text,p_gross_amount numeric)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v record; v_discount numeric; v_fee numeric; v_customer_due numeric; v_partner_net numeric; v_redemption uuid;
begin
  if auth.uid() is null then raise exception 'authentication_required'; end if;
  if p_gross_amount is null or p_gross_amount<=0 then raise exception 'invalid_gross_amount'; end if;
  if length(coalesce(p_token,''))<32 then raise exception 'invalid_or_used_code'; end if;
  select c.id,c.partner_id,c.referral_id,c.offer_id,o.customer_discount_percent,o.platform_fee_percent,o.agreed_discount_percent,o.currency,
         p.name as partner_name,o.service_label
  into v
  from public.rafiq_partner_coupons c
  join public.rafiq_partner_offers o on o.id=c.offer_id
  join public.rafiq_partners p on p.id=c.partner_id
  where c.token_hash=encode(extensions.digest(p_token,'sha256'),'hex')
    and c.status='issued' and c.expires_at>now()
    and o.is_active and p.contract_status='active'
    and private.is_partner_user(c.partner_id)
  for update of c;
  if not found then raise exception 'invalid_or_used_code'; end if;
  v_discount:=round(p_gross_amount*v.customer_discount_percent/100,2);
  v_fee:=round(p_gross_amount*v.platform_fee_percent/100,2);
  v_customer_due:=round(p_gross_amount-v_discount,2);
  v_partner_net:=round(p_gross_amount-v_discount-v_fee,2);
  update public.rafiq_partner_coupons set status='redeemed',redeemed_at=now() where id=v.id and status='issued';
  if not found then raise exception 'invalid_or_used_code'; end if;
  insert into public.rafiq_partner_redemptions(coupon_id,referral_id,partner_id,offer_id,gross_amount,
    customer_discount_percent,platform_fee_percent,customer_discount_amount,platform_fee_amount,
    customer_due_amount,partner_net_amount,currency,redeemed_by)
  values(v.id,v.referral_id,v.partner_id,v.offer_id,p_gross_amount,v.customer_discount_percent,v.platform_fee_percent,
    v_discount,v_fee,v_customer_due,v_partner_net,v.currency,auth.uid())
  returning id into v_redemption;
  update public.rafiq_referrals set status='redeemed',redeemed_at=now() where id=v.referral_id;
  insert into public.rafiq_partner_audit(partner_id,actor_id,action,details)
  values(v.partner_id,auth.uid(),'coupon_redeemed',jsonb_build_object('redemption_id',v_redemption,'gross_amount',p_gross_amount,'platform_fee',v_fee));
  return jsonb_build_object('redemption_id',v_redemption,'partner_name',v.partner_name,'service_label',v.service_label,
    'gross_amount',p_gross_amount,'customer_discount_percent',v.customer_discount_percent,
    'customer_discount_amount',v_discount,'customer_due_amount',v_customer_due,
    'platform_fee_percent',v.platform_fee_percent,'platform_fee_amount',v_fee,
    'partner_net_amount',v_partner_net,'currency',v.currency,'redeemed_at',now());
end;
$$;
revoke all on function private.redeem_partner_coupon(text,numeric) from public,anon;
grant execute on function private.redeem_partner_coupon(text,numeric) to authenticated;

create or replace function public.rafiq_redeem_partner_coupon(p_token text,p_gross_amount numeric)
returns jsonb
language sql
security invoker
set search_path = ''
as $$ select private.redeem_partner_coupon(p_token,p_gross_amount); $$;
revoke all on function public.rafiq_redeem_partner_coupon(text,numeric) from public,anon;
grant execute on function public.rafiq_redeem_partner_coupon(text,numeric) to authenticated;

create or replace function private.create_weekly_partner_settlements(p_period_start date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare v_count integer;
begin
  if not coalesce(public.is_admin(),false) then raise exception 'admin_only'; end if;
  if extract(dow from p_period_start)<>6 then raise exception 'period_start_must_be_saturday'; end if;
  insert into public.rafiq_weekly_settlements(partner_id,period_start,period_end,due_on,total_due,currency)
  select r.partner_id,p_period_start,p_period_start+6,p_period_start+7,0,r.currency
  from public.rafiq_partner_redemptions r
  where r.redeemed_at>=p_period_start::timestamptz
    and r.redeemed_at<(p_period_start+7)::timestamptz
  group by r.partner_id,r.currency
  on conflict(partner_id,period_start) do nothing;
  insert into public.rafiq_settlement_items(settlement_id,redemption_id,amount)
  select s.id,r.id,r.platform_fee_amount
  from public.rafiq_weekly_settlements s
  join public.rafiq_partner_redemptions r on r.partner_id=s.partner_id
    and r.redeemed_at>=s.period_start::timestamptz and r.redeemed_at<(s.period_start+7)::timestamptz
  where s.period_start=p_period_start
  on conflict(redemption_id) do nothing;
  update public.rafiq_weekly_settlements s
  set total_due=coalesce((select sum(i.amount) from public.rafiq_settlement_items i where i.settlement_id=s.id),0)
  where s.period_start=p_period_start and s.status<>'paid';
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke all on function private.create_weekly_partner_settlements(date) from public,anon;
grant execute on function private.create_weekly_partner_settlements(date) to authenticated;

create or replace function public.rafiq_create_weekly_partner_settlements(p_period_start date)
returns integer
language sql
security invoker
set search_path = ''
as $$ select private.create_weekly_partner_settlements(p_period_start); $$;
revoke all on function public.rafiq_create_weekly_partner_settlements(date) from public,anon;
grant execute on function public.rafiq_create_weekly_partner_settlements(date) to authenticated;

create or replace function private.mark_partner_settlement_paid(p_settlement_id uuid,p_transfer_reference text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not coalesce(public.is_admin(),false) then raise exception 'admin_only'; end if;
  if length(trim(coalesce(p_transfer_reference,'')))<4 then raise exception 'transfer_reference_required'; end if;
  update public.rafiq_weekly_settlements
  set status='paid',transfer_reference=trim(p_transfer_reference),paid_at=now(),paid_by=auth.uid()
  where id=p_settlement_id and status in ('pending','disputed');
  return found;
end;
$$;
revoke all on function private.mark_partner_settlement_paid(uuid,text) from public,anon;
grant execute on function private.mark_partner_settlement_paid(uuid,text) to authenticated;

create or replace function public.rafiq_mark_partner_settlement_paid(p_settlement_id uuid,p_transfer_reference text)
returns boolean
language sql
security invoker
set search_path = ''
as $$ select private.mark_partner_settlement_paid(p_settlement_id,p_transfer_reference); $$;
revoke all on function public.rafiq_mark_partner_settlement_paid(uuid,text) from public,anon;
grant execute on function public.rafiq_mark_partner_settlement_paid(uuid,text) to authenticated;

commit;
