-- ===========================================================================
-- Kuas Meda: the network page (2026-11-08)
-- ---------------------------------------------------------------------------
-- Four reads for "My network", each a security definer function that checks
-- the caller itself and returns public columns only:
--   * suggest_players(): people you may know, from mutual friends, matches
--     and groups played together, and the sub cities you play in;
--   * network_groups(): groups your friends are in, recruiting groups in
--     your area, and groups you left;
--   * network_events(): upcoming matches that still need players, in your
--     area or in your friends' groups;
--   * find_player_by_contact(): a player whose exact phone number or email
--     you already have, unless they turned that off (profiles.find_by_contact),
--     capped at 20 lookups an hour so nobody can walk through numbers.
-- A player's areas are the sub cities of the fields of the groups they are or
-- were in and of the fields they booked. Idempotent: safe to run again.
-- ===========================================================================

alter table profiles add column if not exists find_by_contact boolean not null default true;

-- Who looked up whom, only for the hourly cap. No policies: definer use only.
create table if not exists contact_lookups (
  caller uuid not null references profiles(id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists contact_lookups_caller_idx on contact_lookups (caller, at desc);
alter table contact_lookups enable row level security;
revoke all on contact_lookups from anon, authenticated;

create or replace function public.network_caller()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id from public.profiles p
   where p.id = auth.uid() and p.role = 'player' and public.account_is_active(p.id);
$$;

create or replace function public.player_areas(uid uuid)
returns table (sub_city text)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct f.sub_city::text
    from public.group_members m
    join public.groups g on g.id = m.group_id
    join public.fields f on f.id = g.field_id
   where m.player_id = uid and f.sub_city is not null
  union
  select distinct f.sub_city::text
    from public.bookings b
    join public.fields f on f.id = b.field_id
   where b.booked_by = uid and f.sub_city is not null;
$$;

create or replace function public.suggest_players(lim int default 12)
returns table (
  id uuid,
  full_name text,
  username text,
  avatar_url text,
  skill_level text,
  reliability_score int,
  mutual_friends int,
  played_together int,
  same_area boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select public.network_caller() as id),
  my_friends as (
    select case when f.requester_id = me.id then f.addressee_id else f.requester_id end as pid
      from public.friendships f, me
     where f.status = 'accepted' and me.id in (f.requester_id, f.addressee_id)
  ),
  linked as (
    select case when f.requester_id = me.id then f.addressee_id else f.requester_id end as pid
      from public.friendships f, me
     where me.id in (f.requester_id, f.addressee_id)
  ),
  mutual as (
    select case when f.requester_id = mf.pid then f.addressee_id else f.requester_id end as pid,
           count(*)::int as n
      from public.friendships f
      join my_friends mf on mf.pid in (f.requester_id, f.addressee_id)
     where f.status = 'accepted'
     group by 1
  ),
  together as (
    select other.player_id as pid, count(distinct mine.match_id)::int as n
      from me
      join public.match_responses mine on mine.player_id = me.id and mine.response = 'in'
      join public.group_matches gm on gm.id = mine.match_id and gm.status = 'played'
      join public.match_responses other on other.match_id = mine.match_id
       and other.player_id <> me.id and other.response = 'in'
     group by 1
  ),
  mates as (
    select other.player_id as pid, count(distinct mine.group_id)::int as n
      from me
      join public.group_members mine on mine.player_id = me.id
      join public.group_members other on other.group_id = mine.group_id and other.player_id <> me.id
     group by 1
  ),
  my_areas as (select a.sub_city from me, public.player_areas(me.id) a),
  area_players as (
    select distinct m.player_id as pid
      from public.group_members m
      join public.groups g on g.id = m.group_id
      join public.fields f on f.id = g.field_id
     where f.sub_city::text in (select sub_city from my_areas)
  ),
  scored as (
    select p.id, p.full_name, p.username, p.avatar_url, p.skill_level::text as skill_level,
           p.reliability_score::int as reliability_score,
           coalesce(mu.n, 0) as mutual_friends,
           coalesce(tg.n, 0) + coalesce(mt.n, 0) as played_together,
           (ap.pid is not null) as same_area
      from me
      join public.profiles p on p.id <> me.id and p.role = 'player'
      left join mutual mu on mu.pid = p.id
      left join together tg on tg.pid = p.id
      left join mates mt on mt.pid = p.id
      left join area_players ap on ap.pid = p.id
     where public.account_is_active(p.id)
       and p.id not in (select pid from linked)
       and (mu.n is not null or tg.n is not null or mt.n is not null or ap.pid is not null)
  )
  select id, full_name, username, avatar_url, skill_level, reliability_score,
         mutual_friends, played_together, same_area
    from scored
   order by mutual_friends * 3 + played_together * 2 + (case when same_area then 1 else 0 end) desc, full_name
   limit greatest(1, least(coalesce(lim, 12), 40));
$$;

create or replace function public.network_groups()
returns table (
  id uuid,
  title text,
  current_players int,
  max_players int,
  field_name text,
  sub_city text,
  reason text,
  friends_in int
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select public.network_caller() as id),
  my_friends as (
    select case when f.requester_id = me.id then f.addressee_id else f.requester_id end as pid
      from public.friendships f, me
     where f.status = 'accepted' and me.id in (f.requester_id, f.addressee_id)
  ),
  mine as (
    select m.group_id, m.status from public.group_members m, me where m.player_id = me.id
  ),
  my_areas as (select a.sub_city from me, public.player_areas(me.id) a),
  friends_count as (
    select m.group_id, count(*)::int as n
      from public.group_members m join my_friends f on f.pid = m.player_id
     where m.status = 'active'
     group by 1
  ),
  tagged as (
    select g.id, g.title, g.current_players, g.max_players, f.name as field_name, f.sub_city::text as sub_city,
           case
             when exists (select 1 from mine where mine.group_id = g.id and mine.status in ('left', 'removed')) then 'previous'
             when fc.n is not null then 'friends'
             when g.status = 'recruiting' and f.sub_city::text in (select sub_city from my_areas) then 'area'
           end as reason,
           coalesce(fc.n, 0) as friends_in
      from me
      join public.groups g on g.status in ('recruiting', 'closed')
      left join public.fields f on f.id = g.field_id
      left join friends_count fc on fc.group_id = g.id
     where me.id is not null
       and not exists (select 1 from mine where mine.group_id = g.id and mine.status = 'active')
  )
  select id, title, current_players, max_players, field_name, sub_city, reason, friends_in
    from tagged
   where reason is not null
   order by case reason when 'friends' then 0 when 'area' then 1 else 2 end, friends_in desc, title
   limit 36;
$$;

create or replace function public.network_events()
returns table (
  match_id uuid,
  group_id uuid,
  group_title text,
  date date,
  start_time time,
  end_time time,
  field_name text,
  sub_city text,
  spots_left int,
  friends_in int
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select public.network_caller() as id),
  my_friends as (
    select case when f.requester_id = me.id then f.addressee_id else f.requester_id end as pid
      from public.friendships f, me
     where f.status = 'accepted' and me.id in (f.requester_id, f.addressee_id)
  ),
  my_areas as (select a.sub_city from me, public.player_areas(me.id) a),
  friends_count as (
    select m.group_id, count(*)::int as n
      from public.group_members m join my_friends f on f.pid = m.player_id
     where m.status = 'active'
     group by 1
  )
  select gm.id, g.id, g.title, s.date, s.start_time, s.end_time, f.name, f.sub_city::text,
         (g.max_players - g.current_players)::int, coalesce(fc.n, 0)
    from me
    join public.group_matches gm on gm.status = 'scheduled'
    join public.groups g on g.id = gm.group_id and g.status = 'recruiting' and g.current_players < g.max_players
    join public.field_slots s on s.id = gm.slot_id
    join public.fields f on f.id = s.field_id
    left join friends_count fc on fc.group_id = g.id
   where me.id is not null
     and (s.date + s.start_time) > (now() at time zone 'Africa/Addis_Ababa')
     and not exists (select 1 from public.group_members m
                      where m.group_id = g.id and m.player_id = me.id and m.status = 'active')
     and (fc.n is not null or f.sub_city::text in (select sub_city from my_areas))
   order by s.date, s.start_time
   limit 24;
$$;

-- Digits only, with a leading local 0 turned into Ethiopia's 251.
create or replace function public.normalize_phone(raw text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when d like '0%' and length(d) = 10 then '251' || substr(d, 2)
    when length(d) = 9 and d ~ '^[79]' then '251' || d
    else d
  end
  from (select regexp_replace(coalesce(raw, ''), '\D', '', 'g') as d) x;
$$;

create or replace function public.find_player_by_contact(q text)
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
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := public.network_caller();
  term text := btrim(coalesce(q, ''));
  phone text;
begin
  if me is null or term = '' then
    return;
  end if;
  if (select count(*) from public.contact_lookups l
       where l.caller = me and l.at > now() - interval '1 hour') >= 20 then
    raise exception 'too many lookups' using errcode = 'check_violation';
  end if;
  insert into public.contact_lookups (caller) values (me);

  if position('@' in term) = 0 then
    phone := public.normalize_phone(term);
    if length(phone) < 11 then
      return;
    end if;
  end if;

  return query
  select p.id, p.full_name, p.username, p.avatar_url, p.reliability_score::int, p.rating::numeric,
         p.skill_level::text, f.id,
         case
           when f.id is null then 'none'
           when f.status = 'accepted' then 'friends'
           when f.requester_id = me then 'pending'
           else 'incoming'
         end
    from public.profiles p
    left join public.friendships f
      on least(f.requester_id, f.addressee_id) = least(me, p.id)
     and greatest(f.requester_id, f.addressee_id) = greatest(me, p.id)
   where p.id <> me
     and p.role = 'player'
     and p.find_by_contact
     and public.account_is_active(p.id)
     and (
       (phone is not null and exists (
          select 1 from public.profile_contacts c
           where c.id = p.id and public.normalize_phone(c.phone_number) = phone))
       or (phone is null and exists (
          select 1 from auth.users u where u.id = p.id and lower(u.email) = lower(term)))
     )
   limit 1;
end $$;

do $$
declare fn text;
begin
  -- The helpers are internal: nobody asks where another player plays.
  foreach fn in array array['network_caller()', 'player_areas(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', fn);
  end loop;
  foreach fn in array array['suggest_players(integer)', 'network_groups()', 'network_events()',
                            'find_player_by_contact(text)'] loop
    execute format('revoke execute on function public.%s from public, anon', fn);
    execute format('grant execute on function public.%s to authenticated', fn);
  end loop;
end $$;
