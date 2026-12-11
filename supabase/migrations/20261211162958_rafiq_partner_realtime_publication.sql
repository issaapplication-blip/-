-- Enable Realtime delivery for RAFIQ partner and QR workflow monitoring.
begin;

do $$
declare
  v_table text;
  v_tables text[] := array[
    'public.rafiq_partners',
    'public.rafiq_partner_offers',
    'public.rafiq_referrals',
    'public.rafiq_partner_coupons',
    'public.rafiq_partner_redemptions',
    'public.rafiq_partner_devices',
    'public.rafiq_partner_audit',
    'public.rafiq_daily_settlements',
    'public.rafiq_weekly_settlements',
    'public.notifications'
  ];
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    raise exception 'supabase_realtime_publication_missing';
  end if;

  foreach v_table in array v_tables loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = split_part(v_table, '.', 1)
        and tablename = split_part(v_table, '.', 2)
    ) then
      execute format('alter publication supabase_realtime add table %s', v_table);
    end if;
  end loop;
end;
$$;

commit;
