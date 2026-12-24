-- Fare Nutrition — initial schema, row level security, storage, and account deletion
-- Run in the Supabase SQL editor or with `supabase db push`.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  name text not null default '',
  avatar_url text,
  age integer check (age is null or (age >= 13 and age <= 120)),
  height_cm numeric(5, 1) check (height_cm is null or (height_cm >= 80 and height_cm <= 260)),
  weight_kg numeric(6, 1) check (weight_kg is null or (weight_kg >= 25 and weight_kg <= 400)),
  biological_sex text check (biological_sex is null or biological_sex in ('female', 'male', 'other', 'prefer_not_to_say')),
  activity_level text check (activity_level is null or activity_level in ('sedentary', 'lightly_active', 'moderately_active', 'very_active', 'extremely_active')),
  primary_goal text check (primary_goal is null or primary_goal in ('healthy_eating', 'maintain_weight', 'consistency', 'athletic_performance', 'build_muscle', 'energy_recovery')),
  dietary_preferences text[] not null default '{}',
  allergies text[] not null default '{}',
  other_dietary text not null default '',
  other_allergies text not null default '',
  units text not null default 'imperial' check (units in ('imperial', 'metric')),
  timezone text not null default 'America/New_York',
  theme text not null default 'light' check (theme in ('light', 'dark', 'system')),
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.nutrition_goals (
  user_id uuid primary key references auth.users (id) on delete cascade,
  calorie_target numeric(8, 1) check (calorie_target is null or calorie_target >= 0),
  protein_target numeric(7, 1) not null default 100 check (protein_target >= 0),
  carbs_target numeric(7, 1) not null default 250 check (carbs_target >= 0),
  fat_target numeric(7, 1) not null default 70 check (fat_target >= 0),
  fiber_target numeric(7, 1) not null default 28 check (fiber_target >= 0),
  water_target_ml numeric(8, 1) not null default 2400 check (water_target_ml >= 0),
  track_calories boolean not null default true,
  track_protein boolean not null default true,
  track_carbs boolean not null default true,
  track_fat boolean not null default true,
  track_fiber boolean not null default true,
  track_water boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.food_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  food_name text not null check (char_length(food_name) between 1 and 160),
  meal_type text not null check (meal_type in ('breakfast', 'lunch', 'dinner', 'snack')),
  image_url text,
  serving_size numeric(8, 2) not null default 1 check (serving_size > 0),
  serving_unit text not null default 'serving',
  quantity numeric(8, 2) not null default 1 check (quantity > 0),
  calories numeric(8, 1) not null default 0 check (calories >= 0),
  protein numeric(8, 1) not null default 0 check (protein >= 0),
  carbohydrates numeric(8, 1) not null default 0 check (carbohydrates >= 0),
  fat numeric(8, 1) not null default 0 check (fat >= 0),
  fiber numeric(8, 1) not null default 0 check (fiber >= 0),
  sugar numeric(8, 1) not null default 0 check (sugar >= 0),
  sodium numeric(8, 1) not null default 0 check (sodium >= 0),
  saturated_fat numeric(8, 1) not null default 0 check (saturated_fat >= 0),
  unsaturated_fat numeric(8, 1) not null default 0 check (unsaturated_fat >= 0),
  cholesterol numeric(8, 1) not null default 0 check (cholesterol >= 0),
  potassium numeric(8, 1) not null default 0 check (potassium >= 0),
  calcium numeric(8, 1) not null default 0 check (calcium >= 0),
  iron numeric(8, 1) not null default 0 check (iron >= 0),
  vitamin_a numeric(8, 1) not null default 0 check (vitamin_a >= 0),
  vitamin_c numeric(8, 1) not null default 0 check (vitamin_c >= 0),
  vitamin_d numeric(8, 1) not null default 0 check (vitamin_d >= 0),
  vitamin_b12 numeric(8, 1) not null default 0 check (vitamin_b12 >= 0),
  source text not null default 'manual' check (source in ('manual', 'scan', 'saved', 'assistant')),
  confidence numeric(4, 3) check (confidence is null or (confidence >= 0 and confidence <= 1)),
  ai_estimated boolean not null default false,
  notes text,
  consumed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.food_ingredients (
  id uuid primary key default gen_random_uuid(),
  food_entry_id uuid not null references public.food_entries (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  grams numeric(8, 1) not null default 0 check (grams >= 0),
  calories numeric(8, 1) not null default 0 check (calories >= 0),
  protein numeric(8, 1) not null default 0 check (protein >= 0),
  carbohydrates numeric(8, 1) not null default 0 check (carbohydrates >= 0),
  fat numeric(8, 1) not null default 0 check (fat >= 0),
  fiber numeric(8, 1) not null default 0 check (fiber >= 0),
  confidence numeric(4, 3),
  created_at timestamptz not null default now()
);

create table if not exists public.water_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  amount_ml numeric(8, 1) not null check (amount_ml > 0 and amount_ml <= 5000),
  consumed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.saved_foods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  brand text,
  serving_size numeric(8, 2) not null default 1,
  serving_unit text not null default 'serving',
  serving_grams numeric(8, 1),
  calories numeric(8, 1) not null default 0,
  protein numeric(8, 1) not null default 0,
  carbohydrates numeric(8, 1) not null default 0,
  fat numeric(8, 1) not null default 0,
  fiber numeric(8, 1) not null default 0,
  sugar numeric(8, 1) not null default 0,
  sodium numeric(8, 1) not null default 0,
  is_favorite boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.saved_meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  description text,
  items jsonb not null default '[]'::jsonb,
  total_calories numeric(8, 1) not null default 0,
  total_protein numeric(8, 1) not null default 0,
  total_carbs numeric(8, 1) not null default 0,
  total_fat numeric(8, 1) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) between 1 and 12000),
  created_at timestamptz not null default now()
);

