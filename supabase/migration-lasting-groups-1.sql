-- ---------------------------------------------------------------------------
-- Groups that last, part 1 of 2: the new enum values. Run this file on its
-- own, then supabase/migration-lasting-groups-2.sql. Postgres will not use a
-- value added in the same transaction, and the Supabase SQL editor runs a
-- script as one transaction, so the two cannot share a file.
-- Idempotent: safe to run again.
-- ---------------------------------------------------------------------------

alter type group_status add value if not exists 'recruiting';
alter type group_status add value if not exists 'closed';
alter type group_status add value if not exists 'deleted';

-- `captain` stays the owner; admins are members the owner promotes.
alter type group_role add value if not exists 'admin';

-- `removed` is someone else taking a member out; `left` is the member's own.
alter type member_status add value if not exists 'left';

alter type application_status add value if not exists 'withdrawn';
