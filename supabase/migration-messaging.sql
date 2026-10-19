-- ---------------------------------------------------------------------------
-- Friends and messaging. Idempotent: run it in the Supabase SQL editor on the
-- live project; schema.sql carries the same block for fresh databases.
--
-- Who may talk to whom is decided in the database, never in the app:
--   * a direct chat opens only through open_direct_conversation(), which
--     refuses unless the two players are friends, share an active squad, or
--     one has applied to a group the other organizes
--   * a squad chat opens only through open_group_conversation(), for the
--     organizer and active members, and membership follows group_members
--   * every read and write on conversations and messages is gated by
--     conversation membership through RLS
--   * messages are immutable, capped at 2,000 characters, refused from
--     banned accounts and from anyone sending more than 30 in a minute
-- ---------------------------------------------------------------------------

do $$ begin
  create type friendship_status as enum ('pending', 'accepted');
exception when duplicate_object then null; end $$;

do $$ begin
  create type conversation_kind as enum ('direct', 'group');
exception when duplicate_object then null; end $$;

-- --- friendships -----------------------------------------------------------
create table if not exists friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references profiles(id) on delete cascade,
  addressee_id uuid not null references profiles(id) on delete cascade,
  status friendship_status not null default 'pending',
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (requester_id <> addressee_id)
);
-- One row per pair, whichever side asked.
create unique index if not exists friendships_pair_unique
  on friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index if not exists friendships_addressee_idx on friendships(addressee_id, status);

-- --- conversations ---------------------------------------------------------
create table if not exists conversations (
  id uuid primary key default gen_random_uuid(),
  kind conversation_kind not null,
  group_id uuid unique references groups(id) on delete cascade,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  check ((kind = 'group') = (group_id is not null))
);

create table if not exists conversation_members (
  conversation_id uuid not null references conversations(id) on delete cascade,
  player_id uuid not null references profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  last_read_at timestamptz not null default now(),
  primary key (conversation_id, player_id)
);
create index if not exists conversation_members_player_idx on conversation_members(player_id);

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations(id) on delete cascade,
  sender_id uuid not null references profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists messages_conversation_idx on messages(conversation_id, created_at);

-- --- helpers ---------------------------------------------------------------
create or replace function public.is_conversation_member(cid uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.conversation_members
    where conversation_id = cid and player_id = auth.uid()
  );
$$;

