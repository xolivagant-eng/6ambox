-- 6AMBOX · Supabase schema (prepared for later; the app currently uses localStorage)
--
-- Phase 1: a single JSON document per user. This mirrors the LocalStorage adapter
-- exactly, so SupabaseAdapter (src/lib/storage/supabase.ts) can be switched on with
-- no data-model changes.

create table if not exists public.kitchens (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb       not null,
  version    int         not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.kitchens enable row level security;

create policy "kitchens: owner can read"   on public.kitchens for select using (auth.uid() = user_id);
create policy "kitchens: owner can insert" on public.kitchens for insert with check (auth.uid() = user_id);
create policy "kitchens: owner can update" on public.kitchens for update using (auth.uid() = user_id);
create policy "kitchens: owner can delete" on public.kitchens for delete using (auth.uid() = user_id);

-- Phase 2 (future): normalised tables for querying and sharing across a household.
create table if not exists public.inventory_items (
  id            text primary key,
  user_id       uuid not null references auth.users (id) on delete cascade,
  name          text not null,
  food_id       text,
  category      text not null,
  quantity      numeric not null default 0,
  unit          text not null,
  purchase_date date,
  expiry_date   date,
  location      text,
  price         numeric,
  notes         text,
  image_path    text,
  updated_at    timestamptz not null default now()
);
alter table public.inventory_items enable row level security;
create policy "inventory: owner" on public.inventory_items for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.grocery_purchases (
  id           text primary key,
  user_id      uuid not null references auth.users (id) on delete cascade,
  store        text,
  purchased_on date not null,
  lines        jsonb not null default '[]',
  receipt_path text,          -- for future AI receipt extraction
  total        numeric,
  created_at   timestamptz not null default now()
);
alter table public.grocery_purchases enable row level security;
create policy "purchases: owner" on public.grocery_purchases for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Storage bucket for food photos and receipt images
insert into storage.buckets (id, name, public) values ('food-photos', 'food-photos', false)
  on conflict (id) do nothing;

create policy "food-photos: owner folder" on storage.objects for all
  using (bucket_id = 'food-photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'food-photos' and (storage.foldername(name))[1] = auth.uid()::text);
