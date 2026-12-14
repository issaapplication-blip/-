begin;
drop policy if exists "Public can read published RAFIQ medication catalog" on public.rafiq_medication_catalog;
create policy "Public can read published marketed RAFIQ medication catalog"
on public.rafiq_medication_catalog
for select to anon, authenticated
using (publication_status = 'published' and market_status = 'marketed');

drop policy if exists "Public can read approved current RAFIQ availability reports" on public.rafiq_pharmacy_availability_reports;
create policy "Public can read approved current marketed RAFIQ availability reports"
on public.rafiq_pharmacy_availability_reports
for select to anon, authenticated
using (
  approval_status = 'approved'
  and valid_until > now()
  and exists (
    select 1 from public.rafiq_pharmacies p
    where p.id = rafiq_pharmacy_availability_reports.pharmacy_id
      and p.verification_status = 'verified'
      and p.publication_status = 'published'
  )
  and exists (
    select 1 from public.rafiq_medication_catalog m
    where m.id = rafiq_pharmacy_availability_reports.medication_id
      and m.publication_status = 'published'
      and m.market_status = 'marketed'
  )
);
create index if not exists rafiq_medication_catalog_public_market_search
  on public.rafiq_medication_catalog (name, moph_code)
  where publication_status='published' and market_status='marketed';
commit;