-- Friends, squad mates, or an applicant and the organizer they applied to.
create or replace function public.can_message(other uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select auth.uid() is not null and other <> auth.uid() and (
    exists (
      select 1 from public.friendships f
      where f.status = 'accepted'
        and ((f.requester_id = auth.uid() and f.addressee_id = other)
          or (f.addressee_id = auth.uid() and f.requester_id = other))
    )
    or exists (
      select 1 from public.group_members a
      join public.group_members b on a.group_id = b.group_id
      where a.player_id = auth.uid() and a.status = 'active'
        and b.player_id = other and b.status = 'active'
    )
    or exists (
      select 1 from public.group_applications ap
      join public.groups g on g.id = ap.group_id
      where ap.status in ('pending', 'accepted')
        and ((ap.player_id = auth.uid() and g.created_by = other)
          or (ap.player_id = other and g.created_by = auth.uid()))
    )
    or exists (
      select 1 from public.group_members m
      join public.groups g on g.id = m.group_id
      where m.status = 'active'
        and ((m.player_id = auth.uid() and g.created_by = other)
          or (m.player_id = other and g.created_by = auth.uid()))
    )
  );
$$;

-- Finds or creates the one direct conversation between the caller and another
-- player. The only way a direct conversation comes to exist.
create or replace function public.open_direct_conversation(other uuid)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
  cid uuid;
begin
  if me is null then raise exception 'not signed in'; end if;
  if public.is_banned() then raise exception 'account banned'; end if;
  if (select role from public.profiles where id = other) <> 'player' then
    raise exception 'not a player';
  end if;
  if not public.can_message(other) then
    raise exception 'You can message friends, squad mates and organizers you applied to.';
  end if;

  select c.id into cid
  from public.conversations c
  join public.conversation_members a on a.conversation_id = c.id and a.player_id = me
  join public.conversation_members b on b.conversation_id = c.id and b.player_id = other
  where c.kind = 'direct'
  limit 1;
  if cid is not null then return cid; end if;

  insert into public.conversations (kind, created_by) values ('direct', me) returning id into cid;
  insert into public.conversation_members (conversation_id, player_id) values (cid, me), (cid, other);
  return cid;
end;
$$;

-- Finds or creates the squad chat of a group the caller organizes or plays in.
create or replace function public.open_group_conversation(gid uuid)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
  cid uuid;
  owner uuid;
begin
  if me is null then raise exception 'not signed in'; end if;
  if public.is_banned() then raise exception 'account banned'; end if;
  select created_by into owner from public.groups where id = gid;
  if owner is null then raise exception 'no such group'; end if;
  if owner <> me and not exists (
    select 1 from public.group_members where group_id = gid and player_id = me and status = 'active'
  ) then
    raise exception 'Only the squad can open its chat.';
  end if;

  select id into cid from public.conversations where group_id = gid;
  if cid is null then
    insert into public.conversations (kind, group_id, created_by) values ('group', gid, me) returning id into cid;
  end if;
  insert into public.conversation_members (conversation_id, player_id)
    select cid, p from (
      select owner as p
      union
      select player_id from public.group_members where group_id = gid and status = 'active'
    ) s
  on conflict do nothing;
  return cid;
end;
$$;

-- Squad chat membership follows the squad: accepted players join, removed
-- players leave, and the organizer always stays.
create or replace function public.sync_group_chat_member()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  cid uuid;
begin
  select id into cid from public.conversations where group_id = new.group_id;
  if cid is null then return new; end if;
  if new.status = 'active' then
    insert into public.conversation_members (conversation_id, player_id)
      values (cid, new.player_id) on conflict do nothing;
  elsif not exists (select 1 from public.groups where id = new.group_id and created_by = new.player_id) then
    delete from public.conversation_members where conversation_id = cid and player_id = new.player_id;
  end if;
  return new;
end;
$$;
drop trigger if exists group_members_sync_chat on group_members;
create trigger group_members_sync_chat
  after insert or update of status on group_members
  for each row execute function public.sync_group_chat_member();

-- A message bumps its conversation, and a sender gets 30 a minute.
create or replace function public.before_message_insert()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if (select count(*) from public.messages
      where sender_id = new.sender_id and created_at > now() - interval '1 minute') >= 30 then
    raise exception 'Slow down: 30 messages a minute.';
  end if;
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  update public.conversation_members set last_read_at = new.created_at
    where conversation_id = new.conversation_id and player_id = new.sender_id;
  return new;
end;
$$;
drop trigger if exists messages_before_insert on messages;
create trigger messages_before_insert
  before insert on messages
  for each row execute function public.before_message_insert();

-- --- row level security ----------------------------------------------------
alter table friendships enable row level security;
alter table conversations enable row level security;
alter table conversation_members enable row level security;
alter table messages enable row level security;

drop policy if exists "friendships: own rows" on friendships;
create policy "friendships: own rows" on friendships
  for select using (auth.uid() in (requester_id, addressee_id));
drop policy if exists "friendships: player asks" on friendships;
create policy "friendships: player asks" on friendships
  for insert with check (
    auth.uid() = requester_id
    and status = 'pending'
    and public.current_user_role() = 'player'
    and not public.is_banned()
    and exists (select 1 from profiles p where p.id = addressee_id and p.role = 'player')
  );
drop policy if exists "friendships: addressee accepts" on friendships;
create policy "friendships: addressee accepts" on friendships
  for update using (auth.uid() = addressee_id and status = 'pending')
  with check (auth.uid() = addressee_id and status = 'accepted');
drop policy if exists "friendships: either side ends it" on friendships;
create policy "friendships: either side ends it" on friendships
  for delete using (auth.uid() in (requester_id, addressee_id));

drop policy if exists "conversations: members read" on conversations;
create policy "conversations: members read" on conversations
  for select using (public.is_conversation_member(id));

drop policy if exists "conversation members: members read" on conversation_members;
create policy "conversation members: members read" on conversation_members
  for select using (public.is_conversation_member(conversation_id));
drop policy if exists "conversation members: own read marker" on conversation_members;
create policy "conversation members: own read marker" on conversation_members
  for update using (auth.uid() = player_id) with check (auth.uid() = player_id);

drop policy if exists "messages: members read" on messages;
create policy "messages: members read" on messages
  for select using (public.is_conversation_member(conversation_id));
drop policy if exists "messages: members write" on messages;
create policy "messages: members write" on messages
  for insert with check (
    auth.uid() = sender_id
    and public.is_conversation_member(conversation_id)
    and public.current_user_role() = 'player'
    and not public.is_banned()
  );

-- Realtime delivers new messages to the browser; RLS filters them per reader.
do $$ begin
  alter publication supabase_realtime add table messages;
exception when duplicate_object then null; end $$;
