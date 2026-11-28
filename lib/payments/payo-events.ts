// Reads a Payo webhook body that already passed its signature check. No
// imports, so the webhook tests can load this file straight from Node.
//
// payment.et documents one body, for payment.approved:
//   { "orderId": "ord_8h2k9f", "status": "APPROVED", "amount": 250, "currency": "ETB" }
// and says a rejected receipt leaves the order PENDING: the customer can
// upload another until the 10 minute timer ends. So payment.rejected is
// stored and changes nothing. Anything else is stored and not applied until
// Payo documents it.

export type PayoResult = "paid" | "pending";

export type PayoEvent = {
  event: string | null;
  orderId: string | null;
  result: PayoResult | null;
  paidSantim: number | null;
  currency: string | null;
};

const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);

export function readPayoEvent(body: unknown, eventHeader: string | null): PayoEvent {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const event = (text(b.event) ?? text(b.type) ?? text(eventHeader))?.toLowerCase() ?? null;
  const status = text(b.status)?.toUpperCase() ?? null;

  const result: PayoResult | null =
    event === "payment.approved" || (!event && status === "APPROVED") ? "paid"
    : event === "payment.rejected" || (!event && status === "REJECTED") ? "pending"
    : null;

  // amountMinor is santim (Payo's order answer carries it); amount is birr.
  const amount = typeof b.amount === "number" || typeof b.amount === "string" ? Number(b.amount) : NaN;
  const paidSantim = typeof b.amountMinor === "number" && Number.isInteger(b.amountMinor)
    ? b.amountMinor
    : Number.isFinite(amount) ? Math.round(amount * 100) : null;
  return {
    event: event ?? (status ? `status.${status.toLowerCase()}` : null),
    orderId: text(b.orderId),
    result,
    paidSantim,
    currency: text(b.currency)?.toUpperCase() ?? null,
  };
}

export type PayoOrder =
  | { ok: true; orderId: string; checkoutUrl: string; expiresAt: string | null }
  | { ok: false; error: string };

/**
 * Reads Payo's answer to POST /v1/orders, as Payo returned it on 2026-11-28:
 *   { "orderId", "paymentUrl", "expiresInSeconds", "expiresAt", "amount",
 *     "amountMinor", "currency", "description" }
 * The order is refused unless it is for exactly the amount we asked, in birr.
 */
export function readPayoOrder(body: unknown, amountSantim: number): PayoOrder {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const orderId = text(b.orderId);
  const url = text(b.paymentUrl);
  if (!orderId || !url || !/^https:\/\//.test(url)) {
    return { ok: false, error: text(b.error) ?? text(b.message) ?? "Payo did not return a payment link." };
  }
  const minor = typeof b.amountMinor === "number" ? b.amountMinor : Math.round(Number(b.amount) * 100);
  if (minor !== amountSantim || text(b.currency)?.toUpperCase() !== "ETB") {
    return { ok: false, error: `Payo opened an order for ${b.amount} ${b.currency}, not ${amountSantim / 100} ETB.` };
  }
  return { ok: true, orderId, checkoutUrl: url, expiresAt: text(b.expiresAt) };
}
