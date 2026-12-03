-- Correct email-domain validation for public partner applications.
alter table public.rafiq_partner_applications
  drop constraint if exists rafiq_partner_applications_contact_email_check,
  drop constraint if exists rafiq_partner_applications_staff_email_check;
alter table public.rafiq_partner_applications
  add constraint rafiq_partner_applications_contact_email_check
    check (contact_email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$'),
  add constraint rafiq_partner_applications_staff_email_check
    check (staff_email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$');
drop policy if exists "Public can submit partner applications" on public.rafiq_partner_applications;
create policy "Public can submit partner applications" on public.rafiq_partner_applications
  for insert to anon with check (
    char_length(btrim(name)) between 2 and 160
    and char_length(btrim(region)) between 2 and 120
    and char_length(btrim(address)) between 4 and 300
    and char_length(btrim(contact_name)) between 2 and 120
    and contact_email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$'
    and staff_email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$'
  );
