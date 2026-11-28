import "server-only";

import type { PaymentProvider } from "./provider";
import { payoSignatureOk } from "./signature";
import { readPayoEvent, readPayoOrder } from "./payo-events";

// Payo (payment.et): receipt based bank transfers into Kuas Meda's merchant
// account. Webhooks are the only source of truth it documents; there is no
// documented order lookup or refund. The API answers on dashboard.payment.et
// (the api.pygate.et host on payment.et's homepage does not resolve).
const API = (process.env.PAYO_API_BASE_URL || "https://dashboard.payment.et/api").replace(/\/+$/, "");

export const payo: PaymentProvider = {
  name: "payo",

  // No idempotency header is documented, so a repeat is avoided upstream:
  // open_payment_attempt hands back an attempt that already has a link.
  // Payo's order takes no return URL, so the player comes back on their own.
  async createPayment(input) {
    let res: Response;
    try {
      res = await fetch(`${API}/v1/orders`, {
        method: "POST",
        headers: { "x-api-key": process.env.PAYO_API_KEY ?? "", "content-type": "application/json" },
        body: JSON.stringify({
          amount: input.amountSantim / 100,
          description: input.description.slice(0, 200),
          callbackUrl: input.callbackUrl,
        }),
        cache: "no-store",
      });
    } catch (error) {
      console.error("payo: order request failed", error);
      return { ok: false, error: "Payo could not be reached.", raw: null };
    }
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      const message = typeof body.error === "string" ? body.error : `Payo answered ${res.status}.`;
      return { ok: false, error: message, raw: body };
    }
    const order = readPayoOrder(body, input.amountSantim);
    return order.ok ? { ...order, raw: body } : { ok: false, error: order.error, raw: body };
  },

  async readWebhook(rawBody, headers) {
    const secrets = [process.env.PAYO_WEBHOOK_SECRET ?? "", process.env.PAYO_API_KEY ?? ""];
    if (!(await payoSignatureOk(secrets, rawBody, headers.get("x-pygate-signature")))) return null;
    let body: unknown;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return null;
    }
    const e = readPayoEvent(body, headers.get("x-pygate-event"));
    return {
      deliveryId: headers.get("x-pygate-delivery-id"),
      event: e.event,
      orderId: e.orderId,
      reference: null,
      result: e.result,
      paidSantim: e.paidSantim,
      currency: e.currency,
      method: null,
      body,
    };
  },
};
