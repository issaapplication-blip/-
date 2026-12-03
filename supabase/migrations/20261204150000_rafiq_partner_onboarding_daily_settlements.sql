-- RAFIQ partner onboarding and settlement settings.
alter table public.rafiq_partners
  add column if not exists settlement_frequency text not null default 'weekly',
  add column if not exists settlement_close_time time without time zone not null default time '16:00',
  add column if not exists settlement_timezone text not null default 'Asia/Beirut';
alter table public.rafiq_partners drop constraint if exists rafiq_partners_settlement_frequency_check;
alter table public.rafiq_partners add constraint rafiq_partners_settlement_frequency_check
  check (settlement_frequency in ('daily','weekly'));
alter table public.rafiq_weekly_settlements add column if not exists notification_sent_at timestamptz;

create table if not exists public.rafiq_partner_applications (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('laboratory','radiology_center','medical_equipment_center','physiotherapy')),
  name text not null check (char_length(btrim(name)) between 2 and 160),
  description text,
  region text not null check (char_length(btrim(region)) between 2 and 120),
  address text not null check (char_length(btrim(address)) between 4 and 300),
  public_phone text not null check (char_length(btrim(public_phone)) between 6 and 40),
  public_whatsapp text, website text, services text[] not null default '{}', logo_url text,
  contact_name text not null check (char_length(btrim(contact_name)) between 2 and 120),
  contact_email text not null check (contact_email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$'),
  contact_phone text not null check (char_length(btrim(contact_phone)) between 6 and 40),
  staff_email text not null check (staff_email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$'),
  billing_contact_name text, billing_email text, billing_whatsapp text, notes text,
  status text not null default 'pending' check (status in ('pending','review','approved','rejected')),
  reviewed_by uuid references auth.users(id), reviewed_at timestamptz,
  created_partner_id uuid references public.rafiq_partners(id) on delete set null,
  submitted_at timestamptz not null default now()
);
create index if not exists rafiq_partner_applications_status_submitted_idx
  on public.rafiq_partner_applications(status,submitted_at desc);
alter table public.rafiq_partner_applications enable row level security;
revoke all on public.rafiq_partner_applications from public,anon,authenticated;
grant insert on public.rafiq_partner_applications to anon;
grant select,update on public.rafiq_partner_applications to authenticated;
create policy "Public can submit partner applications" on public.rafiq_partner_applications
  for insert to anon with check (
    char_length(btrim(name)) between 2 and 160
    and char_length(btrim(region)) between 2 and 120
    and char_length(btrim(address)) between 4 and 300
    and char_length(btrim(contact_name)) between 2 and 120
    and contact_email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$'
    and staff_email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$'
  );
create policy "Active RAFIQ admins can read partner applications" on public.rafiq_partner_applications
  for select to authenticated using ((select public.is_admin()));
create policy "Active RAFIQ admins can update partner applications" on public.rafiq_partner_applications
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create table if not exists public.rafiq_daily_settlements (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.rafiq_partners(id) on delete restrict,
  statement_date date not null, currency text not null check (currency in ('USD','LBP')),
  redemption_count integer not null default 0 check (redemption_count >= 0),
  total_due numeric not null default 0 check (total_due >= 0),
  status text not null default 'pending' check (status in ('pending','paid','disputed')),
  notification_sent_at timestamptz, transfer_reference text, paid_at timestamptz,
  paid_by uuid references auth.users(id), created_at timestamptz not null default now(),
  unique(partner_id,statement_date,currency)
);
create index if not exists rafiq_daily_settlements_partner_date_idx
  on public.rafiq_daily_settlements(partner_id,statement_date desc);
alter table public.rafiq_daily_settlements enable row level security;
revoke all on public.rafiq_daily_settlements from public,anon,authenticated;
grant select on public.rafiq_daily_settlements to authenticated;
create policy "Admins can read daily partner statements" on public.rafiq_daily_settlements
  for select to authenticated using ((select public.is_admin()));
create policy "Partner staff can read their daily statements" on public.rafiq_daily_settlements
  for select to authenticated using (exists (
    select 1 from public.rafiq_partner_users pu
    where pu.partner_id=rafiq_daily_settlements.partner_id
      and pu.user_id=(select auth.uid()) and pu.is_active=true
  ));

create or replace function private.create_weekly_partner_settlements(p_period_start date)
returns integer language plpgsql security definer set search_path=''
as $function$
declare v_count integer;
begin
  if session_user<>'postgres' and not coalesce(public.is_admin(),false) then raise exception 'admin_only'; end if;
  if extract(dow from p_period_start)<>6 then raise exception 'period_start_must_be_saturday'; end if;
  insert into public.rafiq_weekly_settlements(partner_id,period_start,period_end,due_on,total_due,currency)
  select r.partner_id,p_period_start,p_period_start+6,p_period_start+7,0,r.currency
  from public.rafiq_partner_redemptions r join public.rafiq_partners p on p.id=r.partner_id
  where coalesce(p.settlement_frequency,'weekly')='weekly'
    and r.redeemed_at >= (p_period_start::timestamp at time zone coalesce(p.settlement_timezone,'Asia/Beirut'))
    and r.redeemed_at < ((p_period_start+7)::timestamp at time zone coalesce(p.settlement_timezone,'Asia/Beirut'))
  group by r.partner_id,r.currency on conflict(partner_id,period_start,currency) do nothing;
  insert into public.rafiq_settlement_items(settlement_id,redemption_id,amount)
  select s.id,r.id,r.platform_fee_amount from public.rafiq_weekly_settlements s
  join public.rafiq_partners p on p.id=s.partner_id
  join public.rafiq_partner_redemptions r on r.partner_id=s.partner_id and r.currency=s.currency
    and r.redeemed_at >= (s.period_start::timestamp at time zone coalesce(p.settlement_timezone,'Asia/Beirut'))
    and r.redeemed_at < ((s.period_start+7)::timestamp at time zone coalesce(p.settlement_timezone,'Asia/Beirut'))
  where s.period_start=p_period_start and coalesce(p.settlement_frequency,'weekly')='weekly'
  on conflict(redemption_id) do nothing;
  update public.rafiq_weekly_settlements s set total_due=coalesce((select sum(i.amount) from public.rafiq_settlement_items i where i.settlement_id=s.id),0)
  where s.period_start=p_period_start and s.status<>'paid'
    and exists(select 1 from public.rafiq_partners p where p.id=s.partner_id and coalesce(p.settlement_frequency,'weekly')='weekly');
  with pending as (
    update public.rafiq_weekly_settlements s set notification_sent_at=now()
    where s.period_start=p_period_start and s.notification_sent_at is null
    returning s.partner_id,s.period_start,s.period_end,s.total_due,s.currency
  ), recipients as (
    select p.partner_id,pr.id user_id,p.period_start,p.period_end,p.total_due,p.currency
    from pending p cross join public.profiles pr where pr.role='admin' and pr.status='active'
    union
    select p.partner_id,pr.id user_id,p.period_start,p.period_end,p.total_due,p.currency
    from pending p join public.rafiq_partner_users pu on pu.partner_id=p.partner_id and pu.is_active=true
    join public.profiles pr on pr.id=pu.user_id
  )
  insert into public.notifications(user_id,title,message,type)
  select user_id,'كشف تسوية RAFIQ الأسبوعي',
    'كشف المؤسسة عن الفترة '||period_start::text||' إلى '||period_end::text||': عمولة RAFIQ المستحقة '||
    to_char(total_due,'FM999999990.00')||' '||currency||'.','partner_weekly_statement'
  from recipients;
  get diagnostics v_count=row_count; return v_count;
end;$function$;

create or replace function private.create_daily_partner_settlements(p_statement_date date)
returns integer language plpgsql security definer set search_path=''
as $function$
declare v_count integer;
begin
  if session_user<>'postgres' and not coalesce(public.is_admin(),false) then raise exception 'admin_only'; end if;
  with currencies as (
    select p.id partner_id,o.currency from public.rafiq_partners p
    join public.rafiq_partner_offers o on o.partner_id=p.id and o.is_active=true
    where p.contract_status='active' and p.settlement_frequency='daily'
    union
    select p.id,r.currency from public.rafiq_partners p
    join public.rafiq_partner_redemptions r on r.partner_id=p.id
    where p.contract_status='active' and p.settlement_frequency='daily'
      and r.redeemed_at >= (((p_statement_date-1)::date+p.settlement_close_time) at time zone coalesce(p.settlement_timezone,'Asia/Beirut'))
      and r.redeemed_at < ((p_statement_date::date+p.settlement_close_time) at time zone coalesce(p.settlement_timezone,'Asia/Beirut'))
  )
  insert into public.rafiq_daily_settlements(partner_id,statement_date,currency,redemption_count,total_due)
  select c.partner_id,p_statement_date,c.currency,count(r.id)::integer,coalesce(sum(r.platform_fee_amount),0)
  from currencies c join public.rafiq_partners p on p.id=c.partner_id
  left join public.rafiq_partner_redemptions r on r.partner_id=c.partner_id and r.currency=c.currency
    and r.redeemed_at >= (((p_statement_date-1)::date+p.settlement_close_time) at time zone coalesce(p.settlement_timezone,'Asia/Beirut'))
    and r.redeemed_at < ((p_statement_date::date+p.settlement_close_time) at time zone coalesce(p.settlement_timezone,'Asia/Beirut'))
  group by c.partner_id,c.currency
  on conflict(partner_id,statement_date,currency) do update
    set redemption_count=excluded.redemption_count,total_due=excluded.total_due
    where public.rafiq_daily_settlements.status<>'paid';
  with pending as (
    update public.rafiq_daily_settlements s set notification_sent_at=now()
    where s.statement_date=p_statement_date and s.notification_sent_at is null
    returning s.partner_id,s.statement_date,s.redemption_count,s.total_due,s.currency
  ), recipients as (
    select p.partner_id,pr.id user_id,p.statement_date,p.redemption_count,p.total_due,p.currency
    from pending p cross join public.profiles pr where pr.role='admin' and pr.status='active'
    union
    select p.partner_id,pr.id user_id,p.statement_date,p.redemption_count,p.total_due,p.currency
    from pending p join public.rafiq_partner_users pu on pu.partner_id=p.partner_id and pu.is_active=true
    join public.profiles pr on pr.id=pu.user_id
  )
  insert into public.notifications(user_id,title,message,type)
  select user_id,'كشف RAFIQ اليومي','كشف الفترة المنتهية في '||statement_date::text||
    ' الساعة 16:00 بتوقيت لبنان — عدد العمليات: '||redemption_count||
    ' — عمولة RAFIQ المستحقة: '||to_char(total_due,'FM999999990.00')||' '||currency||'.',
    'partner_daily_statement' from recipients;
  get diagnostics v_count=row_count; return v_count;
end;$function$;

create or replace function private.run_partner_closings_if_due()
returns void language plpgsql security definer set search_path=''
as $function$
declare v_local timestamp without time zone;
begin
  v_local:=now() at time zone 'Asia/Beirut';
  if extract(hour from v_local)=16 then
    perform private.create_daily_partner_settlements(v_local::date);
    if extract(dow from v_local)=6 then perform private.create_weekly_partner_settlements(v_local::date-7); end if;
  end if;
end;$function$;

create or replace function private.mark_daily_partner_settlement_paid(p_statement_id uuid,p_transfer_reference text)
returns boolean language plpgsql security definer set search_path=''
as $function$
begin
  if not coalesce(public.is_admin(),false) then raise exception 'admin_only'; end if;
  if nullif(btrim(p_transfer_reference),'') is null then raise exception 'transfer_reference_required'; end if;
  update public.rafiq_daily_settlements set status='paid',transfer_reference=btrim(p_transfer_reference),paid_at=now(),paid_by=auth.uid()
  where id=p_statement_id and status<>'paid';
  return found;
end;$function$;
create or replace function public.rafiq_mark_daily_partner_settlement_paid(p_statement_id uuid,p_transfer_reference text)
returns boolean language sql set search_path=''
as $function$ select private.mark_daily_partner_settlement_paid(p_statement_id,p_transfer_reference); $function$;

revoke all on function private.create_weekly_partner_settlements(date) from public,anon;
revoke all on function private.create_daily_partner_settlements(date) from public,anon,authenticated;
revoke all on function private.run_partner_closings_if_due() from public,anon,authenticated;
revoke all on function private.mark_daily_partner_settlement_paid(uuid,text) from public,anon,authenticated;
revoke all on function public.rafiq_mark_daily_partner_settlement_paid(uuid,text) from public,anon;
grant execute on function private.create_weekly_partner_settlements(date) to authenticated;
grant execute on function public.rafiq_mark_daily_partner_settlement_paid(uuid,text) to authenticated;
