create policy "Active RAFIQ admins can delete undecided partner applications"
on public.rafiq_partner_applications
for delete
to authenticated
using (
  (select public.is_admin())
  and status in ('pending','review','rejected')
);
