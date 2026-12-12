-- Publish partner registration applications so the authenticated manager dashboard receives INSERT events.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'rafiq_partner_applications'
  ) then
    alter publication supabase_realtime add table public.rafiq_partner_applications;
  end if;
end
$$;
