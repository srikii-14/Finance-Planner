-- Goal Planner initial schema. Apply in Supabase SQL Editor.
create extension if not exists pgcrypto;

create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

create table public.profiles (
  id uuid primary key default gen_random_uuid(), user_id uuid not null unique references auth.users(id) on delete cascade,
  display_name text not null default '', currency text not null default 'INR' check (currency = 'INR'), onboarding_complete boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.transactions (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  date date not null, description text not null default '', amount numeric(14,2) not null check (amount > 0),
  type text not null check (type in ('income','expense')), category text not null,
  source text not null default 'manual' check (source in ('csv','manual','recurring')), import_batch_id uuid,
  recurring_item_id uuid, recurring_month date,
  created_at timestamptz not null default now(),
  check ((recurring_item_id is null and recurring_month is null) or (recurring_item_id is not null and recurring_month is not null)),
  check ((source = 'recurring') = (recurring_item_id is not null))
);
create unique index transactions_recurring_once on public.transactions(user_id, recurring_item_id, recurring_month) where recurring_item_id is not null;
create index transactions_user_date on public.transactions(user_id, date desc);
create table public.category_rules (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  keyword text not null check (length(trim(keyword)) > 0), category text not null,
  created_at timestamptz not null default now(), unique(user_id, keyword)
);
create table public.budgets (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  category text not null, monthly_limit numeric(14,2) not null check (monthly_limit >= 0),
  created_at timestamptz not null default now(), unique(user_id, category)
);
create table public.goals (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  name text not null, target_amount numeric(14,2) not null check (target_amount > 0), saved_amount numeric(14,2) not null default 0 check (saved_amount >= 0),
  target_months integer not null check (target_months > 0), created_at timestamptz not null default now()
);
create table public.recurring_items (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  description text not null, amount numeric(14,2) not null check (amount > 0), type text not null check (type in ('income','expense')),
  category text not null, day_of_month integer not null check (day_of_month between 1 and 31), active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.monthly_settings (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  month text not null check (month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'), opening_balance numeric(14,2) not null default 0,
  created_at timestamptz not null default now(), unique(user_id, month)
);
create table public.categories (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  name text not null, created_at timestamptz not null default now(), unique(user_id, name)
);
create table public.ai_summary_cache (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  summary_date date not null default current_date, summary text not null, created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(), unique(user_id, summary_date)
);

create or replace function public.create_profile_for_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(user_id, display_name) values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name',''));
  insert into public.categories(user_id, name) values
    (new.id,'Rent'), (new.id,'Food'), (new.id,'Transport'), (new.id,'Shopping'), (new.id,'Bills'),
    (new.id,'Entertainment'), (new.id,'Health'), (new.id,'Others'), (new.id,'Income');
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.create_profile_for_user();

do $$ declare table_name text; begin
  foreach table_name in array array['profiles','transactions','category_rules','budgets','goals','recurring_items','monthly_settings','categories','ai_summary_cache'] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('create policy %I on public.%I for select to authenticated using (user_id = (select auth.uid()))', table_name || '_select_own', table_name);
    execute format('create policy %I on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', table_name || '_insert_own', table_name);
    execute format('create policy %I on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', table_name || '_update_own', table_name);
    execute format('create policy %I on public.%I for delete to authenticated using (user_id = (select auth.uid()))', table_name || '_delete_own', table_name);
  end loop;
end $$;
create trigger profiles_updated_at before update on public.profiles for each row execute procedure public.set_updated_at();
create trigger ai_summary_cache_updated_at before update on public.ai_summary_cache for each row execute procedure public.set_updated_at();
