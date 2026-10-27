-- ---------------------------------------------------------------------------
-- Friend search and notifications. Idempotent: run it in the Supabase SQL
-- editor on the live project; schema.sql carries the same block for fresh
-- databases.
--
--   * search_players() finds players by name or @username with spelling
--     mistakes (pg_trgm), returns public columns only, and says where the
--     caller stands with each one
--   * notifications holds what a player's bell shows; the database writes
--     the rows from friendships, a player reads only their own and may only
--     mark them read, and realtime delivers inserts to the open app
-- ---------------------------------------------------------------------------

create extension if not exists pg_trgm with schema extensions;

-- --- search ----------------------------------------------------------------
create index if not exists profiles_name_trgm
  on profiles using gin (lower(full_name) extensions.gin_trgm_ops);
create index if not exists profiles_username_trgm
  on profiles using gin (lower(username) extensions.gin_trgm_ops);

-- A word of the name or the username starting with the term ranks first, then
-- trigram similarity: the whole username (%, 0.3 and up) or the closest word
-- of the name (<%, 0.45 and up, so "abrham" still finds Abraham Kebede). A
-- leading @ searches usernames only. Guests, operators, admins and banned
-- accounts get nothing.
create or replace function public.search_players(q text)
returns table (
  id uuid,
  full_name text,
  username text,
  avatar_url text,
  reliability_score int,
  rating numeric,
  skill_level text,
  friendship_id uuid,
  friend_state text
)
language sql
security definer
set search_path = ''
set pg_trgm.word_similarity_threshold = 0.45
stable
as $$
  with me as (
    select c.id from public.profiles c
    where c.id = auth.uid() and c.role = 'player' and c.account_status = 'active'
  ),
  term as (
    select
      lower(regexp_replace(btrim(q), '^@', '')) as text,
      left(btrim(q), 1) = '@' as handle_only
  ),
  hit as (
    select
      p.id, p.full_name, p.username, p.avatar_url, p.reliability_score, p.rating, p.skill_level::text,
      f.id as friendship_id,
      case
        when f.id is null then 'none'
        when f.status = 'accepted' then 'friends'
        when f.requester_id = me.id then 'pending'
        else 'incoming'
      end as friend_state,
      starts_with(lower(p.username), term.text)
        or (not term.handle_only and position(' ' || term.text in ' ' || lower(p.full_name)) > 0)
        as prefix,
      greatest(
        extensions.similarity(lower(p.username), term.text),
        case when term.handle_only then 0 else extensions.word_similarity(term.text, lower(p.full_name)) end
      ) as score
    from me cross join term cross join public.profiles p
    left join public.friendships f
      on least(f.requester_id, f.addressee_id) = least(me.id, p.id)
     and greatest(f.requester_id, f.addressee_id) = greatest(me.id, p.id)
    where length(term.text) >= 2
      and p.id <> me.id
      and p.role = 'player'
      and p.account_status = 'active'
      and (
        starts_with(lower(p.username), term.text)
        or lower(p.username) operator(extensions.%) term.text
        or (not term.handle_only and (
          position(' ' || term.text in ' ' || lower(p.full_name)) > 0
          or term.text operator(extensions.<%) lower(p.full_name)
        ))
      )
  )
  select id, full_name, username, avatar_url, reliability_score, rating, skill_level, friendship_id, friend_state
  from hit
  order by prefix desc, score desc, full_name
  limit 12;
$$;
revoke execute on function public.search_players(text) from public, anon;
grant execute on function public.search_players(text) to authenticated;

-- --- notifications ---------------------------------------------------------
create table if not exists notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references profiles(id) on delete cascade,
  kind text not null check (kind in ('friend_request', 'friend_accepted')),
  actor_id uuid references profiles(id) on delete cascade,
  ref_id uuid,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on notifications (user_id, created_at desc);
create index if not exists notifications_ref_idx on notifications (ref_id);

alter table notifications enable row level security;
drop policy if exists "notifications: own read" on notifications;
create policy "notifications: own read" on notifications
  for select using ((select auth.uid()) = user_id);
drop policy if exists "notifications: own update" on notifications;
create policy "notifications: own update" on notifications
  for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
-- Only the triggers below write rows; a player may change nothing but read_at.
revoke insert, update, delete, truncate on notifications from anon, authenticated;
grant select on notifications to authenticated;
grant update (read_at) on notifications to authenticated;

-- A request notifies the addressee; accepting it notifies the requester and
-- retires the request row; deleting the friendship (declined, cancelled,
-- unfriended) takes every row about it with it.
create or replace function public.notify_friendship()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status = 'pending' then
      insert into public.notifications (user_id, kind, actor_id, ref_id)
        values (new.addressee_id, 'friend_request', new.requester_id, new.id);
    end if;
    return new;
  elsif tg_op = 'UPDATE' then
    if new.status = 'accepted' and old.status <> 'accepted' then
      delete from public.notifications where ref_id = new.id and kind = 'friend_request';
      insert into public.notifications (user_id, kind, actor_id, ref_id)
        values (new.requester_id, 'friend_accepted', new.addressee_id, new.id);
    end if;
    return new;
  end if;
  delete from public.notifications where ref_id = old.id;
  return old;
end;
$$;
drop trigger if exists friendships_notify on friendships;
create trigger friendships_notify
  after insert or update of status or delete on friendships
  for each row execute function public.notify_friendship();

-- Realtime delivers new rows to the open app; RLS filters them per reader.
do $$ begin
  alter publication supabase_realtime add table notifications;
exception when duplicate_object then null; end $$;
