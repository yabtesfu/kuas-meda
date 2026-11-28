import "server-only";

import type { PaymentProvider } from "./provider";
import { chapaSignatureOk } from "./signature";

// https://developer.chapa.co/integrations/accept-payments and the pages next
// to it. Amounts go out as birr strings and come back as birr numbers. Chapa
// knows an attempt by our reference (its tx_ref), so that is the order id.
const API = "https://api.chapa.co/v1";

const headers = () => ({
  Authorization: `Bearer ${process.env.CHAPA_SECRET_KEY}`,
  "Content-Type": "application/json",
});

const birr = (santim: number) => (santim / 100).toFixed(2);

const toSantim = (value: unknown): number | null => {
  const n = Number(value);
  return value === null || value === undefined || value === "" || !Number.isFinite(n) ? null : Math.round(n * 100);
};

async function call(path: string, init?: RequestInit): Promise<{ status: number; body: Record<string, unknown> } | null> {
  try {
    const res = await fetch(`${API}${path}`, { ...init, headers: headers(), cache: "no-store" });
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { status: res.status, body };
  } catch (error) {
    console.error("chapa: request failed", path, error);
    return null;
  }
}

export const chapa: PaymentProvider = {
  name: "chapa",

  async createPayment(input) {
    const res = await call("/transaction/initialize", {
      method: "POST",
      body: JSON.stringify({
        amount: birr(input.amountSantim),
        currency: "ETB",
        email: input.email,
        first_name: input.firstName,
        last_name: input.lastName,
        tx_ref: input.reference,
        callback_url: input.callbackUrl,
        return_url: input.returnUrl,
        ...(input.subaccountId ? { subaccounts: { id: input.subaccountId } } : {}),
        customization: { title: "Kuas Meda", description: input.description },
      }),
    });
    const data = res?.body.data as { checkout_url?: string } | undefined;
    if (res && res.status < 300 && data?.checkout_url) {
      return { ok: true, orderId: input.reference, checkoutUrl: data.checkout_url, expiresAt: null, raw: res.body };
    }
    const message = res?.body.message;
    return {
      ok: false,
      error: typeof message === "string" ? message : "The payment gateway could not be reached.",
      raw: res?.body ?? null,
    };
  },

  async lookup({ reference }) {
    const res = await call(`/transaction/verify/${encodeURIComponent(reference)}`);
    // 401 and 403 mean our key is wrong, which says nothing about the payment.
    if (!res || res.status >= 500 || res.status === 401 || res.status === 403) return null;
    const data = (res.body.data ?? {}) as Record<string, unknown>;
    const status = String(data.status ?? "").toLowerCase();
    // A reference Chapa does not know yet (checkout never opened) is not paid.
    const result =
      res.status >= 400 ? "pending"
      : ["success", "successful", "refunded", "reversed"].includes(status) ? "paid"
      : ["failed", "cancelled", "canceled"].includes(status) ? "failed"
      : "pending";
    return {
      result,
      paidSantim: toSantim(data.amount),
      currency: typeof data.currency === "string" ? data.currency : null,
      method: typeof data.method === "string" ? data.method : typeof data.payment_method === "string" ? data.payment_method : null,
      raw: res.body,
    };
  },

  // Chapa's body is not trusted for the outcome: the route asks lookup.
  async readWebhook(rawBody, requestHeaders) {
    const secret = process.env.CHAPA_WEBHOOK_SECRET ?? "";
    if (!(await chapaSignatureOk(secret, rawBody, requestHeaders.get("x-chapa-signature")))) return null;
    let body: Record<string, unknown> = {};
    try {
      body = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      return null;
    }
    const ref = body.tx_ref ?? body.trx_ref;
    return {
      deliveryId: null,
      event: typeof body.event === "string" ? body.event : null,
      orderId: null,
      reference: typeof ref === "string" ? ref : null,
      result: null,
      paidSantim: null,
      currency: null,
      method: null,
      body,
    };
  },
};
