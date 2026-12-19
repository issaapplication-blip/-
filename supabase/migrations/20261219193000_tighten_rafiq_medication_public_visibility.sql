begin;

-- The public search UI already filters by verified registration evidence.
-- Enforce the same rule at the database boundary so anon/member API clients
-- cannot bypass the browser filter. Active Google-OAuth RAFIQ admins retain
-- a separate read path for review of published/marketed records awaiting evidence.

drop policy if exists "Public can read published marketed RAFIQ medication catalog"
  on public.rafiq_medication_catalog;

create policy "Public can read verified marketed RAFIQ medication catalog"
  on public.rafiq_medication_catalog
  for select
  to anon, authenticated
  using (
    publication_status = 'published'
    and market_status = 'marketed'
    and registration_verified_at is not null
    and nullif(btrim(registration_number), '') is not null
  );

drop policy if exists "Admins can review published marketed RAFIQ medication catalog"
  on public.rafiq_medication_catalog;

create policy "Admins can review published marketed RAFIQ medication catalog"
  on public.rafiq_medication_catalog
  for select
  to authenticated
  using (
    public.is_admin()
    and publication_status = 'published'
    and market_status = 'marketed'
  );

-- An availability report must not reveal a medicine whose registration
-- evidence is not publicly verified, even if the report itself is approved.
drop policy if exists "Public can read approved current marketed RAFIQ availability re"
  on public.rafiq_pharmacy_availability_reports;

create policy "Public can read approved current verified RAFIQ availability"
  on public.rafiq_pharmacy_availability_reports
  for select
  to anon, authenticated
  using (
    approval_status = 'approved'
    and valid_until > now()
    and exists (
      select 1
      from public.rafiq_pharmacies p
      where p.id = pharmacy_id
        and p.verification_status = 'verified'
        and p.publication_status = 'published'
    )
    and exists (
      select 1
      from public.rafiq_medication_catalog m
      where m.id = medication_id
        and m.publication_status = 'published'
        and m.market_status = 'marketed'
        and m.registration_verified_at is not null
        and nullif(btrim(m.registration_number), '') is not null
    )
  );

comment on policy "Public can read verified marketed RAFIQ medication catalog"
  on public.rafiq_medication_catalog is
  'Public API visibility requires published/marketed status plus a non-empty registration number and verified registration timestamp.';

comment on policy "Admins can review published marketed RAFIQ medication catalog"
  on public.rafiq_medication_catalog is
  'Restricted review path for active Google-OAuth RAFIQ admins; not available to anon or ordinary authenticated members.';

commit;
