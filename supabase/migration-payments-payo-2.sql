-- ===========================================================================
-- Payments for Payo, file 2 of 2. Run supabase/migration-payments-payo-1.sql
-- first.
--
-- A payment is now one obligation (a booking or a monthly due) and each
-- provider checkout is an attempt under it, so a player who retries still has
-- one payment. Statuses are the app's own (created, pending, under_review,
-- paid, failed, expired, cancelled, refunded, partially_refunded); each
-- provider adapter maps its states onto them. Payo sends money to one
-- merchant account and has no refund API, so refunds are recorded by an admin
-- in payment_refunds, and a field takes online payment when its operator has
-- agreed how they are paid out (operator_payout_accounts, provider payo or
-- chapa).
--
-- A slot being paid for is held: its booking is 'held' and the slot reads
-- booked, so nobody else sees it open and the operator cannot approve it. A
-- receipt waiting for Payo's human review keeps the hold for up to 24 hours.
--
-- Signed in users (operators and admins included) cannot change a booking's
-- or a due's payment state while a payment is open, nor once money arrived
-- online, nor set a booking refunded; only the functions below do that.
-- Idempotent: safe to run again.
-- ===========================================================================

do $$
begin
  if not exists (select 1 from pg_enum e join pg_type t on t.oid = e.enumtypid
                  where t.typname = 'booking_status' and e.enumlabel = 'held') then
    raise exception 'run supabase/migration-payments-payo-1.sql first';
  end if;
  -- bookings_transition is what keeps a held booking from being approved.
  if to_regprocedure('public.bookings_transition()') is null then
    raise exception 'run supabase/migration-operator-bookings.sql first';
  end if;
end $$;

-- --- The old one row per attempt table goes, while it is still empty -------
do $$
begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'payments' and column_name = 'tx_ref') then
    if exists (select 1 from public.payments) then
      raise exception 'payments still holds rows in the old shape; move them by hand before running this file';
    end if;
    drop table public.payments cascade;
  end if;
end $$;

drop function if exists public.start_slot_payment(uuid);
drop function if exists public.start_due_payment(uuid);
drop function if exists public.payment_opened(text, text, text);
drop function if exists public.settle_payment(text, text, bigint, text, text, text, bigint);
drop function if exists public.refund_settled(text, boolean, text);
drop function if exists public.log_payment_event(text, text, text, boolean, jsonb);

-- --- Tables ------------------------------------------------------------------
create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  -- Money history outlives the account, the booking and the due.
  payer_id uuid references profiles(id) on delete set null,
  booking_id uuid references bookings(id) on delete set null,
  due_id uuid references group_dues(id) on delete set null,
  field_id uuid references fields(id) on delete set null,
  amount_santim bigint not null check (amount_santim > 0),
  currency text not null default 'ETB' check (currency = 'ETB'),
  status text not null default 'created' check (status in
    ('created', 'pending', 'under_review', 'paid', 'failed', 'expired', 'cancelled', 'refunded', 'partially_refunded')),
  description text not null default '',
  paid_santim bigint,
  method text,
  -- True once this payment marked its booking or due paid.
  applied boolean not null default false,
  -- Money owed back to the payer (cancelled after paying, wrong amount, paid
  -- twice, paid after the hold ended). Refunds recorded against it are in
  -- payment_refunds.
  refund_due_santim bigint not null default 0 check (refund_due_santim >= 0),
  failure_reason text,
  metadata jsonb not null default '{}'::jsonb,
  expires_at timestamptz not null,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(booking_id, due_id) <= 1)
);
create index if not exists payments_payer_idx on payments (payer_id);
create index if not exists payments_field_idx on payments (field_id);
create index if not exists payments_booking_idx on payments (booking_id);
create index if not exists payments_due_idx on payments (due_id);
create index if not exists payments_updated_idx on payments (updated_at desc);
create index if not exists payments_open_expiry_idx on payments (expires_at)
  where status in ('created', 'pending', 'under_review');
