-- Run this in your Supabase project's SQL Editor.

create table if not exists public.pins (
  id text primary key,
  osm_id text,
  name text not null,
  lat double precision not null,
  lng double precision not null,
  floor_notes text not null default '',
  bidet_status text not null default 'unknown',
  bidet_type text not null default 'unknown',
  has_tissue text not null default 'unknown',
  has_soap text not null default 'unknown',
  cleanliness smallint,
  access_type text not null default 'unknown',
  access_note text not null default '',
  opening_hours text,
  extras text[] not null default '{}',
  personal_note text not null default '',
  verified_at timestamptz not null default now(),
  source text not null default 'custom',
  user_id uuid default auth.uid()
);

create index if not exists pins_lat_lng_idx on public.pins (lat, lng);

alter table public.pins enable row level security;

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.pins to anon, authenticated;

-- Prototype / friends-only policy: anyone with the anon key can read and write.
-- Before launching publicly, replace this with auth-scoped policies below.
drop policy if exists "Public read/write" on public.pins;
create policy "Public read/write"
  on public.pins
  for all
  using (true)
  with check (true);

-- Optional stricter policies (enable Anonymous Sign-Ins or Auth in Supabase first):
-- drop policy if exists "Public read/write" on public.pins;
-- create policy "Anyone can read" on public.pins for select using (true);
-- create policy "Signed-in can insert" on public.pins for insert with check (auth.uid() = user_id);
-- create policy "Owner can update" on public.pins for update using (auth.uid() = user_id);
-- create policy "Owner can delete" on public.pins for delete using (auth.uid() = user_id);
