-- ===========================================================================
-- Kuas Meda: ban details, account status and the username clock stay private
-- (2026-11-08)
-- ---------------------------------------------------------------------------
-- profiles is readable by every signed in user, so whether someone is banned,
-- why, by whom, and when they last changed their username were readable by
-- everyone. They move to profile_private: the person and platform admins read
-- it, only admins write it, and every ban check reads it through
-- is_banned(), is_approved_operator() and account_is_active(). The username
-- clock is kept by the database: a change stamps it, and a second change
-- within 15 days is refused ("username cooldown").
--
-- Run after the code that reads profile_private is deployed. Idempotent:
-- safe to run again.
-- ===========================================================================

create table if not exists profile_private (
  id uuid primary key references profiles(id) on delete cascade,
  account_status account_status not null default 'active',
  ban_reason text,
  banned_at timestamptz,
  banned_by uuid references profiles(id) on delete set null,
  username_changed_at timestamptz
);

alter table profile_private enable row level security;
grant select, insert, update on profile_private to authenticated;

-- Carry the values over once, then drop the public columns.
do $$
begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'profiles' and column_name = 'account_status') then
    insert into public.profile_private (id, account_status, ban_reason, banned_at, banned_by, username_changed_at)
    select id, account_status, ban_reason, banned_at, banned_by, username_changed_at from public.profiles
    on conflict (id) do nothing;
    alter table public.profiles
      drop column account_status,
      drop column ban_reason,
      drop column banned_at,
      drop column banned_by,
      drop column username_changed_at;
  end if;
end $$;

-- Every profile has its private row, made with it.
insert into profile_private (id) select id from profiles on conflict (id) do nothing;

create or replace function public.create_profile_private()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profile_private (id) values (new.id) on conflict (id) do nothing;
  return null;
end $$;

drop trigger if exists profiles_private_row on profiles;
create trigger profiles_private_row
  after insert on profiles
  for each row execute function public.create_profile_private();

drop policy if exists "private: own or admin reads" on profile_private;
create policy "private: own or admin reads" on profile_private
  for select using (id = auth.uid() or public.is_admin());

drop policy if exists "private: admin writes" on profile_private;
create policy "private: admin writes" on profile_private
  for insert with check (public.is_admin());

drop policy if exists "private: admin updates" on profile_private;
create policy "private: admin updates" on profile_private
  for update using (public.is_admin()) with check (public.is_admin());

-- --- the ban checks read the private row --------------------------------
create or replace function public.account_is_active(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select account_status = 'active' from public.profile_private where id = uid), true);
$$;

create or replace function public.is_banned()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profile_private
    where id = auth.uid() and account_status = 'banned'
  );
$$;

create or replace function public.is_approved_operator()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role = 'field_operator'
      and operator_status = 'approved'
  ) and public.account_is_active(auth.uid());
$$;

create or replace function public.enforce_profile_role()
returns trigger
language plpgsql set search_path = public
as $$
begin
  -- Admins and the service_role key may set any role. pg_trigger_depth() > 1
  -- means we were reached FROM another trigger (the rating roll-ups below),
  -- which is trusted server-side code - without this the roll-up's write to
  -- profiles.rating would be silently reverted by the freeze at the bottom.
  if public.is_admin() or public.is_service_role() or pg_trigger_depth() > 1 then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.role := 'player';
    new.operator_status := 'none';
    new.rating := 0;
    new.rating_count := 0;
    new.reliability_score := 100;
    return new;
  end if;

  -- UPDATE by a non-admin: privileged columns are frozen.
  new.role := old.role;
  new.operator_status := old.operator_status;
  new.operator_sub_city := old.operator_sub_city;
  new.rating := old.rating;
  new.rating_count := old.rating_count;
  new.reliability_score := old.reliability_score;
  return new;
end $$;

-- Load pg_trgm's code in this session first: the SQL editor is not a
-- superuser, and only then may it set the pg_trgm option search_players uses.
do $$ begin perform extensions.similarity('', ''); end $$;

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
    where c.id = auth.uid() and c.role = 'player' and public.account_is_active(c.id)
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
      and public.account_is_active(p.id)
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

