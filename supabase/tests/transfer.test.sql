\set ON_ERROR_STOP on
-- Bank transfers checked against the bank's receipt: only the service role
-- records what the bank said, one bank transaction pays once, money above
-- the price is owed back, and a receipt the server could not check waits for
-- an admin, who approves it with the amount read on the bank's page or
-- refuses it with a reason.

select test.operator('Transfer Operator') as op \gset
select test.player('Transfer Alice') as alice \gset
select test.player('Transfer Bob') as bob \gset
select test.admin('Transfer Admin') as boss \gset

insert into fields (operator_id, name, location_name, sub_city, price_per_hour)
  values (:'op', 'Transfer Pitch', 'Bole', 'Bole', 1200) returning id as field \gset
insert into operator_payout_accounts (operator_id, bank_label) values (:'op', 'CBE 1000');
insert into field_slots (field_id, date, start_time, end_time, price)
  select :'field', current_date + 4, make_time(h, 0, 0), make_time(h + 1, 0, 0), 1200
    from generate_series(8, 13) as h;
select id as s1 from field_slots where field_id = :'field' and start_time = '08:00' \gset
select id as s2 from field_slots where field_id = :'field' and start_time = '09:00' \gset
select id as s3 from field_slots where field_id = :'field' and start_time = '10:00' \gset
select id as s4 from field_slots where field_id = :'field' and start_time = '11:00' \gset
select id as s5 from field_slots where field_id = :'field' and start_time = '12:00' \gset
select id as s6 from field_slots where field_id = :'field' and start_time = '13:00' \gset

-- One held payment per slot, each with a transfer attempt.
select set_config('request.jwt.claim.sub', :'alice', false);
set role authenticated;
select payment_id as p1 from public.start_slot_payment(:'s1') \gset
select payment_id as p2 from public.start_slot_payment(:'s2') \gset
select payment_id as p3 from public.start_slot_payment(:'s3') \gset
select payment_id as p4 from public.start_slot_payment(:'s4') \gset
select payment_id as p5 from public.start_slot_payment(:'s5') \gset
select payment_id as p6 from public.start_slot_payment(:'s6') \gset
reset role;

set role service_role;
select attempt_id as at1, reference as r1 from public.open_payment_attempt(:'p1', 'transfer') \gset
select attempt_id as at2, reference as r2 from public.open_payment_attempt(:'p2', 'transfer') \gset
select attempt_id as at3, reference as r3 from public.open_payment_attempt(:'p3', 'transfer') \gset
select attempt_id as at4, reference as r4 from public.open_payment_attempt(:'p4', 'transfer') \gset
select attempt_id as at5, reference as r5 from public.open_payment_attempt(:'p5', 'transfer') \gset
select attempt_id as at6, reference as r6 from public.open_payment_attempt(:'p6', 'transfer') \gset
select public.attempt_opened(:'at1', :'r1', '/pay', null, '{}');
reset role;
select test.ok((select status = 'pending' from payments where id = :'p1'), 'a transfer attempt opens like any checkout');

-- Who may record a receipt
select set_config('request.jwt.claim.sub', :'alice', false);
set role authenticated;
select test.fails(format($q$select public.record_transfer_receipt(%L, %L, 'cbe', 'fHCxAliceOwn01', 'FT26OWN', 'verified', 120000, null, null, null, now(), '', '{}')$q$, :'r1', :'alice'),
  'permission denied', 'a player cannot record a receipt themselves');
reset role;

set role service_role;
select test.fails(format($q$select public.record_transfer_receipt(%L, %L, 'cbe', 'fHCxBobTries01', 'FT26BOB', 'verified', 120000, null, null, null, now(), '', '{}')$q$, :'r1', :'bob'),
  'not allowed', 'a receipt is only taken from the payer');
select test.fails($q$select public.record_transfer_receipt('km_00000000000000000000', null, 'cbe', 'fHCxNobody001', null, 'verified', 120000, null, null, null, now(), '', '{}')$q$,
  'unknown payment', 'a receipt needs a transfer attempt');

