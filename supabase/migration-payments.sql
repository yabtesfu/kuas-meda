-- ===========================================================================
-- Kuas Meda: online payments (2026-11-28)
-- ---------------------------------------------------------------------------
-- A player pays a booking or a monthly due through a gateway (Chapa first).
-- The spec is .claude/docs/specs/2026-11-28-payments-design.md.
--   * payments: one row per attempt, amounts in santim, a fixed set of
--     status transitions enforced by payments_transition;
--   * start_slot_payment() and start_due_payment(): the player's side, which
--     hold the slot with a pending booking and open an attempt;
--   * payment_opened(), settle_payment(), refund_settled(),
--     expire_stale_payments(), log_payment_event() and
--     record_reconciliation(): the server's side, for the service role only;
--   * once money has moved online, a booking's payment_status and a due's
--     status change only through these functions ("paid online").
-- Only the operator's share is split to their own account at payment time,
-- so a field takes online payment only once its operator has a row in
-- operator_payout_accounts. Idempotent: safe to run again.
-- ===========================================================================

-- Used only inside plpgsql bodies below, so it may be added in this same
-- transaction.
alter type payment_status add value if not exists 'refunded';

create table if not exists operator_payout_accounts (
  operator_id uuid primary key references profiles(id) on delete cascade,
  provider text not null default 'chapa' check (provider in ('chapa')),
  subaccount_id text not null,
  bank_label text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  tx_ref text not null unique default ('km_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 20)),
  provider text not null default 'chapa' check (provider in ('chapa')),
  provider_ref text,
  -- Money history outlives the account and the booking.
  payer_id uuid references profiles(id) on delete set null,
  booking_id uuid references bookings(id) on delete set null,
  due_id uuid references group_dues(id) on delete set null,
  field_id uuid references fields(id) on delete set null,
  amount_santim bigint not null check (amount_santim > 0),
  paid_santim bigint,
  fee_santim bigint,
  currency text not null default 'ETB' check (currency = 'ETB'),
  status text not null default 'initiated'
    check (status in ('initiated', 'pending', 'succeeded', 'failed', 'expired', 'refund_pending', 'refunded')),
  method text,
  checkout_url text,
  note text not null default '',
  hold_expires_at timestamptz not null,
  paid_at timestamptz,
  refunded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(booking_id, due_id) <= 1)
);
create index if not exists payments_payer_idx on payments (payer_id);
create index if not exists payments_field_idx on payments (field_id);
create index if not exists payments_booking_idx on payments (booking_id);
create index if not exists payments_due_idx on payments (due_id);
create index if not exists payments_updated_idx on payments (updated_at desc);
create unique index if not exists payments_one_open_per_booking
  on payments (booking_id) where status in ('initiated', 'pending');
create unique index if not exists payments_one_open_per_due
  on payments (due_id) where status in ('initiated', 'pending');

