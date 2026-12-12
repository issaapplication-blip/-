-- Persist a private notification for each active RAFIQ administrator whenever a center applies.
create or replace function private.notify_admin_partner_application()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, title, message, type)
  select p.id,
         'طلب انتساب جديد إلى RAFIQ',
         'وصل طلب انتساب جديد: ' || coalesce(new.name, 'مؤسسة صحية') ||
         ' — ' || case new.category
           when 'laboratory' then 'المختبرات الطبية'
           when 'radiology_center' then 'مراكز الأشعة والتصوير الطبي'
           when 'physiotherapy' then 'العلاج الفيزيائي'
           when 'medical_equipment_center' then 'المعدات الطبية'
           else 'اختصاص صحي'
         end || '. افتح صندوق طلبات الانتساب في لوحة المدير للمراجعة والموافقة أو الرفض.',
         'partner_application'
  from public.profiles p
  where p.role = 'admin' and p.status = 'active';
  return new;
end;
$$;

revoke all on function private.notify_admin_partner_application() from public, anon, authenticated;

drop trigger if exists trg_notify_admin_partner_application on public.rafiq_partner_applications;
create trigger trg_notify_admin_partner_application
after insert on public.rafiq_partner_applications
for each row execute function private.notify_admin_partner_application();

-- Each signed-in user can read/update their own notifications. Admins can still create
-- notifications for applicants through existing manager review workflows.
drop policy if exists "Users can read own notifications" on public.notifications;
create policy "Users can read own notifications"
on public.notifications for select to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "Users can update own notifications" on public.notifications;
create policy "Users can update own notifications"
on public.notifications for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists "Users and admins can create notifications" on public.notifications;
create policy "Users and admins can create notifications"
on public.notifications for insert to authenticated
with check (user_id = (select auth.uid()) or (select public.is_admin()));