-- A refused receipt changes nothing and does not use the transaction up
select test.ok((select outcome from public.record_transfer_receipt(:'r1', :'alice', 'cbe', 'fHCxWrongAcct1', 'FT26WRONG', 'rejected', 120000,
  'ALICE', 'SOMEONE ELSE', '1****9999', now(), 'Sent to another account', '{}')) = 'rejected', 'a receipt for another account is refused');
select test.ok((select status = 'pending' from payments where id = :'p1'), 'a refused receipt leaves the payment open');

-- A verified receipt pays
select test.ok((select outcome from public.record_transfer_receipt(:'r1', :'alice', 'cbe', 'fHCxAlicePaid1', 'FT26PAID01', 'verified', 120000,
  'ALICE', 'KUAS MEDA', '1****2292', now(), '', '{"id": "FT26PAID01"}')) = 'paid', 'a verified receipt for the price pays');
select test.ok((select p.status = 'paid' and p.applied and p.method = 'CBE' and b.status = 'pending' and b.payment_status = 'paid'
  from payments p join bookings b on b.id = p.booking_id where p.id = :'p1'), 'the booking becomes a paid request');
select test.fails(format($q$select public.record_transfer_receipt(%L, %L, 'cbe', 'fHCxAgain0001', 'FT26AGAIN', 'verified', 120000, null, null, null, now(), '', '{}')$q$, :'r1', :'alice'),
  'already paid', 'a paid payment takes no second receipt');

-- One bank transaction pays once
select test.fails(format($q$select public.record_transfer_receipt(%L, %L, 'cbe', 'fHCxOtherTok01', 'FT26PAID01', 'verified', 120000, null, null, null, now(), '', '{}')$q$, :'r2', :'alice'),
  'receipt already used', 'the same transaction cannot pay a second booking');
select test.fails(format($q$select public.record_transfer_receipt(%L, %L, 'cbe', 'fHCxAlicePaid1', null, 'under_review', null, null, null, null, null, '', '{}')$q$, :'r2', :'alice'),
  'receipt already used', 'nor the same receipt link');

-- Too much money still books, and the rest is owed back
select test.ok((select outcome from public.record_transfer_receipt(:'r2', :'alice', 'cbe', 'fHCxWrongAcct1', 'FT26WRONG', 'verified', 130000,
  'ALICE', 'KUAS MEDA', '1****2292', now(), '', '{}')) = 'refund_due', 'a refused receipt can be handed in again, and too much is owed back');
select test.ok((select p.status = 'paid' and p.applied and p.paid_santim = 130000 and p.refund_due_santim = 10000
  and p.failure_reason = 'Paid 100.00 Br more than the price' and b.payment_status = 'paid'
  from payments p join bookings b on b.id = p.booking_id where p.id = :'p2'), 'the booking is paid and 100 Br is owed back');

-- Too little money is owed back whole
select test.ok((select outcome from public.record_transfer_receipt(:'r6', :'alice', 'telebirr', 'DKT6SHORT1', 'DKT6SHORT1', 'verified', 100000,
  'ALICE', 'KUAS MEDA', '1000529922292', now(), '', '{}')) = 'refund_due', 'a short transfer is owed back');
select test.ok((select p.refund_due_santim = 100000 and not p.applied and b.payment_status = 'unpaid'
  from payments p join bookings b on b.id = p.booking_id where p.id = :'p6'), 'and the booking is not paid by it');
reset role;

-- A receipt nobody could check waits a day for an admin
set role service_role;
select receipt_id as rc3, outcome as o3 from public.record_transfer_receipt(:'r3', :'alice', 'telebirr', 'DKT6REVIEW', null, 'under_review', null,
  null, null, null, null, 'Telebirr could not be reached', '{}') \gset
select test.ok(:'o3' = 'under_review', 'an unchecked receipt goes to review');
select test.ok((select status = 'under_review' and expires_at > now() + interval '23 hours' from payments where id = :'p3'),
  'the hold lasts while it is reviewed');
