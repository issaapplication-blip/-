begin;
create table if not exists public.rafiq_partner_ads (
 id uuid primary key default gen_random_uuid(),
 partner_id uuid references public.rafiq_partners(id) on delete restrict,
 category text not null check(category in ('laboratory','radiology_center','physiotherapy','medical_equipment_center')),
 advertiser_name text not null check(char_length(btrim(advertiser_name)) between 2 and 160),
 title text not null check(char_length(btrim(title)) between 3 and 160),
 description text check(description is null or char_length(description)<=3000),
 image_url text check(image_url is null or (char_length(image_url)<=2048 and image_url ~* '^https?://')),
 contact_phone text check(contact_phone is null or char_length(contact_phone)<=60),
 contact_whatsapp text check(contact_whatsapp is null or char_length(contact_whatsapp)<=60),
 website_url text check(website_url is null or (char_length(website_url)<=2048 and website_url ~* '^https?://')),
 starts_at timestamptz, ends_at timestamptz,
 status text not null default 'pending' check(status in ('draft','pending','approved','paused','rejected','archived')),
 created_by uuid references auth.users(id), approved_by uuid references auth.users(id), approved_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check(ends_at is null or starts_at is null or ends_at>starts_at),
 check((status='approved' and approved_by is not null and approved_at is not null) or status<>'approved')
);
create index if not exists rafiq_partner_ads_public_idx on public.rafiq_partner_ads(category,status,starts_at,ends_at,created_at desc);
create index if not exists rafiq_partner_ads_partner_idx on public.rafiq_partner_ads(partner_id,created_at desc);
create table if not exists public.rafiq_partner_ad_history (
 id bigint generated always as identity primary key, ad_id uuid not null, actor_id uuid references auth.users(id),
 action text not null check(action in ('created','updated','approved','paused','rejected','archived')),
 old_status text,new_status text,snapshot jsonb not null default '{}'::jsonb,changed_at timestamptz not null default now()
);
create index if not exists rafiq_partner_ad_history_ad_idx on public.rafiq_partner_ad_history(ad_id,changed_at desc);
create or replace function public.rafiq_validate_partner_ad() returns trigger language plpgsql set search_path='' as $$
declare v_category text;
begin
 if new.partner_id is not null then
  select p.category into v_category from public.rafiq_partners p where p.id=new.partner_id;
  if not found then raise exception 'partner_not_found'; end if;
  if v_category<>new.category then raise exception 'ad_category_mismatch'; end if;
 end if;
 if tg_op='UPDATE' then new.updated_at:=now(); end if;
 return new;
end; $$;
drop trigger if exists rafiq_partner_ads_validate on public.rafiq_partner_ads;
create trigger rafiq_partner_ads_validate before insert or update on public.rafiq_partner_ads for each row execute function public.rafiq_validate_partner_ad();
create or replace function private.log_partner_ad_history() returns trigger language plpgsql security definer set search_path='' as $$
declare v_action text; v_old_status text; v_new_status text;
begin
 if tg_op='INSERT' then v_action:=case when new.status='approved' then 'approved' else 'created' end; v_new_status:=new.status;
 else
  v_old_status:=old.status; v_new_status:=new.status;
  v_action:=case when new.status='approved' and old.status<>'approved' then 'approved'
   when new.status='paused' and old.status<>'paused' then 'paused'
   when new.status='rejected' and old.status<>'rejected' then 'rejected'
   when new.status='archived' and old.status<>'archived' then 'archived' else 'updated' end;
 end if;
 insert into public.rafiq_partner_ad_history(ad_id,actor_id,action,old_status,new_status,snapshot)
 values(new.id,auth.uid(),v_action,v_old_status,v_new_status,to_jsonb(new));
 return new;
end; $$;
revoke all on function private.log_partner_ad_history() from public,anon,authenticated;
drop trigger if exists rafiq_partner_ads_history on public.rafiq_partner_ads;
create trigger rafiq_partner_ads_history after insert or update on public.rafiq_partner_ads for each row execute function private.log_partner_ad_history();
alter table public.rafiq_partner_ads enable row level security;
alter table public.rafiq_partner_ad_history enable row level security;
drop policy if exists rafiq_partner_ads_public_read on public.rafiq_partner_ads;
create policy rafiq_partner_ads_public_read on public.rafiq_partner_ads for select to anon,authenticated using(
 status='approved' and (starts_at is null or starts_at<=now()) and (ends_at is null or ends_at>=now())
 and (partner_id is null or exists(select 1 from public.rafiq_partners p where p.id=rafiq_partner_ads.partner_id and p.category=rafiq_partner_ads.category and p.contract_status='active' and p.publication_status='published'))
);
drop policy if exists rafiq_partner_ads_admin_all on public.rafiq_partner_ads;
create policy rafiq_partner_ads_admin_all on public.rafiq_partner_ads for all to authenticated using((select public.is_admin())) with check((select public.is_admin()));
drop policy if exists rafiq_partner_ad_history_admin_read on public.rafiq_partner_ad_history;
create policy rafiq_partner_ad_history_admin_read on public.rafiq_partner_ad_history for select to authenticated using((select public.is_admin()));
grant select(id,category,advertiser_name,title,description,image_url,contact_phone,contact_whatsapp,website_url,starts_at,ends_at,created_at) on public.rafiq_partner_ads to anon,authenticated;
grant select,insert,update on public.rafiq_partner_ads to authenticated;
grant select on public.rafiq_partner_ad_history to authenticated;
comment on table public.rafiq_partner_ads is 'Independent RAFIQ advertisements scoped to exactly one specialty; approval and schedule are enforced by RLS.';
comment on table public.rafiq_partner_ad_history is 'Append-only administrative history for RAFIQ advertisements; records are retained when ads are archived.';
commit;