create unique index if not exists payments_one_open_per_booking
  on payments (booking_id) where status in ('created', 'pending', 'under_review');
create unique index if not exists payments_one_open_per_due
  on payments (due_id) where status in ('created', 'pending', 'under_review');

create table if not exists payment_attempts (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references payments(id) on delete cascade,
  provider text not null check (provider in ('payo', 'chapa')),
  -- Kuas Meda's own reference, sent to the provider (Chapa's tx_ref).
  reference text not null unique default ('km_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 20)),
  provider_order_id text,
  status text not null default 'created' check (status in
    ('created', 'pending', 'under_review', 'paid', 'failed', 'expired', 'cancelled')),
  checkout_url text,
  expires_at timestamptz,
  raw_response jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_order_id)
);
create index if not exists payment_attempts_payment_idx on payment_attempts (payment_id);
create unique index if not exists payment_attempts_one_open
  on payment_attempts (payment_id) where status in ('created', 'pending', 'under_review');

create table if not exists payment_refunds (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references payments(id) on delete restrict,
  amount_santim bigint not null check (amount_santim > 0),
  reason text not null check (length(btrim(reason)) >= 3),
  -- The bank transfer's own reference, so the payer can find it.
  reference text not null default '',
  recorded_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists payment_refunds_payment_idx on payment_refunds (payment_id);

-- payment_events keeps every verified provider body; a retried webhook finds
-- its first copy through dedupe_key and is processed once.
do $$
begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'payment_events' and column_name = 'tx_ref') then
    alter table public.payment_events rename column tx_ref to reference;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'payment_events_payment_id_fkey') then
    alter table public.payment_events
      add constraint payment_events_payment_id_fkey foreign key (payment_id) references public.payments(id) on delete set null;
  end if;
end $$;
alter table payment_events add column if not exists attempt_id uuid references payment_attempts(id) on delete set null;
alter table payment_events add column if not exists provider_event_id text;
alter table payment_events add column if not exists provider_order_id text;
alter table payment_events add column if not exists dedupe_key text;
alter table payment_events add column if not exists processed_at timestamptz;
alter table payment_events add column if not exists processing_error text;
create unique index if not exists payment_events_dedupe on payment_events (provider, dedupe_key)
  where dedupe_key is not null;
create index if not exists payment_events_order_idx on payment_events (provider, provider_order_id);

-- A payout account now says how an operator is paid out: through a Chapa
-- subaccount at payment time, or by Kuas Meda from the Payo merchant account.
alter table operator_payout_accounts alter column subaccount_id drop not null;
alter table operator_payout_accounts alter column provider set default 'payo';
alter table operator_payout_accounts drop constraint if exists operator_payout_accounts_provider_check;
alter table operator_payout_accounts add constraint operator_payout_accounts_provider_check
  check (provider in ('payo', 'chapa'));
alter table operator_payout_accounts drop constraint if exists operator_payout_accounts_chapa_subaccount;
alter table operator_payout_accounts add constraint operator_payout_accounts_chapa_subaccount
  check (provider <> 'chapa' or subaccount_id is not null);

-- A held booking keeps its slot like a request does.
drop index if exists bookings_one_live_per_slot;
create unique index bookings_one_live_per_slot
  on bookings (slot_id) where status in ('held', 'pending', 'approved');

-- --- Access ------------------------------------------------------------------
alter table payments enable row level security;
alter table payment_attempts enable row level security;
alter table payment_refunds enable row level security;

revoke all on payments, payment_attempts, payment_refunds from anon, authenticated;
grant select on payments, payment_attempts, payment_refunds to authenticated;

drop policy if exists "payments: payer, field operator or admin" on payments;
create policy "payments: payer, field operator or admin" on payments
  for select using (payer_id = auth.uid() or public.operates_field(field_id) or public.is_admin());

