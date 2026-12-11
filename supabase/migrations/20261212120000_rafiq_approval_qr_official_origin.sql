-- Keep member approval QR links on the sole supported RAFIQ production origin.
-- CREATE OR REPLACE preserves the existing function owner and EXECUTE grants.
CREATE OR REPLACE FUNCTION public.admin_review_application(
  p_application_id uuid,
  p_status text,
  p_notes text DEFAULT NULL::text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
declare
  v_app public.applications;
  v_profile public.profiles;
  v_code text;
  v_prefix text;
  v_type text;
  v_name text;
  v_phone text;
  v_qr text;
begin
  if not public.is_admin() then
    raise exception 'admin access required';
  end if;

  if p_status not in ('pending','under_review','approved','rejected') then
    raise exception 'invalid application status';
  end if;

  select * into v_app
  from public.applications
  where id = p_application_id
  for update;

  if v_app.id is null then
    raise exception 'application not found';
  end if;

  update public.applications
     set status = p_status,
         notes = coalesce(p_notes, notes),
         updated_at = now()
   where id = p_application_id;

  if p_status = 'approved' then
    v_type := v_app.application_type;
    v_prefix := case v_type
      when 'caregiver' then 'CARE'
      when 'nurse' then 'NURS'
      when 'physiotherapist' then 'PHYS'
      when 'family' then 'FAM'
      else upper(left(regexp_replace(coalesce(v_type,'OTHER'),'[^A-Za-z]','','g'),4))
    end;
    if v_prefix = '' then v_prefix := 'OTHR'; end if;

    v_code := 'RAFIQ-' || v_prefix || '-' ||
      upper(substr(md5(v_app.id::text || ':' || clock_timestamp()::text),1,8));

    -- Never generate QR payloads on the retired Render host.
    v_qr := 'https://rafiq-lebanon.pages.dev/barcode.html?code=' || v_code;

    select * into v_profile
    from public.profiles
    where id = v_app.user_id
    for update;

    if v_profile.id is not null then
      v_name := trim(coalesce(v_profile.first_name,'') || ' ' || coalesce(v_profile.last_name,''));
      v_phone := regexp_replace(coalesce(v_profile.phone,''),'[^0-9]','','g');

      update public.profiles
         set status = 'active', updated_at = now()
       where id = v_app.user_id;

      if v_type = 'caregiver' then
        update public.caregivers set verification_status='approved',updated_at=now() where user_id=v_app.user_id;
      elsif v_type = 'nurse' then
        update public.nurses set verification_status='approved',updated_at=now() where user_id=v_app.user_id;
      end if;

      insert into public.application_approvals(application_id,user_id,approval_code,qr_payload,updated_at)
      values(v_app.id,v_app.user_id,v_code,v_qr,now())
      on conflict(application_id) do update set
        user_id=excluded.user_id,
        approval_code=excluded.approval_code,
        qr_payload=excluded.qr_payload,
        updated_at=now();

      insert into public.member_barcodes(user_id,code,member_type,status,issued_at,issued_by,note,updated_at)
      values(v_app.user_id,v_code,v_type,'active',now(),auth.uid(),'أصدر تلقائيًا بعد موافقة المدير',now())
      on conflict(user_id) do update set
        code=excluded.code,
        member_type=excluded.member_type,
        status='active',
        issued_at=now(),
        issued_by=auth.uid(),
        note=excluded.note,
        updated_at=now();

      if v_phone <> '' then
        insert into public.whatsapp_outbox(user_id,application_id,recipient,message,qr_payload,status)
        values(
          v_app.user_id,
          v_app.id,
          v_phone,
          'مرحبًا ' || coalesce(nullif(v_name,''),'بك') || ' 🌿' || E'\\n' ||
          'نرحب بك في منصة RAFIQ | رفيق. تمت الموافقة على طلب انتسابك إلى المنصة.' || E'\\n' ||
          'الاختصاص: ' || case v_type
            when 'caregiver' then 'مقدم/ة رعاية'
            when 'nurse' then 'ممرض/ة'
            when 'physiotherapist' then 'معالج/ة فيزيائي/ة'
            when 'family' then 'عائلة'
            else v_type
          end || E'\\n' ||
          'رمز الباركود الخاص بك: ' || v_code || E'\\n' ||
          'افتح بطاقة الباركود واحفظها: ' || v_qr || E'\\n' ||
          'يرجى الاحتفاظ بهذا الرمز وعدم مشاركته إلا عند الحاجة.',
          v_qr,
          'pending'
        )
        on conflict(application_id) do update set
          recipient=excluded.recipient,
          message=excluded.message,
          qr_payload=excluded.qr_payload,
          status='pending',
          sent_at=null,
          provider_message_id=null,
          error_message=null;
      end if;
    end if;

  elsif p_status = 'rejected' then
    update public.profiles set status='rejected',updated_at=now() where id=v_app.user_id;

    if v_app.application_type='caregiver' then
      update public.caregivers set verification_status='rejected',updated_at=now() where user_id=v_app.user_id;
    elsif v_app.application_type='nurse' then
      update public.nurses set verification_status='rejected',updated_at=now() where user_id=v_app.user_id;
    end if;

    update public.member_barcodes set status='suspended',updated_at=now() where user_id=v_app.user_id;
  end if;

  insert into public.audit_logs(user_id,action,target_type,target_id,details)
  values(auth.uid(),'admin_review_application','application',v_app.id,jsonb_build_object('status',p_status,'notes',p_notes));
end;
$function$;
