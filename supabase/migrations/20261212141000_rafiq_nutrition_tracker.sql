begin;

create table if not exists public.rafiq_nutrition_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  meal_name text not null check (char_length(btrim(meal_name)) between 1 and 120),
  meal_type text not null check (meal_type in ('breakfast','lunch','dinner','snack')),
  consumed_on date not null default current_date,
  calories numeric(8,1) not null default 0 check (calories between 0 and 20000),
  protein_g numeric(7,1) not null default 0 check (protein_g between 0 and 2000),
  carbs_g numeric(7,1) not null default 0 check (carbs_g between 0 and 2000),
  fat_g numeric(7,1) not null default 0 check (fat_g between 0 and 2000),
  fiber_g numeric(7,1) not null default 0 check (fiber_g between 0 and 2000),
  sugar_g numeric(7,1) not null default 0 check (sugar_g between 0 and 2000),
  notes text check (notes is null or char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists rafiq_nutrition_entries_user_date_idx
  on public.rafiq_nutrition_entries (user_id, consumed_on desc, created_at desc);

alter table public.rafiq_nutrition_entries enable row level security;
revoke all on table public.rafiq_nutrition_entries from anon, public;
grant select, insert, update, delete on table public.rafiq_nutrition_entries to authenticated;
grant all on table public.rafiq_nutrition_entries to service_role;

drop policy if exists "Users can read own nutrition entries" on public.rafiq_nutrition_entries;
create policy "Users can read own nutrition entries"
  on public.rafiq_nutrition_entries for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own nutrition entries" on public.rafiq_nutrition_entries;
create policy "Users can insert own nutrition entries"
  on public.rafiq_nutrition_entries for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own nutrition entries" on public.rafiq_nutrition_entries;
create policy "Users can update own nutrition entries"
  on public.rafiq_nutrition_entries for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own nutrition entries" on public.rafiq_nutrition_entries;
create policy "Users can delete own nutrition entries"
  on public.rafiq_nutrition_entries for delete to authenticated
  using ((select auth.uid()) = user_id);

comment on table public.rafiq_nutrition_entries is
  'Private user-owned food and nutrition log for RAFIQ; not a medical record or diagnostic dataset.';

commit;
