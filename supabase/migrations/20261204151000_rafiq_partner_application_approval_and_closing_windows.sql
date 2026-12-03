-- Approve partner applications through an admin-only, idempotent RPC.
create or replace function private.approve_partner_application(p_application_id uuid)
returns uuid language plpgsql security definer set search_path=''
as $function$
declare a public.rafiq_partner_applications%rowtype; v_partner_id uuid;
begin
  if not coalesce(public.is_admin(),false) then raise exception 'admin_only'; end if;
  select * into a from public.rafiq_partner_applications where id=p_application_id for update;
  if not found then raise exception 'application_not_found'; end if;
  if a.created_partner_id is not null then return a.created_partner_id; end if;
  if a.status not in ('pending','review') then raise exception 'application_not_reviewable'; end if;
  insert into public.rafiq_partners(
    slug,category,name,description,region,address,public_phone,public_whatsapp,website,services,logo_url,
    contract_status,publication_status,created_by,billing_contact_name,billing_email,billing_whatsapp,
    settlement_frequency,settlement_close_time,settlement_timezone
  ) values (
    'partner-'||substr(replace(gen_random_uuid()::text,'-',''),1,12),
    a.category,a.name,a.description,a.region,a.address,a.public_phone,a.public_whatsapp,a.website,a.services,a.logo_url,
    'pending','draft',auth.uid(),coalesce(a.billing_contact_name,a.contact_name),coalesce(a.billing_email,a.contact_email),
    coalesce(a.billing_whatsapp,a.contact_phone),'weekly',time '16:00','Asia/Beirut'
  ) returning id into v_partner_id;
  update public.rafiq_partner_applications
  set status='approved',reviewed_by=auth.uid(),reviewed_at=now(),created_partner_id=v_partner_id
  where id=a.id;
  insert into public.rafiq_partner_audit(partner_id,actor_id,action,details)
  values(v_partner_id,auth.uid(),'partner_application_approved',jsonb_build_object('application_id',a.id,'staff_email',a.staff_email));
  return v_partner_id;
end;$function$;

create or replace function public.rafiq_approve_partner_application(p_application_id uuid)
returns uuid language sql set search_path=''
as $function$ select private.approve_partner_application(p_application_id); $function$;

revoke all on function private.approve_partner_application(uuid) from public,anon;
grant execute on function private.approve_partner_application(uuid) to authenticated;
revoke all on function public.rafiq_approve_partner_application(uuid) from public,anon;
grant execute on function public.rafiq_approve_partner_application(uuid) to authenticated;

do $$
declare v_job_id bigint;
begin
  for v_job_id in select jobid from cron.job where jobname='rafiq-partner-closing-16-beirut'
  loop perform cron.unschedule(v_job_id); end loop;
  perform cron.schedule('rafiq-partner-closing-16-beirut','*/5 * * * *','select private.run_partner_closings_if_due();');
end;
$$;
