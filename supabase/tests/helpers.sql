-- Assertions and identities for the *.test.sql files. A failed assertion
-- raises, so the run stops at the first one and names it.

create schema if not exists test;
grant usage on schema test to anon, authenticated;

create or replace function test.ok(cond boolean, label text) returns void
language plpgsql as $$
begin
  if cond is distinct from true then
    raise exception 'FAIL: %', label;
  end if;
  raise notice 'ok: %', label;
end;
$$;

-- Passes only when `sql` raises with `expected` somewhere in its message.
create or replace function test.fails(sql text, expected text, label text) returns void
language plpgsql as $$
begin
  begin
    execute sql;
  exception when others then
    if position(expected in sqlerrm) > 0 then
      raise notice 'ok: %', label;
      return;
    end if;
    raise exception 'FAIL: % (raised "%", wanted "%")', label, sqlerrm, expected;
  end;
  raise exception 'FAIL: % (did not raise)', label;
end;
$$;

grant execute on all functions in schema test to anon, authenticated;

-- Seeds run as the superuser; the act as helpers switch roles for a block.
create or replace function test.player(name text) returns uuid
language plpgsql as $$
declare id uuid := gen_random_uuid();
begin
  insert into auth.users (id, email) values (id, lower(replace(name, ' ', '.')) || '@test.local');
  insert into public.profiles (id, full_name, username, role, account_status)
    values (id, name, lower(replace(name, ' ', '_')), 'player', 'active');
  return id;
end;
$$;

create or replace function test.operator(name text) returns uuid
language plpgsql as $$
declare id uuid := gen_random_uuid();
begin
  insert into auth.users (id, email) values (id, lower(replace(name, ' ', '.')) || '@test.local');
  insert into public.profiles (id, full_name, username, role, account_status, operator_status)
    values (id, name, lower(replace(name, ' ', '_')), 'field_operator', 'active', 'approved');
  return id;
end;
$$;

create or replace function test.admin(name text) returns uuid
language plpgsql as $$
declare id uuid := gen_random_uuid();
begin
  insert into auth.users (id, email) values (id, lower(replace(name, ' ', '.')) || '@test.local');
  insert into public.profiles (id, full_name, username, role, account_status)
    values (id, name, lower(replace(name, ' ', '_')), 'admin', 'active');
  return id;
end;
$$;
