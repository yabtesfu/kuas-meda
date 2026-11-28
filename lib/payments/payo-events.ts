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

  // Amounts come in birr.
  const amount = typeof b.amount === "number" || typeof b.amount === "string" ? Number(b.amount) : NaN;
  return {
    event: event ?? (status ? `status.${status.toLowerCase()}` : null),
    orderId: text(b.orderId),
    result,
    paidSantim: Number.isFinite(amount) ? Math.round(amount * 100) : null,
    currency: text(b.currency)?.toUpperCase() ?? null,
  };
}
