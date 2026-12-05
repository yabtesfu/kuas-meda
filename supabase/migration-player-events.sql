create table if not exists public.player_events (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  date date not null,
  start_time time not null,
  end_time time not null,
  note text not null default '' check (char_length(note) <= 280),
  created_at timestamptz not null default now(),
  -- 00:00 as the end means midnight, the close of the day.
  constraint player_events_times check (end_time > start_time or end_time = '00:00')
);

create index if not exists player_events_player_date on public.player_events (player_id, date);

alter table public.player_events enable row level security;

drop policy if exists "player events: own read" on public.player_events;
create policy "player events: own read" on public.player_events
  for select using (auth.uid() = player_id);
drop policy if exists "player events: own insert" on public.player_events;
create policy "player events: own insert" on public.player_events
  for insert with check (auth.uid() = player_id);
drop policy if exists "player events: own update" on public.player_events;
create policy "player events: own update" on public.player_events
  for update using (auth.uid() = player_id) with check (auth.uid() = player_id);
drop policy if exists "player events: own delete" on public.player_events;
create policy "player events: own delete" on public.player_events
  for delete using (auth.uid() = player_id);

revoke all on public.player_events from anon;
grant select, insert, update, delete on public.player_events to authenticated;
