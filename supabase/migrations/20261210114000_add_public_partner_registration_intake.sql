alter table public.rafiq_partner_applications
  add column if not exists registration_number text,
  add column if not exists branches text[] not null default '{}',
  add column if not exists service_details jsonb not null default '{}'::jsonb,
  add column if not exists terms_accepted boolean not null default false,
  add column if not exists admin_notes text;

create index if not exists rafiq_partner_applications_recent_contact_idx
  on public.rafiq_partner_applications (submitted_at desc, contact_email, contact_phone);

create or replace function public.rafiq_submit_partner_application(p_data jsonb)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_id uuid;
  v_category text;
  v_name text;
  v_region text;
  v_address text;
  v_public_phone text;
  v_contact_name text;
  v_contact_email text;
  v_contact_phone text;
  v_staff_email text;
  v_services text[];
  v_branches text[];
  v_website text;
  v_whatsapp text;
  v_billing_email text;
begin
  if p_data is null or jsonb_typeof(p_data) <> 'object' then
    raise exception 'invalid_application';
  end if;

  if nullif(btrim(coalesce(p_data->>'fax_number','')), '') is not null then
    return null;
  end if;

  v_category := nullif(btrim(p_data->>'category'),'');
  if v_category is null or v_category not in ('laboratory','radiology_center','physiotherapy','medical_equipment_center') then
    raise exception 'invalid_category';
  end if;

  v_name := nullif(btrim(p_data->>'name'),'');
  v_region := nullif(btrim(p_data->>'region'),'');
  v_address := nullif(btrim(p_data->>'address'),'');
  v_public_phone := nullif(btrim(p_data->>'public_phone'),'');
  v_contact_name := nullif(btrim(p_data->>'contact_name'),'');
  v_contact_email := lower(nullif(btrim(p_data->>'contact_email'),''));
  v_contact_phone := nullif(btrim(p_data->>'contact_phone'),'');
  v_staff_email := lower(nullif(btrim(p_data->>'staff_email'),''));
  v_website := nullif(btrim(p_data->>'website'),'');
  v_whatsapp := nullif(btrim(p_data->>'public_whatsapp'),'');
  v_billing_email := lower(nullif(btrim(p_data->>'billing_email'),''));

  if length(coalesce(v_name,'')) not between 2 and 160
    or length(coalesce(v_region,'')) not between 2 and 120
    or length(coalesce(v_address,'')) not between 4 and 300
    or length(coalesce(v_public_phone,'')) not between 6 and 40
    or length(coalesce(v_contact_name,'')) not between 2 and 120
    or length(coalesce(v_contact_phone,'')) not between 6 and 40
    or coalesce(p_data->>'terms_accepted','false') <> 'true' then
    raise exception 'required_fields_missing';
  end if;

  if v_contact_email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$'
    or v_staff_email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$'
    or (v_billing_email is not null and v_billing_email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$') then
    raise exception 'invalid_email';
  end if;

  if v_website is not null and v_website !~* '^https?://' then
    raise exception 'invalid_website';
  end if;

  select coalesce(array_agg(trim(value)), '{}'::text[])
    into v_services
    from jsonb_array_elements_text(coalesce(p_data->'services','[]'::jsonb)) as x(value)
    where length(trim(value)) between 1 and 120;

  select coalesce(array_agg(trim(value)), '{}'::text[])
    into v_branches
    from jsonb_array_elements_text(coalesce(p_data->'branches','[]'::jsonb)) as x(value)
    where length(trim(value)) between 1 and 160;

  if cardinality(v_services) = 0 or cardinality(v_services) > 40 or cardinality(v_branches) > 30 then
    raise exception 'invalid_services_or_branches';
  end if;

  if exists (
    select 1 from public.rafiq_partner_applications a
    where a.submitted_at > now() - interval '10 minutes'
      and (lower(a.contact_email)=v_contact_email or a.contact_phone=v_contact_phone)
  ) then
    raise exception 'duplicate_submission';
  end if;

  insert into public.rafiq_partner_applications (
    category,name,description,region,address,public_phone,public_whatsapp,website,services,
    contact_name,contact_email,contact_phone,staff_email,billing_contact_name,billing_email,
    billing_whatsapp,notes,status,registration_number,branches,service_details,terms_accepted
  ) values (
    v_category,
    v_name,
    left(nullif(btrim(p_data->>'description'),''),1500),
    v_region,
    v_address,
    v_public_phone,
    v_whatsapp,
    v_website,
    v_services,
    v_contact_name,
    v_contact_email,
    v_contact_phone,
    v_staff_email,
    left(nullif(btrim(p_data->>'billing_contact_name'),''),120),
    v_billing_email,
    left(nullif(btrim(p_data->>'billing_whatsapp'),''),40),
    left(nullif(btrim(p_data->>'notes'),''),2000),
    'pending',
    left(nullif(btrim(p_data->>'registration_number'),''),120),
    v_branches,
    case when jsonb_typeof(p_data->'service_details')='object' then p_data->'service_details' else '{}'::jsonb end,
    true
  ) returning id into v_id;

  return v_id;
end;
$function$;

revoke all on function public.rafiq_submit_partner_application(jsonb) from public;
grant execute on function public.rafiq_submit_partner_application(jsonb) to anon, authenticated;