select test.fails(format($q$select public.record_transfer_receipt(%L, %L, 'telebirr', 'DKT6SECOND', null, 'under_review', null, null, null, null, null, '', '{}')$q$, :'r3', :'alice'),
  'receipt under review', 'one receipt is reviewed at a time');
reset role;

select set_config('request.jwt.claim.sub', :'alice', false);
set role authenticated;
select test.ok((select count(*) from payment_receipts where id = :'rc3') = 1, 'the payer reads their receipt');
select test.fails(format('update payment_receipts set status = %L where id = %L', 'verified', :'rc3'),
  'permission denied', 'the payer cannot change it');
select test.fails(format('select public.review_transfer_receipt(%L, true, 120000, null)', :'rc3'),
  'not allowed', 'a player cannot approve a receipt');
reset role;
select set_config('request.jwt.claim.sub', :'bob', false);
set role authenticated;
select test.ok((select count(*) from payment_receipts) = 0, 'another player reads no receipts');
reset role;
select set_config('request.jwt.claim.sub', :'op', false);
set role authenticated;
select test.ok((select count(*) from payment_receipts) = 0, 'nor does the field''s operator');
reset role;

select set_config('request.jwt.claim.sub', :'boss', false);
set role authenticated;
select test.ok((select count(*) from payment_receipts where status = 'under_review') = 1, 'an admin sees the receipt waiting');
select test.fails(format('select public.review_transfer_receipt(%L, true, null, null)', :'rc3'),
  'amount required', 'approving needs the amount read on the bank''s page');
select test.ok(public.review_transfer_receipt(:'rc3', true, 120000, 'Checked on Telebirr') = 'paid', 'an admin approves it');
reset role;
select test.ok((select p.status = 'paid' and p.applied and r.status = 'verified' and r.reviewed_by = :'boss'
  from payments p join payment_receipts r on r.payment_id = p.id where p.id = :'p3'), 'the approved receipt pays and names its reviewer');

-- Refusing ends the payment and frees the slot
set role service_role;
select receipt_id as rc4 from public.record_transfer_receipt(:'r4', :'alice', 'cbe', 'FT26NOREACH', 'FT26NOREACH', 'under_review', null,
  null, null, null, null, 'CBE did not answer', '{}') \gset
reset role;
select set_config('request.jwt.claim.sub', :'boss', false);
set role authenticated;
select test.fails(format('select public.review_transfer_receipt(%L, false, null, %L)', :'rc4', ''),
  'reason required', 'refusing needs a reason');
select test.ok(public.review_transfer_receipt(:'rc4', false, null, 'No such transfer on CBE') = 'rejected', 'an admin refuses it');
select test.fails(format('select public.review_transfer_receipt(%L, true, 120000, null)', :'rc4'),
  'receipt not under review', 'a decided receipt is not decided again');
reset role;
select test.ok((select p.status = 'failed' and b.status = 'cancelled' and s.status = 'available'
  from payments p join bookings b on b.id = p.booking_id join field_slots s on s.id = b.slot_id where p.id = :'p4'),
  'the payment fails and the slot is free again');

-- Five receipts per checkout
set role service_role;
select public.record_transfer_receipt(:'r5', :'alice', 'cbe', format('fHCxSpam%s00000', n), null, 'rejected', null,
  null, null, null, null, 'Not found', '{}') from generate_series(1, 5) as n;
select test.fails(format($q$select public.record_transfer_receipt(%L, %L, 'cbe', 'fHCxSpam600000', null, 'rejected', null, null, null, null, null, '', '{}')$q$, :'r5', :'alice'),
  'too many receipts', 'a checkout takes five receipts at most');
select test.fails('select public.settle_transfer_receipt(gen_random_uuid())', 'permission denied', 'settling is internal');
reset role;

select test.ok((select count(*) from audit_log where table_name = 'payment_receipts') > 0, 'receipts are in the audit log');
