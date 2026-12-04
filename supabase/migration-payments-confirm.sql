do $$
begin
  if to_regclass('public.payment_receipts') is null then
    raise exception 'run supabase/migration-payments-transfer.sql first';
  end if;
end $$;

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
    update public.bookings set status = 'approved', payment_status = 'paid'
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

-- Bookings already paid online and still waiting on their operator.
update public.bookings b set status = 'approved'
 where b.status = 'pending' and b.payment_status = 'paid'
   and exists (select 1 from public.payments p where p.booking_id = b.id and p.applied and p.status = 'paid');
