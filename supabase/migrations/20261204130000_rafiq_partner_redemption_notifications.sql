begin;

create or replace function private.notify_admin_partner_redemption()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_partner_name text; v_reference text;
begin
  select p.name,r.customer_reference
    into v_partner_name,v_reference
  from public.rafiq_partners p
  join public.rafiq_referrals r on r.id=new.referral_id
  where p.id=new.partner_id;

  insert into public.notifications(user_id,title,message,type)
  select pr.id,
    'تم تنفيذ إحالة RAFIQ',
    'المؤسسة: '||coalesce(v_partner_name,'—')||
    ' | مرجع الحالة: '||coalesce(v_reference,'—')||
    ' | قيمة الخدمة: '||new.gross_amount||' '||new.currency||
    ' | خصم العميل: '||new.customer_discount_amount||' '||new.currency||
    ' | عمولة RAFIQ: '||new.platform_fee_amount||' '||new.currency,
    'partner_redemption'
  from public.profiles pr
  where pr.role='admin' and pr.status='active';

  return new;
end;
$$;
revoke all on function private.notify_admin_partner_redemption() from public,anon,authenticated;

drop trigger if exists rafiq_partner_redemption_admin_notification on public.rafiq_partner_redemptions;
create trigger rafiq_partner_redemption_admin_notification
after insert on public.rafiq_partner_redemptions
for each row execute function private.notify_admin_partner_redemption();

commit;