create or replace function public.get_player_page(target uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
stable
as $$
declare
  viewer uuid;
  p public.profiles%rowtype;
  visible boolean;
  fstate text := 'none';
  fid uuid;
  matches jsonb;
  stories jsonb;
  ratings jsonb;
  played int;
  fields_visited int;
  groups_joined int;
  groups_created int;
begin
  select c.id into viewer from public.profiles c
    where c.id = auth.uid() and c.role = 'player' and public.account_is_active(c.id);
  if viewer is null then return null; end if;

  select * into p from public.profiles
    where id = target and role = 'player' and public.account_is_active(target);
  if p.id is null then return null; end if;

  select f.id,
         case when f.status = 'accepted' then 'friends'
              when f.requester_id = viewer then 'pending'
              else 'incoming' end
    into fid, fstate
    from public.friendships f
    where least(f.requester_id, f.addressee_id) = least(viewer, target)
      and greatest(f.requester_id, f.addressee_id) = greatest(viewer, target);
  fstate := coalesce(fstate, 'none');

  visible := viewer = target or not p.is_private or fstate = 'friends';

  with rows as (
    select gm.id as match_id, g.id as group_id, g.title,
           f.id as field_id, f.name as field_name, f.sub_city,
           s.date, s.start_time, s.end_time,
           m.role_in_group,
           case when gm.status = 'played' then 'attended' else 'upcoming' end as status
      from public.group_matches gm
      join public.groups g on g.id = gm.group_id
      join public.fields f on f.id = g.field_id
      join public.field_slots s on s.id = gm.slot_id
      join public.group_members m on m.group_id = g.id and m.player_id = target
     where (gm.status = 'played'
            and exists (select 1 from public.match_responses r
                         where r.match_id = gm.id and r.player_id = target and r.response = 'in'))
        or (gm.status = 'scheduled' and m.status = 'active' and g.status <> 'deleted')
  )
  select
    count(*) filter (where status = 'attended'),
    count(distinct field_id) filter (where status = 'attended'),
    coalesce(jsonb_agg(jsonb_build_object(
      'match_id', match_id, 'group_id', group_id, 'title', title,
      'field_id', field_id, 'field_name', field_name, 'sub_city', sub_city,
      'date', date, 'start', start_time, 'end', end_time,
      'status', status, 'captain', role_in_group = 'captain'
    ) order by date desc, start_time desc), '[]'::jsonb)
    into played, fields_visited, matches
    from rows;

  select count(*) into groups_joined from public.group_members
    where player_id = target and status = 'active';
  select count(*) into groups_created from public.groups where created_by = target;

  if not visible then
    matches := null;
  else
    select coalesce(jsonb_agg(jsonb_build_object(
        'id', s.id, 'user_id', s.user_id, 'image_url', s.image_url, 'caption', s.caption,
        'is_highlight', s.is_highlight, 'highlight_name', s.highlight_name,
        'created_at', s.created_at, 'expires_at', s.expires_at
      ) order by s.created_at), '[]'::jsonb)
      into stories
      from public.stories s
      where s.user_id = target and (s.is_highlight or s.expires_at > now());

    select jsonb_build_object(
        'count', count(*),
        'attendance', round(avg(attendance_score)::numeric, 2),
        'behavior', round(avg(behavior_score)::numeric, 2),
        'teamwork', round(avg(teamwork_score)::numeric, 2),
        'positive', count(*) filter (where behavior_score >= 4)
      )
      into ratings
      from public.ratings where rated_player_id = target;
  end if;

  return jsonb_build_object(
    'card', jsonb_build_object(
      'id', p.id, 'full_name', p.full_name, 'username', p.username,
      'avatar_url', p.avatar_url, 'cover_url', p.cover_url, 'bio', p.bio,
      'skill_level', p.skill_level::text, 'rating', p.rating, 'rating_count', p.rating_count,
      'reliability_score', p.reliability_score, 'created_at', p.created_at,
      'is_private', p.is_private,
      'friend_state', fstate, 'friendship_id', fid,
      'matches_played', played, 'fields_visited', fields_visited,
      'groups_joined', groups_joined, 'groups_created', groups_created
    ),
    'visible', visible,
    'stories', stories,
    'matches', matches,
    'ratings', ratings
  );
end;
$$;

create or replace function public.invite_to_group(gid uuid, player uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare inv uuid;
begin
  if not public.can_manage_group(gid)
     or (select status from public.groups where id = gid) = 'deleted' then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.profiles
                  where id = player and role = 'player' and public.account_is_active(player)) then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if exists (select 1 from public.group_members
              where group_id = gid and player_id = player and status = 'active') then
    raise exception 'already a member' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.group_members where player_id = player and status = 'active') then
    raise exception 'already in a group' using errcode = 'check_violation';
  end if;
  if not public.is_admin() and not public.are_friends(auth.uid(), player) then
    raise exception 'not friends' using errcode = 'check_violation';
  end if;

  insert into public.group_invites (group_id, player_id, invited_by)
    values (gid, player, auth.uid())
    on conflict (group_id, player_id) do update
      set status = 'pending', invited_by = excluded.invited_by, created_at = now(), responded_at = null
    returning id into inv;

  delete from public.notifications where kind = 'group_invite' and ref_id = inv;
  insert into public.notifications (user_id, kind, actor_id, ref_id)
    values (player, 'group_invite', auth.uid(), inv);
  return inv;
end $$;

-- --- the username clock ----------------------------------------------------
-- Stamps the change time on the private row. Callable for yourself, or by an
-- admin or a trusted server connection for anyone; it only ever sets now().
create or replace function public.stamp_username_change(uid uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (uid = auth.uid() or auth.uid() is null or public.is_admin()) then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  update public.profile_private set username_changed_at = now() where id = uid;
end $$;

revoke execute on function public.stamp_username_change(uuid) from public, anon;
grant execute on function public.stamp_username_change(uuid) to authenticated;

-- SECURITY INVOKER on purpose, as for enforce_profile_role(): is_service_role()
-- must see the real caller. A person reads their own private row under RLS.
create or replace function public.enforce_username_clock()
returns trigger
language plpgsql
set search_path = public
as $$
declare last timestamptz;
begin
  -- Trusted server renames (the signup finish step picks the first handle)
  -- neither start nor check the clock.
  if new.username is not distinct from old.username or public.is_service_role() then
    return new;
  end if;
  if not public.is_admin() and old.username is not null then
    select username_changed_at into last from public.profile_private where id = new.id;
    if last is not null and last > now() - interval '15 days' then
      raise exception 'username cooldown' using errcode = 'check_violation';
    end if;
  end if;
  perform public.stamp_username_change(new.id);
  return new;
end $$;

drop trigger if exists profiles_username_clock on profiles;
create trigger profiles_username_clock
  before update of username on profiles
  for each row execute function public.enforce_username_clock();
