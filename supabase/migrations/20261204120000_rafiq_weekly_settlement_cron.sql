begin;

create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

create or replace function private.create_weekly_partner_settlements(p_period_start date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare v_count integer;
begin
  if session_user <> 'postgres' and not coalesce(public.is_admin(),false) then
    raise exception 'admin_only';
  end if;
  if extract(dow from p_period_start)<>6 then raise exception 'period_start_must_be_saturday'; end if;
  insert into public.rafiq_weekly_settlements(partner_id,period_start,period_end,due_on,total_due,currency)
  select r.partner_id,p_period_start,p_period_start+6,p_period_start+7,0,r.currency
  from public.rafiq_partner_redemptions r
  where r.redeemed_at>=p_period_start::timestamptz
    and r.redeemed_at<(p_period_start+7)::timestamptz
  group by r.partner_id,r.currency
  on conflict(partner_id,period_start,currency) do nothing;
  insert into public.rafiq_settlement_items(settlement_id,redemption_id,amount)
  select s.id,r.id,r.platform_fee_amount
  from public.rafiq_weekly_settlements s
  join public.rafiq_partner_redemptions r on r.partner_id=s.partner_id
    and r.currency=s.currency
    and r.redeemed_at>=s.period_start::timestamptz
    and r.redeemed_at<(s.period_start+7)::timestamptz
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

select cron.schedule(
  'rafiq-weekly-partner-settlements',
  '5 0 * * 6',
  'select private.create_weekly_partner_settlements(current_date - 7);'
);

commit;
