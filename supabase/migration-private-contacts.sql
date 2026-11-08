-- ===========================================================================
-- Kuas Meda: phone numbers and friendships stay private (2026-11-08)
-- ---------------------------------------------------------------------------
-- profiles is readable by every signed in user, so a phone number kept there
-- was readable by everyone. It moves to profile_contacts, which the database
-- shows only to the person, platform admins, their friends, and the owner and
-- admins of a group they play in. An operator's number is never shown to a
-- player: bookings go through Kuas Meda, not around it.
--
-- are_friends() is no longer callable by players, so nobody can ask whether
-- two other people are friends; platform admins may read friendships.
--
-- Run after the code that reads profile_contacts is deployed. Idempotent:
-- safe to run again.
-- ===========================================================================

create table if not exists profile_contacts (
  id uuid primary key references profiles(id) on delete cascade,
  phone_number text not null default '',
  updated_at timestamptz not null default now()
);

alter table profile_contacts enable row level security;
grant select, insert, update on profile_contacts to authenticated;

-- Carry the numbers over once, then drop the public column.
do $$
begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'profiles' and column_name = 'phone_number') then
    insert into public.profile_contacts (id, phone_number)
    select id, btrim(phone_number) from public.profiles
     where coalesce(btrim(phone_number), '') <> ''
    on conflict (id) do nothing;
    alter table public.profiles drop column phone_number;
  end if;
end $$;

-- Who may read a phone number. Operators and admins are not players, so a
-- player never reaches an operator's number through the friend or group rule.
create or replace function public.can_see_phone(target uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and (
    auth.uid() = target
    or public.is_admin()
    or (
      not public.is_banned()
      and exists (select 1 from public.profiles t where t.id = target and t.role = 'player')
      and exists (select 1 from public.profiles v where v.id = auth.uid() and v.role = 'player')
      and (
        public.are_friends(auth.uid(), target)
        or exists (
          select 1
            from public.group_members them
            join public.group_members me on me.group_id = them.group_id
           where them.player_id = target and them.status = 'active'
             and me.player_id = auth.uid() and me.status = 'active'
             and me.role_in_group in ('captain', 'admin')
        )
      )
    )
  );
$$;

revoke execute on function public.can_see_phone(uuid) from public, anon;
grant execute on function public.can_see_phone(uuid) to authenticated;

drop policy if exists "contacts: read when allowed" on profile_contacts;
create policy "contacts: read when allowed" on profile_contacts
  for select using (public.can_see_phone(id));

drop policy if exists "contacts: own or admin writes" on profile_contacts;
create policy "contacts: own or admin writes" on profile_contacts
  for insert with check (id = auth.uid() or public.is_admin());

drop policy if exists "contacts: own or admin updates" on profile_contacts;
create policy "contacts: own or admin updates" on profile_contacts
  for update using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- Only the database's own functions ask whether two people are friends.
revoke execute on function public.are_friends(uuid, uuid) from public, anon, authenticated;

drop policy if exists "friendships: admin reads" on friendships;
create policy "friendships: admin reads" on friendships
  for select using (public.is_admin());
