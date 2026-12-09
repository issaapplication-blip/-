begin;

create table if not exists public.rafiq_partner_verification_reviews (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.rafiq_partners(id) on delete cascade,
  review_status text not null check (review_status in ('pending', 'in_review', 'verified', 'rejected')),
  source_name text,
  source_reference text,
  valid_until date,
  evidence_checklist jsonb not null default '{}'::jsonb
    check (jsonb_typeof(evidence_checklist) = 'object'),
  evidence_reviewed boolean not null default false,
  review_basis text,
  private_notes text,
  reviewed_by uuid not null references auth.users(id),
  reviewed_at timestamptz not null default now()
);

create index if not exists rafiq_partner_verification_reviews_partner_recent_idx
  on public.rafiq_partner_verification_reviews (partner_id, reviewed_at desc);

comment on table public.rafiq_partner_verification_reviews is
  'Private, append-only administrative verification history for contracted RAFIQ partner centres. Not a medical accreditation or government licence register.';

alter table public.rafiq_partner_verification_reviews enable row level security;
revoke all on public.rafiq_partner_verification_reviews from anon, authenticated;
grant select on public.rafiq_partner_verification_reviews to authenticated;

drop policy if exists rafiq_partner_verification_admin_read
  on public.rafiq_partner_verification_reviews;
create policy rafiq_partner_verification_admin_read
  on public.rafiq_partner_verification_reviews
  for select
  to authenticated
  using ((select public.is_admin()));

create or replace function private.rafiq_record_partner_verification(
  p_partner_id uuid,
  p_review_status text,
  p_source_name text default null,
  p_source_reference text default null,
  p_valid_until date default null,
  p_evidence_checklist jsonb default '{}'::jsonb,
  p_evidence_reviewed boolean default false,
  p_review_basis text default null,
  p_private_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid;
  v_review_id uuid;
  v_checklist jsonb := coalesce(p_evidence_checklist, '{}'::jsonb);
begin
  v_actor := (select auth.uid());

  if v_actor is null or not (select public.is_admin()) then
    raise exception 'غير مصرّح بتسجيل مراجعة التحقق'
      using errcode = '42501';
  end if;

  if p_partner_id is null or not exists (
    select 1 from public.rafiq_partners p where p.id = p_partner_id
  ) then
    raise exception 'المركز المحدد غير موجود'
      using errcode = '22023';
  end if;

  if coalesce(p_review_status, '') not in ('pending', 'in_review', 'verified', 'rejected') then
    raise exception 'حالة التحقق غير صالحة'
      using errcode = '22023';
  end if;

  if jsonb_typeof(v_checklist) is distinct from 'object' then
    raise exception 'قائمة المستندات غير صالحة'
      using errcode = '22023';
  end if;
  if (select count(*) from jsonb_object_keys(v_checklist)) > 20 then
    raise exception 'قائمة المستندات تتجاوز الحد المسموح'
      using errcode = '22023';
  end if;

  if p_source_name is not null and char_length(btrim(p_source_name)) > 180 then
    raise exception 'اسم المصدر أطول من الحد المسموح'
      using errcode = '22023';
  end if;
  if p_source_reference is not null and char_length(btrim(p_source_reference)) > 180 then
    raise exception 'مرجع المستند أطول من الحد المسموح'
      using errcode = '22023';
  end if;
  if p_review_basis is not null and char_length(btrim(p_review_basis)) > 1500 then
    raise exception 'أساس التحقق أطول من الحد المسموح'
      using errcode = '22023';
  end if;
  if p_private_notes is not null and char_length(btrim(p_private_notes)) > 2000 then
    raise exception 'الملاحظات الداخلية أطول من الحد المسموح'
      using errcode = '22023';
  end if;

  if p_review_status = 'verified' then
    if coalesce(p_evidence_reviewed, false) is not true
       or nullif(btrim(coalesce(p_review_basis, '')), '') is null then
      raise exception 'يتطلب اعتماد التحقق تأكيد مراجعة الأدلة وكتابة أساس التحقق'
        using errcode = '22023';
    end if;
    if p_valid_until is not null and p_valid_until < current_date then
      raise exception 'لا يمكن اعتماد تحقق انتهت صلاحيته'
        using errcode = '22023';
    end if;
  end if;

  insert into public.rafiq_partner_verification_reviews (
    partner_id,
    review_status,
    source_name,
    source_reference,
    valid_until,
    evidence_checklist,
    evidence_reviewed,
    review_basis,
    private_notes,
    reviewed_by
  )
  values (
    p_partner_id,
    p_review_status,
    nullif(btrim(coalesce(p_source_name, '')), ''),
    nullif(btrim(coalesce(p_source_reference, '')), ''),
    p_valid_until,
    v_checklist,
    coalesce(p_evidence_reviewed, false),
    nullif(btrim(coalesce(p_review_basis, '')), ''),
    nullif(btrim(coalesce(p_private_notes, '')), ''),
    v_actor
  )
  returning id into v_review_id;

  return v_review_id;
end;
$function$;

revoke all on function private.rafiq_record_partner_verification(
  uuid, text, text, text, date, jsonb, boolean, text, text
) from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.rafiq_record_partner_verification(
  uuid, text, text, text, date, jsonb, boolean, text, text
) to authenticated;

create or replace function public.rafig_record_partner_verification(
  p_partner_id uuid,
  p_review_status text,
  p_source_name text default null,
  p_source_reference text default null,
  p_valid_until date default null,
  p_evidence_checklist jsonb default '{}'::jsonb,
  p_evidence_reviewed boolean default false,
  p_review_basis text default null,
  p_private_notes text default null
)
returns uuid
language sql
security invoker
set search_path = ''
as $function$
  select private.rafiq_record_partner_verification(
    p_partner_id,
    p_review_status,
    p_source_name,
    p_source_reference,
    p_valid_until,
    p_evidence_checklist,
    p_evidence_reviewed,
    p_review_basis,
    p_private_notes
  );
$function$;

revoke all on function public.rafig_record_partner_verification(
  uuid, text, text, text, date, jsonb, boolean, text, text
) from public, anon;
grant execute on function public.rafig_record_partner_verification(
  uuid, text, text, text, date, jsonb, boolean, text, text
) to authenticated;

commit;
