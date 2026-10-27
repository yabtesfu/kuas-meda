-- ---------------------------------------------------------------------------
-- Another player's profile page. Idempotent: run it in the Supabase SQL
-- editor on the live project; schema.sql carries the same block for fresh
-- databases.
--
--   * profiles.is_private: a player's own switch, off by default
--   * are_friends() says whether two players have an accepted friendship
--   * get_player_page() is the only read the page makes: it returns the
--     public card to any signed in active player and the rest (stories,
--     matches, ratings) only when the profile is public, the two are friends
--     or it is the caller's own. Dues, applications, payments, phone and
--     email are never in it.
-- ---------------------------------------------------------------------------

alter table profiles add column if not exists is_private boolean not null default false;

create or replace function public.are_friends(a uuid, b uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and least(f.requester_id, f.addressee_id) = least(a, b)
      and greatest(f.requester_id, f.addressee_id) = greatest(a, b)
  );
$$;
revoke execute on function public.are_friends(uuid, uuid) from public, anon;
grant execute on function public.are_friends(uuid, uuid) to authenticated;

-- A match is attended once its slot date has passed in Addis Ababa and the
-- member was not removed; a cancelled group never happened; a future match
-- only counts while its group is open or full. The same rules as
-- getPlayerStats in lib/data/player.ts.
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
  today date := (now() at time zone 'Africa/Addis_Ababa')::date;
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
    where c.id = auth.uid() and c.role = 'player' and c.account_status = 'active';
  if viewer is null then return null; end if;

  select * into p from public.profiles
    where id = target and role = 'player' and account_status = 'active';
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
    select g.id as group_id, g.title, g.status as group_status,
           f.id as field_id, f.name as field_name, f.sub_city,
           s.date, s.start_time, s.end_time,
           m.status as member_status, m.role_in_group,
           case when m.status = 'removed' then 'removed'
                when s.date < today then 'attended'
                else 'upcoming' end as status
      from public.group_members m
      join public.groups g on g.id = m.group_id
      join public.fields f on f.id = g.field_id
      join public.field_slots s on s.id = g.slot_id
     where m.player_id = target
       and g.status <> 'cancelled'
  ),
  kept as (
    select * from rows
     where status <> 'upcoming' or group_status in ('open', 'full')
  )
  select
    count(*) filter (where status = 'attended'),
    count(distinct field_id) filter (where status <> 'removed'),
    coalesce(jsonb_agg(jsonb_build_object(
      'group_id', group_id, 'title', title,
      'field_id', field_id, 'field_name', field_name, 'sub_city', sub_city,
      'date', date, 'start', start_time, 'end', end_time,
      'status', status, 'captain', role_in_group = 'captain'
    ) order by date desc, start_time desc), '[]'::jsonb)
    into played, fields_visited, matches
    from kept;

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
revoke execute on function public.get_player_page(uuid) from public, anon;
grant execute on function public.get_player_page(uuid) to authenticated;