-- Every gateway body as it arrived, kept for disputes.
create table if not exists payment_events (
  id bigint generated always as identity primary key,
  payment_id uuid references payments(id) on delete set null,
  provider text not null,
  tx_ref text,
  kind text not null check (kind in ('webhook', 'verify', 'refund', 'return')),
  signature_ok boolean,
  body jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists payment_events_tx_idx on payment_events (tx_ref);

create table if not exists payment_reconciliations (
  id bigint generated always as identity primary key,
  ran_at timestamptz not null default now(),
  checked integer not null,
  drifted integer not null,
  remaining integer not null,
  details jsonb not null default '[]'::jsonb
);

alter table operator_payout_accounts enable row level security;
alter table payments enable row level security;
alter table payment_events enable row level security;
alter table payment_reconciliations enable row level security;

revoke all on operator_payout_accounts, payments, payment_events, payment_reconciliations from anon, authenticated;
grant select on operator_payout_accounts, payments, payment_events, payment_reconciliations to authenticated;
grant insert, update, delete on operator_payout_accounts to authenticated;

drop policy if exists "payout: own or admin read" on operator_payout_accounts;
create policy "payout: own or admin read" on operator_payout_accounts
  for select using (operator_id = auth.uid() or public.is_admin());
drop policy if exists "payout: admin writes" on operator_payout_accounts;
create policy "payout: admin writes" on operator_payout_accounts
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "payments: payer, field operator or admin" on payments;
create policy "payments: payer, field operator or admin" on payments
  for select using (payer_id = auth.uid() or public.operates_field(field_id) or public.is_admin());

drop policy if exists "payment events: admin" on payment_events;
create policy "payment events: admin" on payment_events
  for select using (public.is_admin());

drop policy if exists "payment reconciliations: admin" on payment_reconciliations;
create policy "payment reconciliations: admin" on payment_reconciliations
  for select using (public.is_admin());

-- --- The transition table --------------------------------------------------
create or replace function public.payment_transition_ok(old_status text, new_status text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select old_status = new_status or (old_status, new_status) in (
    ('initiated', 'pending'), ('initiated', 'succeeded'), ('initiated', 'failed'), ('initiated', 'expired'),
    ('pending', 'succeeded'), ('pending', 'failed'), ('pending', 'expired'),
    ('failed', 'succeeded'),
    ('expired', 'succeeded'), ('expired', 'failed'),
    ('succeeded', 'refund_pending'),
    ('refund_pending', 'refunded')
  );
$$;

create or replace function public.enforce_payment_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'initiated' then
      raise exception 'payments start as initiated' using errcode = 'check_violation';
    end if;
    if num_nonnulls(new.booking_id, new.due_id) <> 1 then
      raise exception 'a payment pays one booking or one due' using errcode = 'check_violation';
    end if;
    return new;
  end if;
  if new.tx_ref is distinct from old.tx_ref or new.provider is distinct from old.provider
     or new.amount_santim is distinct from old.amount_santim or new.currency is distinct from old.currency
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

-- --- Money that moved online is not undone by a flag ------------------------
-- The settling functions run as their owner, so they pass; a signed in user,
-- operator and admin alike, does not.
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
    if new.payment_status is distinct from old.payment_status
       and exists (select 1 from public.payments p where p.booking_id = old.id
                    and p.status in ('succeeded', 'refund_pending', 'refunded')) then
      raise exception 'paid online' using errcode = 'check_violation';
    end if;
  elsif new.status is distinct from old.status
       and exists (select 1 from public.payments p where p.due_id = old.id
                    and p.status in ('succeeded', 'refund_pending', 'refunded')) then
    raise exception 'paid online' using errcode = 'check_violation';
  end if;
  return new;
end $$;

drop trigger if exists bookings_paid_online on bookings;
create trigger bookings_paid_online
  before update of payment_status on bookings
  for each row execute function public.guard_paid_online();
drop trigger if exists group_dues_paid_online on group_dues;
create trigger group_dues_paid_online
  before update of status on group_dues
  for each row execute function public.guard_paid_online();

-- A cancelled booking that was paid online is owed a refund, whoever
-- cancelled it.
create or replace function public.refund_on_cancel()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    update public.payments set status = 'refund_pending', note = 'Booking cancelled'
     where booking_id = new.id and status = 'succeeded';
  end if;
  return new;
end $$;

drop trigger if exists bookings_refund_on_cancel on bookings;
create trigger bookings_refund_on_cancel
  after update of status on bookings
  for each row execute function public.refund_on_cancel();

-- --- The player's side -----------------------------------------------------
create or replace function public.start_slot_payment(slot uuid)
returns table (payment_id uuid, tx_ref text, amount_santim bigint, checkout_url text)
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

  -- Asking again for a slot the player is already paying for returns that attempt.
  return query
    select p.id, p.tx_ref, p.amount_santim, p.checkout_url
      from public.payments p join public.bookings bk on bk.id = p.booking_id
     where bk.slot_id = slot and bk.booked_by = me and bk.status = 'pending'
       and p.status in ('initiated', 'pending') and p.hold_expires_at > now();
  if found then return; end if;

  select fs.*, f.status as field_status, f.operator_id into s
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
      values (s.field_id, slot, me, 'pending', 'unpaid')
      returning id into b;
  exception when unique_violation then
    raise exception 'slot not available' using errcode = 'check_violation';
  end;

  return query
    insert into public.payments (payer_id, booking_id, field_id, amount_santim, hold_expires_at)
      values (me, b, s.field_id, round(s.price * 100)::bigint, now() + interval '15 minutes')
      returning id, payments.tx_ref, payments.amount_santim, payments.checkout_url;
end $$;

create or replace function public.start_due_payment(due uuid)
returns table (payment_id uuid, tx_ref text, amount_santim bigint, checkout_url text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  d record;
begin
  select gd.*, f.operator_id into d
    from public.group_dues gd join public.fields f on f.id = gd.field_id
   where gd.id = due for update of gd;
  if me is null or not found or d.player_id <> me or public.is_banned() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if d.status <> 'unpaid' or d.amount <= 0 then
    raise exception 'nothing to pay' using errcode = 'check_violation';
  end if;

  return query
    select p.id, p.tx_ref, p.amount_santim, p.checkout_url
      from public.payments p
     where p.due_id = due and p.status in ('initiated', 'pending') and p.hold_expires_at > now();
  if found then return; end if;

  if not exists (select 1 from public.operator_payout_accounts a where a.operator_id = d.operator_id and a.active) then
    raise exception 'online payment unavailable' using errcode = 'check_violation';
  end if;
  -- An attempt left open past its hold gives way to a new one.
  update public.payments set status = 'expired'
   where due_id = due and status in ('initiated', 'pending');

  return query
    insert into public.payments (payer_id, due_id, field_id, amount_santim, hold_expires_at)
      values (me, due, d.field_id, round(d.amount * 100)::bigint, now() + interval '15 minutes')
      returning id, payments.tx_ref, payments.amount_santim, payments.checkout_url;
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

-- --- The server's side (service role only) ---------------------------------
-- An unpaid hold lets its slot go.
create or replace function public.release_payment_hold(p_booking uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.bookings set status = 'cancelled'
   where id = p_booking and status = 'pending' and payment_status = 'unpaid';
end $$;

create or replace function public.payment_opened(p_tx_ref text, p_checkout_url text, p_provider_ref text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.payments
     set status = 'pending', checkout_url = p_checkout_url,
         provider_ref = coalesce(p_provider_ref, provider_ref)
   where tx_ref = p_tx_ref and status = 'initiated';
end $$;

-- Applies the gateway's own answer (from its verify call, never from a
-- webhook body). Returns 'refund' when money is owed back.
create or replace function public.settle_payment(
  p_tx_ref text, p_result text, p_paid_santim bigint, p_currency text,
  p_provider_ref text, p_method text, p_fee_santim bigint)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.payments;
begin
  select * into p from public.payments where tx_ref = p_tx_ref for update;
  if not found then
    raise exception 'unknown payment' using errcode = 'no_data_found';
  end if;

  if p_result = 'pending' then
    update public.payments set status = 'pending' where id = p.id and status = 'initiated';
    return 'none';
  end if;

  if p_result in ('failed', 'expired') then
    if p.status in ('initiated', 'pending') or (p.status = 'expired' and p_result = 'failed') then
      update public.payments set status = p_result where id = p.id;
      perform public.release_payment_hold(p.booking_id);
    end if;
    return 'none';
  end if;

  if p_result <> 'success' then
    raise exception 'unknown result %', p_result using errcode = 'check_violation';
  end if;
  if p.status = 'refund_pending' then
    return 'refund';
  end if;
  if p.status in ('succeeded', 'refunded') then
    return 'none';
  end if;

  update public.payments
     set status = 'succeeded', paid_santim = p_paid_santim, fee_santim = p_fee_santim,
         method = p_method, provider_ref = coalesce(p_provider_ref, provider_ref), paid_at = now()
   where id = p.id;

  if p_paid_santim is distinct from p.amount_santim or upper(coalesce(p_currency, '')) <> 'ETB' then
    update public.payments
       set status = 'refund_pending',
           note = format('Paid %s %s, expected %s ETB', coalesce(p_paid_santim::numeric / 100, 0), coalesce(p_currency, '?'), p.amount_santim::numeric / 100)
     where id = p.id;
    return 'refund';
  end if;

  if p.booking_id is not null then
    update public.bookings set payment_status = 'paid'
     where id = p.booking_id and status in ('pending', 'approved');
    if not found then
      update public.payments set status = 'refund_pending', note = 'Booking no longer live' where id = p.id;
      return 'refund';
    end if;
  elsif p.due_id is not null then
    update public.group_dues
       set status = 'paid', marked_by = p.payer_id, marked_at = now(), note = 'Paid online'
     where id = p.due_id and status = 'unpaid';
    if not found then
      update public.payments set status = 'refund_pending', note = 'Due already settled' where id = p.id;
      return 'refund';
    end if;
  else
    update public.payments set status = 'refund_pending', note = 'Nothing left to pay for' where id = p.id;
    return 'refund';
  end if;
  return 'none';
end $$;

create or replace function public.refund_settled(p_tx_ref text, p_ok boolean, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare p public.payments;
begin
  select * into p from public.payments where tx_ref = p_tx_ref for update;
  if not found or p.status <> 'refund_pending' then
    return;
  end if;
  if not p_ok then
    update public.payments set note = coalesce(p_note, note) where id = p.id;
    return;
  end if;
  update public.payments set status = 'refunded', refunded_at = now(), note = coalesce(p_note, note) where id = p.id;
  update public.bookings set payment_status = 'refunded'
   where id = p.booking_id and payment_status = 'paid';
end $$;

-- The backstop when nothing asked the gateway: an attempt still open 45
-- minutes past its hold is given up and its slot let go.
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
     where status in ('initiated', 'pending') and hold_expires_at < now() - interval '45 minutes'
     for update skip locked
  loop
    update public.payments set status = 'expired' where id = p.id;
    perform public.release_payment_hold(p.booking_id);
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public.log_payment_event(
  p_provider text, p_tx_ref text, p_kind text, p_signature_ok boolean, p_body jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.payment_events (payment_id, provider, tx_ref, kind, signature_ok, body)
    select (select id from public.payments where tx_ref = p_tx_ref), p_provider, p_tx_ref, p_kind, p_signature_ok, coalesce(p_body, '{}'::jsonb);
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

do $$
declare fn text;
begin
  foreach fn in array array['start_slot_payment(uuid)', 'start_due_payment(uuid)', 'takes_online_payment(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon', fn);
    execute format('grant execute on function public.%s to authenticated', fn);
  end loop;
  foreach fn in array array['release_payment_hold(uuid)', 'payment_opened(text, text, text)',
                            'settle_payment(text, text, bigint, text, text, text, bigint)',
                            'refund_settled(text, boolean, text)', 'expire_stale_payments()',
                            'log_payment_event(text, text, text, boolean, jsonb)',
                            'record_reconciliation(integer, integer, integer, jsonb)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', fn);
    execute format('grant execute on function public.%s to service_role', fn);
  end loop;
end $$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if exists (select 1 from cron.job where jobname = 'expire-stale-payments') then
      perform cron.unschedule('expire-stale-payments');
    end if;
    perform cron.schedule('expire-stale-payments', '*/15 * * * *', 'select public.expire_stale_payments()');
  end if;
end $$;
