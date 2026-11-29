-- Bank transfers checked against the bank's own receipt (CBE and Telebirr).
-- Run after supabase/migration-payments-payo-2.sql. Safe to run again.
--
-- The player sends the money to Kuas Meda's account and hands in the receipt
-- link, transaction number or the receipt's QR code. The server asks the
-- bank for that receipt and records what it said here. A receipt the bank
-- confirmed for the right account and amount pays at once; one the bank
-- could not be asked about waits for an admin. One bank transaction pays
-- once, whoever hands it in.

do $$
begin
  if to_regprocedure('public.apply_payment_result(text, text, text, text, bigint, text, text)') is null then
    raise exception 'run supabase/migration-payments-payo-2.sql first';
  end if;
end $$;

alter table payment_attempts drop constraint if exists payment_attempts_provider_check;
alter table payment_attempts add constraint payment_attempts_provider_check
  check (provider in ('payo', 'chapa', 'transfer'));

create table if not exists payment_receipts (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references payments(id) on delete restrict,
  attempt_id uuid not null references payment_attempts(id) on delete restrict,
  submitted_by uuid references profiles(id) on delete set null,
  bank text not null check (bank in ('cbe', 'telebirr')),
  -- What the player handed in: CBE's receipt id, an FT number, or Telebirr's
  -- transaction number.
  receipt_ref text not null check (length(receipt_ref) between 6 and 128),
  -- The transaction the bank's record names, when it was read.
  transaction_ref text,
  status text not null check (status in ('verified', 'under_review', 'rejected')),
  amount_santim bigint check (amount_santim is null or amount_santim > 0),
  payer_name text,
  receiver_name text,
  receiver_account text,
  paid_at timestamptz,
  -- Why it waits for an admin or was refused.
  note text not null default '',
  details jsonb not null default '{}'::jsonb,
  reviewed_by uuid references profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists payment_receipts_payment_idx on payment_receipts (payment_id);
create index if not exists payment_receipts_review_idx on payment_receipts (created_at) where status = 'under_review';
-- A refused receipt is kept for the record but does not use the transaction up.
create unique index if not exists payment_receipts_one_use_ref
  on payment_receipts (bank, receipt_ref) where status <> 'rejected';
create unique index if not exists payment_receipts_one_use_tx
  on payment_receipts (bank, transaction_ref) where status <> 'rejected' and transaction_ref is not null;

alter table payment_receipts enable row level security;
revoke all on payment_receipts from anon, authenticated;
grant select on payment_receipts to authenticated;
drop policy if exists "payment receipts: payer or admin" on payment_receipts;
create policy "payment receipts: payer or admin" on payment_receipts
  for select using (submitted_by = auth.uid() or public.is_admin());

-- Pays a payment from a receipt that is verified. Money above the price is
-- kept as owed back, so a player who sent too much still gets the booking.
create or replace function public.settle_transfer_receipt(p_receipt uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.payment_receipts;
  p public.payments;
  a public.payment_attempts;
  outcome text;
begin
  select * into r from public.payment_receipts where id = p_receipt;
  select * into p from public.payments where id = r.payment_id;
  select * into a from public.payment_attempts where id = r.attempt_id;
  if r.status <> 'verified' or r.amount_santim is null then
    raise exception 'receipt not verified' using errcode = 'check_violation';
  end if;

  outcome := public.apply_payment_result(
    'transfer', null, a.reference, 'paid',
    case when r.amount_santim > p.amount_santim then p.amount_santim else r.amount_santim end,
    'ETB', case r.bank when 'cbe' then 'CBE' else 'telebirr' end);

  if outcome = 'none' and r.amount_santim > p.amount_santim then
    update public.payments
       set paid_santim = r.amount_santim,
           refund_due_santim = refund_due_santim + (r.amount_santim - p.amount_santim),
           failure_reason = format('Paid %s Br more than the price', round((r.amount_santim - p.amount_santim)::numeric / 100, 2))
     where id = p.id;
    return 'refund_due';
  end if;
  return outcome;
end $$;

-- Records what the bank said about one receipt (service role). p_status is
-- verified (pays now), under_review (an admin decides) or rejected (kept for
-- the record; the player can hand in another). Returns paid, refund_due,
-- under_review or rejected.
create or replace function public.record_transfer_receipt(
  p_reference text, p_submitted_by uuid, p_bank text, p_receipt_ref text, p_transaction_ref text,
  p_status text, p_amount_santim bigint, p_payer_name text, p_receiver_name text,
  p_receiver_account text, p_paid_at timestamptz, p_note text, p_details jsonb)
returns table (receipt_id uuid, outcome text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.payment_attempts;
  p public.payments;
  rid uuid;
  result text;
begin
  select * into a from public.payment_attempts
   where reference = p_reference and provider = 'transfer' for update;
  if not found then
    raise exception 'unknown payment' using errcode = 'no_data_found';
  end if;
  select * into p from public.payments where id = a.payment_id for update;
  if p.payer_id is distinct from p_submitted_by then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if a.status = 'paid' then
    raise exception 'already paid' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.payment_receipts where attempt_id = a.id and status = 'under_review') then
    raise exception 'receipt under review' using errcode = 'check_violation';
  end if;
  if (select count(*) from public.payment_receipts where attempt_id = a.id) >= 5 then
    raise exception 'too many receipts' using errcode = 'check_violation';
  end if;

  begin
    insert into public.payment_receipts
      (payment_id, attempt_id, submitted_by, bank, receipt_ref, transaction_ref, status, amount_santim,
       payer_name, receiver_name, receiver_account, paid_at, note, details)
    values
      (p.id, a.id, p_submitted_by, p_bank, p_receipt_ref, nullif(p_transaction_ref, ''), p_status, p_amount_santim,
       p_payer_name, p_receiver_name, p_receiver_account, p_paid_at, coalesce(p_note, ''), coalesce(p_details, '{}'::jsonb))
    returning id into rid;
  exception when unique_violation then
    raise exception 'receipt already used' using errcode = 'unique_violation';
  end;

  if p_status = 'verified' then
    result := public.settle_transfer_receipt(rid);
    return query select rid, case when result = 'none' then 'paid' else result end;
  elsif p_status = 'under_review' then
    perform public.apply_payment_result('transfer', null, a.reference, 'under_review', null, null, null);
    return query select rid, 'under_review'::text;
  else
    return query select rid, 'rejected'::text;
  end if;
end $$;

-- An admin settles a receipt the server could not check: approving pays the
-- payment with the amount the admin read on the bank's own page, refusing
-- ends the payment and lets its slot go.
create or replace function public.review_transfer_receipt(
  p_receipt uuid, p_approve boolean, p_amount_santim bigint, p_note text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.payment_receipts;
  a public.payment_attempts;
  result text;
begin
  if not public.is_admin() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  select * into r from public.payment_receipts where id = p_receipt for update;
  if not found or r.status <> 'under_review' then
    raise exception 'receipt not under review' using errcode = 'check_violation';
  end if;
  select * into a from public.payment_attempts where id = r.attempt_id;

  if p_approve then
    if coalesce(p_amount_santim, 0) <= 0 then
      raise exception 'amount required' using errcode = 'check_violation';
    end if;
    update public.payment_receipts
       set status = 'verified', amount_santim = p_amount_santim, reviewed_by = auth.uid(), reviewed_at = now(),
           note = coalesce(nullif(btrim(p_note), ''), note)
     where id = r.id;
    result := public.settle_transfer_receipt(r.id);
    return case when result = 'none' then 'paid' else result end;
  end if;

  if length(btrim(coalesce(p_note, ''))) < 3 then
    raise exception 'reason required' using errcode = 'check_violation';
  end if;
  update public.payment_receipts
     set status = 'rejected', reviewed_by = auth.uid(), reviewed_at = now(), note = btrim(p_note)
   where id = r.id;
  perform public.apply_payment_result('transfer', null, a.reference, 'failed', null, null, null);
  return 'rejected';
end $$;

do $$
begin
  execute 'revoke execute on function public.settle_transfer_receipt(uuid) from public, anon, authenticated, service_role';
  execute 'revoke execute on function public.record_transfer_receipt(text, uuid, text, text, text, text, bigint, text, text, text, timestamptz, text, jsonb) from public, anon, authenticated';
  execute 'grant execute on function public.record_transfer_receipt(text, uuid, text, text, text, text, bigint, text, text, text, timestamptz, text, jsonb) to service_role';
  execute 'revoke execute on function public.review_transfer_receipt(uuid, boolean, bigint, text) from public, anon';
  execute 'grant execute on function public.review_transfer_receipt(uuid, boolean, bigint, text) to authenticated';
end $$;

do $$
begin
  if to_regprocedure('public.audit_row()') is null then
    return;
  end if;
  drop trigger if exists payment_receipts_audit on public.payment_receipts;
  create trigger payment_receipts_audit after insert or update or delete on public.payment_receipts
    for each row execute function public.audit_row('details');
end $$;
