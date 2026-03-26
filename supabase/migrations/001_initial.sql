-- Live Report analytics schema + RLS
-- Run in Supabase SQL Editor or via CLI

create extension if not exists "pgcrypto";

-- Profiles (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  benchmark_ttr numeric(8,4) default 3.86,
  benchmark_ctr numeric(8,4) default 21.94,
  benchmark_co numeric(8,4) default 3.63,
  benchmark_aov_idr numeric(18,2) default 80000,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

-- Hapus baris trigger ini jika Supabase sudah membuat profil otomatis (hindari duplikat).
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create table if not exists public.upload_batches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null check (type in ('live', 'product')),
  source_filename text,
  report_start date,
  report_end date,
  status text not null default 'completed',
  created_at timestamptz not null default now()
);

create index if not exists upload_batches_user_created_idx
  on public.upload_batches (user_id, created_at desc);

create table if not exists public.live_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  batch_id uuid not null references public.upload_batches (id) on delete cascade,
  brand_name text,
  obs text,
  duration_hours numeric(18,6),
  session_date date,
  session_start timestamptz,
  total_viewers bigint,
  watch_pv bigint,
  avg_duration numeric(18,10),
  comment_rate bigint,
  new_followers bigint,
  share_count bigint,
  created_orders bigint,
  paid_orders bigint,
  average_price numeric(18,4),
  ctr_pct numeric(18,6),
  co_rate_pct numeric(18,6),
  ttr_pct numeric(18,6),
  gmv numeric(24,4),
  gmv_per_hour numeric(24,4),
  views bigint,
  ads_spending numeric(24,4),
  extra jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists live_sessions_user_date_idx
  on public.live_sessions (user_id, session_date);

create index if not exists live_sessions_batch_idx on public.live_sessions (batch_id);

create table if not exists public.product_skus (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  batch_id uuid not null references public.upload_batches (id) on delete cascade,
  creator_username text,
  creator_nickname text,
  product_id text not null,
  product_info text,
  shop_name text,
  level1_category text,
  level2_category text,
  live_direct_gmv numeric(24,4),
  live_orders bigint,
  live_products_sold bigint,
  created_at timestamptz not null default now()
);

create index if not exists product_skus_user_gmv_idx
  on public.product_skus (user_id, live_direct_gmv desc nulls last);

create index if not exists product_skus_batch_idx on public.product_skus (batch_id);

alter table public.profiles enable row level security;
alter table public.upload_batches enable row level security;
alter table public.live_sessions enable row level security;
alter table public.product_skus enable row level security;

create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id);

create policy "upload_batches_all_own" on public.upload_batches
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "live_sessions_all_own" on public.live_sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "product_skus_all_own" on public.product_skus
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Keep updated_at fresh on profiles
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();
