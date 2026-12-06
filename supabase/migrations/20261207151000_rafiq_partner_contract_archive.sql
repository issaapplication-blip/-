begin;
create table if not exists public.rafiq_partner_contract_documents (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.rafiq_partners(id) on delete restrict,
  storage_path text not null unique,
  file_name text not null,
  mime_type text not null check (mime_type in ('application/pdf','image/jpeg','image/png')),
  file_size bigint not null check (file_size > 0 and file_size <= 15728640),
  document_type text not null check (document_type in ('signed_contract','amendment','pricing_schedule','other')),
  notes text,
  uploaded_by uuid references auth.users(id),
  uploaded_at timestamptz not null default now()
);
alter table public.rafiq_partner_contract_documents enable row level security;
drop policy if exists rafiq_contract_docs_admin_select on public.rafiq_partner_contract_documents;
create policy rafiq_contract_docs_admin_select on public.rafiq_partner_contract_documents
for select to authenticated using ((select public.is_admin()));
drop policy if exists rafiq_contract_docs_admin_insert on public.rafiq_partner_contract_documents;
create policy rafiq_contract_docs_admin_insert on public.rafiq_partner_contract_documents
for insert to authenticated with check ((select public.is_admin()) and uploaded_by=(select auth.uid()));
grant select,insert on public.rafiq_partner_contract_documents to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('rafiq-contracts','rafiq-contracts',false,15728640,array['application/pdf','image/jpeg','image/png'])
on conflict (id) do update set public=false,file_size_limit=15728640,allowed_mime_types=array['application/pdf','image/jpeg','image/png'];

drop policy if exists rafiq_contracts_admin_insert on storage.objects;
create policy rafiq_contracts_admin_insert on storage.objects
for insert to authenticated with check (bucket_id='rafiq-contracts' and (select public.is_admin()));
drop policy if exists rafiq_contracts_admin_select on storage.objects;
create policy rafiq_contracts_admin_select on storage.objects
for select to authenticated using (bucket_id='rafiq-contracts' and (select public.is_admin()));
drop policy if exists rafiq_contracts_admin_delete on storage.objects;
create policy rafiq_contracts_admin_delete on storage.objects
for delete to authenticated using (bucket_id='rafiq-contracts' and (select public.is_admin()));
commit;