create index if not exists food_entries_user_consumed_idx on public.food_entries (user_id, consumed_at desc);
create index if not exists food_ingredients_entry_idx on public.food_ingredients (food_entry_id);
create index if not exists water_entries_user_consumed_idx on public.water_entries (user_id, consumed_at desc);
create index if not exists chat_messages_user_created_idx on public.chat_messages (user_id, created_at);

-- ---------------------------------------------------------------------------
-- New user bootstrap: profile + gentle default goals
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, name)
  values (
    new.id,
    new.email,
    coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(coalesce(new.email, 'friend'), '@', 1))
  )
  on conflict (id) do nothing;

  insert into public.nutrition_goals (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Row level security: every row belongs to auth.uid()
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.nutrition_goals enable row level security;
alter table public.food_entries enable row level security;
alter table public.food_ingredients enable row level security;
alter table public.water_entries enable row level security;
alter table public.saved_foods enable row level security;
alter table public.saved_meals enable row level security;
alter table public.chat_messages enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select to authenticated using (auth.uid() = id);
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles for insert to authenticated with check (auth.uid() = id);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "goals_all_own" on public.nutrition_goals;
create policy "goals_all_own" on public.nutrition_goals for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "food_entries_all_own" on public.food_entries;
create policy "food_entries_all_own" on public.food_entries for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "food_ingredients_all_own" on public.food_ingredients;
create policy "food_ingredients_all_own" on public.food_ingredients for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "water_entries_all_own" on public.water_entries;
create policy "water_entries_all_own" on public.water_entries for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "saved_foods_all_own" on public.saved_foods;
create policy "saved_foods_all_own" on public.saved_foods for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "saved_meals_all_own" on public.saved_meals;
create policy "saved_meals_all_own" on public.saved_meals for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "chat_messages_all_own" on public.chat_messages;
create policy "chat_messages_all_own" on public.chat_messages for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Table privileges: signed-in users only; anonymous visitors get nothing.
revoke all on public.profiles, public.nutrition_goals, public.food_entries, public.food_ingredients,
  public.water_entries, public.saved_foods, public.saved_meals, public.chat_messages from anon;
grant select, insert, update, delete on public.profiles, public.nutrition_goals, public.food_entries,
  public.food_ingredients, public.water_entries, public.saved_foods, public.saved_meals, public.chat_messages to authenticated;

-- ---------------------------------------------------------------------------
-- Account deletion (removes the auth user and cascades all personal data)
-- ---------------------------------------------------------------------------

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ---------------------------------------------------------------------------
-- Private meal photo storage, scoped to each user's folder: <uid>/<file>
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('meal-photos', 'meal-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "meal_photos_select_own" on storage.objects;
create policy "meal_photos_select_own" on storage.objects for select to authenticated
  using (bucket_id = 'meal-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "meal_photos_insert_own" on storage.objects;
create policy "meal_photos_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'meal-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "meal_photos_update_own" on storage.objects;
create policy "meal_photos_update_own" on storage.objects for update to authenticated
  using (bucket_id = 'meal-photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'meal-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "meal_photos_delete_own" on storage.objects;
create policy "meal_photos_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'meal-photos' and (storage.foldername(name))[1] = auth.uid()::text);