-- Checkout links and provider bodies stay with the payer and admins.
drop policy if exists "payment attempts: payer or admin" on payment_attempts;
create policy "payment attempts: payer or admin" on payment_attempts
  for select using (
    public.is_admin()
    or exists (select 1 from public.payments p where p.id = payment_attempts.payment_id and p.payer_id = auth.uid())
  );

drop policy if exists "payment refunds: payer, field operator or admin" on payment_refunds;
create policy "payment refunds: payer, field operator or admin" on payment_refunds
  for select using (
    public.is_admin()
    or exists (select 1 from public.payments p where p.id = payment_refunds.payment_id
                and (p.payer_id = auth.uid() or public.operates_field(p.field_id)))
  );

-- --- Transitions -------------------------------------------------------------
create or replace function public.payment_transition_ok(old_status text, new_status text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select old_status = new_status or (old_status, new_status) in (
    ('created', 'pending'), ('created', 'under_review'), ('created', 'paid'),
    ('created', 'failed'), ('created', 'expired'), ('created', 'cancelled'),
    ('pending', 'under_review'), ('pending', 'paid'), ('pending', 'failed'),
    ('pending', 'expired'), ('pending', 'cancelled'),
    ('under_review', 'paid'), ('under_review', 'failed'), ('under_review', 'expired'),
    -- Money can still arrive after we gave up; it is then owed back.
    ('failed', 'paid'), ('expired', 'paid'), ('expired', 'failed'), ('cancelled', 'paid'),
    ('paid', 'partially_refunded'), ('paid', 'refunded'), ('partially_refunded', 'refunded')
  );
$$;

create or replace function public.enforce_payment_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'created' then
      raise exception 'payments start as created' using errcode = 'check_violation';
    end if;
    if num_nonnulls(new.booking_id, new.due_id) <> 1 then
      raise exception 'a payment pays one booking or one due' using errcode = 'check_violation';
    end if;
    return new;
  end if;
  if new.amount_santim is distinct from old.amount_santim or new.currency is distinct from old.currency
     or new.payer_id is distinct from old.payer_id or new.field_id is distinct from old.field_id
     or (new.booking_id is distinct from old.booking_id and new.booking_id is not null)
     or (new.due_id is distinct from old.due_id and new.due_id is not null)
     or new.created_at is distinct from old.created_at then
    raise exception 'payment is fixed' using errcode = 'check_violation';
  end if;
  if not public.payment_transition_ok(old.status, new.status) then
    raise exception 'illegal payment transition: % to %', old.status, new.status using errcode = 'check_violation';
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists payments_transition on payments;
create trigger payments_transition
  before insert or update on payments
  for each row execute function public.enforce_payment_transition();

create or replace function public.enforce_attempt_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'created' then
      raise exception 'attempts start as created' using errcode = 'check_violation';
    end if;
    return new;
  end if;
  if new.payment_id is distinct from old.payment_id or new.provider is distinct from old.provider
     or new.reference is distinct from old.reference or new.created_at is distinct from old.created_at
     or (old.provider_order_id is not null and new.provider_order_id is distinct from old.provider_order_id) then
    raise exception 'attempt is fixed' using errcode = 'check_violation';
  end if;
  if not (public.payment_transition_ok(old.status, new.status) or (old.status, new.status) = ('expired', 'under_review')) then
    raise exception 'illegal attempt transition: % to %', old.status, new.status using errcode = 'check_violation';
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists payment_attempts_transition on payment_attempts;
create trigger payment_attempts_transition
  before insert or update on payment_attempts
  for each row execute function public.enforce_attempt_transition();

-- --- What a signed in user may change on a booking or a due ------------------
-- The functions in this file run as their owner and pass; a signed in user,
-- operator and admin alike, goes through these checks.
create or replace function public.guard_paid_online()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if tg_table_name = 'bookings' then
    if new.field_id is distinct from old.field_id or new.slot_id is distinct from old.slot_id
       or new.booked_by is distinct from old.booked_by or new.group_id is distinct from old.group_id
       or new.created_at is distinct from old.created_at then
      raise exception 'booking is fixed' using errcode = 'check_violation';
    end if;
    -- Status steps, held included, are bookings_transition's
    -- (supabase/migration-operator-bookings.sql).
    if new.payment_status is distinct from old.payment_status then
      if new.payment_status = 'refunded' then
        raise exception 'refunds are recorded' using errcode = 'check_violation';
      end if;
      if exists (select 1 from public.payments p where p.booking_id = old.id
                  and (p.status in ('created', 'pending', 'under_review')
                       or (p.applied and p.status in ('paid', 'partially_refunded')))) then
        raise exception 'paid online' using errcode = 'check_violation';
      end if;
    end if;
  elsif (new.status is distinct from old.status or new.amount is distinct from old.amount)
        and exists (select 1 from public.payments p where p.due_id = old.id
                     and (p.status in ('created', 'pending', 'under_review')
                          or (p.applied and p.status in ('paid', 'partially_refunded')))) then
    raise exception 'paid online' using errcode = 'check_violation';
  end if;
  return new;
end $$;

drop trigger if exists bookings_paid_online on bookings;
create trigger bookings_paid_online
  before update on bookings
  for each row execute function public.guard_paid_online();

-- A booking a signed in user writes starts as an unpaid request; only the
-- field's operator may enter one already approved. Holds and payments come
-- from the functions below.
create or replace function public.guard_new_booking()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if new.status = 'held' or new.payment_status not in ('unpaid')
     or (new.status <> 'pending' and not (new.status = 'approved' and public.operates_field(new.field_id))) then
    raise exception 'a new booking starts as an unpaid request' using errcode = 'check_violation';
  end if;
  return new;
end $$;

drop trigger if exists bookings_new_guard on bookings;
create trigger bookings_new_guard
  before insert on bookings
  for each row execute function public.guard_new_booking();
drop trigger if exists group_dues_paid_online on group_dues;
create trigger group_dues_paid_online
  before update of status, amount on group_dues
  for each row execute function public.guard_paid_online();

-- A cancelled booking that was paid online is owed its money back, whoever
-- cancelled it.
create or replace function public.refund_on_cancel()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    update public.payments
       set refund_due_santim = paid_santim, failure_reason = 'Booking cancelled'
     where booking_id = new.id and applied and status = 'paid' and refund_due_santim = 0;
  end if;
  return new;
end $$;

drop trigger if exists bookings_refund_on_cancel on bookings;
create trigger bookings_refund_on_cancel
  after update of status on bookings
  for each row execute function public.refund_on_cancel();

-- --- The player's side ---------------------------------------------------------
-- Holds the slot with a 'held' booking for 15 minutes (Payo's link lasts
-- about 10) and opens the payment. Asking again returns the open payment.
create or replace function public.start_slot_payment(slot uuid)
returns table (payment_id uuid, amount_santim bigint, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  s record;
  b uuid;
begin
  if me is null or public.current_user_role() <> 'player' or public.is_banned() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;

  return query
    select p.id, p.amount_santim, p.expires_at
      from public.payments p join public.bookings bk on bk.id = p.booking_id
     where bk.slot_id = slot and bk.booked_by = me and bk.status = 'held'
       and p.status in ('created', 'pending', 'under_review') and p.expires_at > now();
  if found then return; end if;

  select fs.*, f.status as field_status, f.operator_id, f.name as field_name into s
    from public.field_slots fs join public.fields f on f.id = fs.field_id
   where fs.id = slot for update of fs;
  if not found or s.status <> 'available' or s.field_status::text <> 'available' then
    raise exception 'slot not available' using errcode = 'check_violation';
  end if;
  if public.slot_started(slot) then
    raise exception 'slot in the past' using errcode = 'check_violation';
  end if;
  if s.price <= 0 then
    raise exception 'nothing to pay' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.operator_payout_accounts a where a.operator_id = s.operator_id and a.active) then
    raise exception 'online payment unavailable' using errcode = 'check_violation';
  end if;

  begin
    insert into public.bookings (field_id, slot_id, booked_by, status, payment_status)
      values (s.field_id, slot, me, 'held', 'unpaid')
      returning id into b;
  exception when unique_violation then
    raise exception 'slot not available' using errcode = 'check_violation';
  end;
  update public.field_slots set status = 'booked' where id = slot;

  return query
    insert into public.payments (payer_id, booking_id, field_id, amount_santim, description, expires_at)
      values (me, b, s.field_id, round(s.price * 100)::bigint,
              format('%s, %s %s', s.field_name, to_char(s.date, 'Dy DD Mon'), to_char(s.start_time, 'HH24:MI')),
              now() + interval '15 minutes')
      returning payments.id, payments.amount_santim, payments.expires_at;
end $$;

create or replace function public.start_due_payment(due uuid)
returns table (payment_id uuid, amount_santim bigint, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  d record;
begin
  select gd.*, f.operator_id, g.title as group_title into d
    from public.group_dues gd
    join public.fields f on f.id = gd.field_id
    left join public.groups g on g.id = gd.group_id
   where gd.id = due for update of gd;
  if me is null or not found or d.player_id <> me or public.is_banned() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if d.status <> 'unpaid' or d.amount <= 0 then
    raise exception 'nothing to pay' using errcode = 'check_violation';
  end if;

  return query
    select p.id, p.amount_santim, p.expires_at
      from public.payments p
     where p.due_id = due and p.status in ('created', 'pending', 'under_review') and p.expires_at > now();
  if found then return; end if;

  if not exists (select 1 from public.operator_payout_accounts a where a.operator_id = d.operator_id and a.active) then
    raise exception 'online payment unavailable' using errcode = 'check_violation';
  end if;
  -- An open payment past its time gives way to a new one.
  update public.payments set status = 'expired'
   where due_id = due and status in ('created', 'pending', 'under_review');
  update public.payment_attempts a set status = 'expired'
    from public.payments p
   where a.payment_id = p.id and p.due_id = due and a.status in ('created', 'pending', 'under_review');

  return query
    insert into public.payments (payer_id, due_id, field_id, amount_santim, description, expires_at)
      values (me, due, d.field_id, round(d.amount * 100)::bigint,
              format('Dues, %s, %s', coalesce(d.group_title, 'group'), to_char(d.period_month, 'Mon YYYY')),
              now() + interval '15 minutes')
      returning payments.id, payments.amount_santim, payments.expires_at;
end $$;

-- The payer gives up before paying; the slot is let go at once. A receipt
-- already under review cannot be withdrawn.
create or replace function public.cancel_payment(payment uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare p public.payments;
begin
  select * into p from public.payments where id = payment for update;
  if not found or p.payer_id is distinct from auth.uid() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if p.status not in ('created', 'pending') then
    raise exception 'payment cannot be cancelled' using errcode = 'check_violation';
  end if;
  update public.payments set status = 'cancelled' where id = p.id;
  update public.payment_attempts set status = 'cancelled'
   where payment_id = p.id and status in ('created', 'pending');
  perform public.release_payment_hold(p.booking_id);
end $$;

-- Whether a field's page offers Pay and book. The payout account itself
-- stays private to its operator and admins.
create or replace function public.takes_online_payment(fid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.fields f
      join public.operator_payout_accounts a on a.operator_id = f.operator_id and a.active
     where f.id = fid
  );
$$;

-- --- The server's side (service role only) -------------------------------------
create or replace function public.release_payment_hold(p_booking uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Cancelling frees the slot through after_booking_status.
  update public.bookings set status = 'cancelled'
   where id = p_booking and status = 'held';
end $$;

-- An attempt for the provider, made before calling it. An open attempt with
-- the same provider is returned rather than a second order being created.
create or replace function public.open_payment_attempt(p_payment uuid, p_provider text)
returns table (attempt_id uuid, reference text, checkout_url text)
language plpgsql
security definer
set search_path = ''
as $$
declare p public.payments;
begin
  select * into p from public.payments where id = p_payment for update;
  if not found or p.status not in ('created', 'pending') or p.expires_at <= now() then
    raise exception 'payment closed' using errcode = 'check_violation';
  end if;

  return query
    select a.id, a.reference, a.checkout_url from public.payment_attempts a
     where a.payment_id = p.id and a.provider = p_provider and a.status in ('created', 'pending')
       and (a.expires_at is null or a.expires_at > now());
  if found then return; end if;

  update public.payment_attempts set status = 'expired'
   where payment_id = p.id and status in ('created', 'pending');
  return query
    insert into public.payment_attempts (payment_id, provider) values (p.id, p_provider)
      returning payment_attempts.id, payment_attempts.reference, payment_attempts.checkout_url;
end $$;

create or replace function public.attempt_opened(
  p_attempt uuid, p_provider_order_id text, p_checkout_url text, p_expires_at timestamptz, p_raw jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare a public.payment_attempts;
begin
  select * into a from public.payment_attempts where id = p_attempt for update;
  if not found or a.status <> 'created' then
    return;
  end if;
  update public.payment_attempts
     set status = 'pending', provider_order_id = p_provider_order_id, checkout_url = p_checkout_url,
         expires_at = p_expires_at, raw_response = coalesce(p_raw, '{}'::jsonb)
   where id = a.id;
  update public.payments set status = 'pending' where id = a.payment_id and status = 'created';
end $$;

-- The provider refused to open a checkout. The payment stays open, so the
-- player can try again while the hold lasts.
create or replace function public.attempt_failed(p_attempt uuid, p_reason text, p_raw jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.payment_attempts
     set status = 'failed', raw_response = coalesce(p_raw, '{}'::jsonb)
   where id = p_attempt and status = 'created';
  update public.payments set failure_reason = p_reason
   where id = (select payment_id from public.payment_attempts where id = p_attempt);
end $$;

-- Applies one provider result that the caller has already authenticated (a
-- webhook with a valid signature, or the provider's own lookup). p_result is
-- the app's status: pending, under_review, paid, failed, expired, cancelled.
-- Returns 'refund_due' when the money has to go back, else 'none'.
create or replace function public.apply_payment_result(
  p_provider text, p_provider_order_id text, p_reference text, p_result text,
  p_paid_santim bigint, p_currency text, p_method text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.payment_attempts;
  p public.payments;
  owe text;
begin
  select * into a from public.payment_attempts
   where provider = p_provider
     and ((p_provider_order_id is not null and provider_order_id = p_provider_order_id)
          or (p_reference is not null and reference = p_reference))
   for update;
  if not found then
    raise exception 'unknown payment' using errcode = 'no_data_found';
  end if;
  select * into p from public.payments where id = a.payment_id for update;

  if p_result = 'pending' then
    update public.payment_attempts set status = 'pending' where id = a.id and status = 'created';
    update public.payments set status = 'pending' where id = p.id and status = 'created';
    return 'none';
  end if;

  if p_result = 'under_review' then
    update public.payment_attempts set status = 'under_review'
     where id = a.id and status in ('created', 'pending', 'expired');
    if p.status in ('created', 'pending') then
      update public.payments
         set status = 'under_review', expires_at = greatest(expires_at, now() + interval '24 hours')
       where id = p.id;
    end if;
    return 'none';
  end if;

  if p_result in ('failed', 'expired', 'cancelled') then
    update public.payment_attempts set status = p_result
     where id = a.id and status in ('created', 'pending', 'under_review');
    -- A rejected receipt ends the payment. A link that lapsed or was closed
    -- leaves it open until its own time runs out, so the player can retry.
    if p_result = 'failed' and p.status in ('created', 'pending', 'under_review') then
      update public.payments set status = 'failed', failure_reason = 'The provider could not verify the payment'
       where id = p.id;
      perform public.release_payment_hold(p.booking_id);
    end if;
    return 'none';
  end if;

  if p_result <> 'paid' then
    raise exception 'unknown result %', p_result using errcode = 'check_violation';
  end if;

  -- The same answer again changes nothing.
  if a.status = 'paid' then
    return 'none';
  end if;
  update public.payment_attempts set status = 'paid' where id = a.id;

  if p.status in ('paid', 'partially_refunded', 'refunded') then
    update public.payments
       set refund_due_santim = refund_due_santim + coalesce(p_paid_santim, 0),
           failure_reason = 'Paid twice'
     where id = p.id;
    return 'refund_due';
  end if;

  update public.payments
     set status = 'paid', paid_santim = p_paid_santim, method = p_method, paid_at = now()
   where id = p.id;

  owe := case
    when p_paid_santim is distinct from p.amount_santim or upper(coalesce(p_currency, '')) <> 'ETB' then
      format('Paid %s %s, expected %s ETB', coalesce(p_paid_santim::numeric / 100, 0), coalesce(p_currency, '?'), p.amount_santim::numeric / 100)
    when p.status in ('failed', 'expired', 'cancelled') then 'Paid after the hold ended'
  end;

  if owe is null and p.booking_id is not null then
    update public.bookings set status = 'pending', payment_status = 'paid'
     where id = p.booking_id and status = 'held';
    if not found then owe := 'Booking no longer held'; end if;
  elsif owe is null and p.due_id is not null then
    update public.group_dues
       set status = 'paid', marked_by = p.payer_id, marked_at = now(), note = 'Paid online'
     where id = p.due_id and status = 'unpaid';
    if not found then owe := 'Due already settled'; end if;
  elsif owe is null then
    owe := 'Nothing left to pay for';
  end if;

  if owe is not null then
    update public.payments set refund_due_santim = coalesce(p_paid_santim, 0), failure_reason = owe where id = p.id;
    return 'refund_due';
  end if;
  update public.payments set applied = true where id = p.id;
  return 'none';
end $$;

-- The backstop: a payment still open past its time ends and lets its slot go.
create or replace function public.expire_stale_payments()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  p record;
  n integer := 0;
begin
  for p in
    select id, booking_id from public.payments
     where status in ('created', 'pending', 'under_review') and expires_at < now()
     for update skip locked
  loop
    update public.payments set status = 'expired' where id = p.id;
    update public.payment_attempts set status = 'expired'
     where payment_id = p.id and status in ('created', 'pending', 'under_review');
    perform public.release_payment_hold(p.booking_id);
    n := n + 1;
  end loop;
  return n;
end $$;

-- Stores one verified provider body. A webhook sent again returns its first
-- copy, with processed true once it was applied.
create or replace function public.record_payment_event(
  p_provider text, p_kind text, p_provider_event_id text, p_provider_order_id text,
  p_reference text, p_signature_ok boolean, p_body jsonb)
returns table (event_id bigint, processed boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  dkey text := case when p_kind = 'webhook'
                   then coalesce(p_provider_event_id, md5(coalesce(p_body, '{}'::jsonb)::text)) end;
  a public.payment_attempts;
  id_ bigint;
begin
  select * into a from public.payment_attempts
   where provider = p_provider
     and ((p_provider_order_id is not null and provider_order_id = p_provider_order_id)
          or (p_reference is not null and reference = p_reference));

  insert into public.payment_events
    (payment_id, attempt_id, provider, reference, provider_event_id, provider_order_id,
     kind, signature_ok, body, dedupe_key)
  values (a.payment_id, a.id, p_provider, coalesce(p_reference, a.reference), p_provider_event_id,
          coalesce(p_provider_order_id, a.provider_order_id), p_kind, p_signature_ok,
          coalesce(p_body, '{}'::jsonb), dkey)
  on conflict (provider, dedupe_key) where dedupe_key is not null do nothing
  returning id into id_;

  if id_ is not null then
    return query select id_, false;
  else
    return query select e.id, e.processed_at is not null from public.payment_events e
                  where e.provider = p_provider and e.dedupe_key = dkey;
  end if;
end $$;

create or replace function public.finish_payment_event(p_event bigint, p_error text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.payment_events
     set processed_at = case when p_error is null then now() end, processing_error = p_error
   where id = p_event;
$$;

create or replace function public.record_reconciliation(
  p_checked integer, p_drifted integer, p_remaining integer, p_details jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.payment_reconciliations (checked, drifted, remaining, details)
    values (p_checked, p_drifted, p_remaining, coalesce(p_details, '[]'::jsonb));
$$;

-- --- The admin's side -----------------------------------------------------------
-- Records money sent back by hand (Payo has no refund API). A full refund of
-- a booking payment marks the booking refunded.
create or replace function public.record_refund(
  p_payment uuid, p_amount_santim bigint, p_reason text, p_reference text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.payments;
  total bigint;
  next_status text;
begin
  if not public.is_admin() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  select * into p from public.payments where id = p_payment for update;
  if not found or p.status not in ('paid', 'partially_refunded') or coalesce(p.paid_santim, 0) <= 0 then
    raise exception 'nothing to refund' using errcode = 'check_violation';
  end if;
  select coalesce(sum(amount_santim), 0) + p_amount_santim into total
    from public.payment_refunds where payment_id = p.id;
  if p_amount_santim is null or p_amount_santim <= 0 or total > p.paid_santim then
    raise exception 'refund exceeds payment' using errcode = 'check_violation';
  end if;

  insert into public.payment_refunds (payment_id, amount_santim, reason, reference, recorded_by)
    values (p.id, p_amount_santim, p_reason, coalesce(p_reference, ''), auth.uid());
  next_status := case when total = p.paid_santim then 'refunded' else 'partially_refunded' end;
  update public.payments set status = next_status where id = p.id;
  if next_status = 'refunded' and p.applied and p.booking_id is not null then
    update public.bookings set payment_status = 'refunded'
     where id = p.booking_id and payment_status = 'paid';
  end if;
  return next_status;
end $$;

-- --- Grants ----------------------------------------------------------------------
do $$
declare fn text;
begin
  foreach fn in array array['start_slot_payment(uuid)', 'start_due_payment(uuid)', 'cancel_payment(uuid)',
                            'takes_online_payment(uuid)', 'record_refund(uuid, bigint, text, text)'] loop
    execute format('revoke execute on function public.%s from public, anon', fn);
    execute format('grant execute on function public.%s to authenticated', fn);
  end loop;
  foreach fn in array array['open_payment_attempt(uuid, text)',
                            'attempt_opened(uuid, text, text, timestamptz, jsonb)',
                            'attempt_failed(uuid, text, jsonb)',
                            'apply_payment_result(text, text, text, text, bigint, text, text)',
                            'expire_stale_payments()',
                            'record_payment_event(text, text, text, text, text, boolean, jsonb)',
                            'finish_payment_event(bigint, text)',
                            'record_reconciliation(integer, integer, integer, jsonb)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', fn);
    execute format('grant execute on function public.%s to service_role', fn);
  end loop;
  execute 'revoke execute on function public.release_payment_hold(uuid) from public, anon, authenticated, service_role';
end $$;

-- --- Audit and the sweep -------------------------------------------------------------
do $$
declare t text;
begin
  if to_regprocedure('public.audit_row()') is null then
    return;
  end if;
  foreach t in array array['payments', 'payment_attempts', 'payment_refunds', 'operator_payout_accounts'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_audit', t);
    execute format(
      'create trigger %I after insert or update or delete on public.%I for each row execute function public.audit_row(%s)',
      t || '_audit', t, case when t = 'payment_attempts' then quote_literal('raw_response') else '' end);
  end loop;
end $$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if exists (select 1 from cron.job where jobname = 'expire-stale-payments') then
      perform cron.unschedule('expire-stale-payments');
    end if;
    perform cron.schedule('expire-stale-payments', '*/5 * * * *', 'select public.expire_stale_payments()');
  end if;
end $$;
