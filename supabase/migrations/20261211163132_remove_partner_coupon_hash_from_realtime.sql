-- Keep coupon token-hash rows out of Realtime WAL payload delivery.
begin;
do $$
begin
  if exists (
    select 1 from pg_publication_tables
    where pubname='supabase_realtime'
      and schemaname='public'
      and tablename='rafiq_partner_coupons'
  ) then
    alter publication supabase_realtime drop table public.rafiq_partner_coupons;
  end if;
end;
$$;
commit;
