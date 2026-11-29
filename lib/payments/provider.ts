import "server-only";

import { chapa } from "./chapa";
import { payo } from "./payo";
import { transfer, receivingAccount } from "./transfer";

export type ProviderName = "payo" | "chapa" | "transfer";

/** The app's own payment states a provider answer maps onto. */
export type PaymentResult = "pending" | "under_review" | "paid" | "failed" | "expired" | "cancelled";

export type CheckoutRequest = {
  /** Kuas Meda's reference for this attempt (km_ and 20 hex characters). */
  reference: string;
  amountSantim: number;
  description: string;
  email: string;
  firstName: string;
  lastName: string;
  callbackUrl: string;
  returnUrl: string;
  /** Chapa only: the operator's subaccount the money is split to. */
  subaccountId: string | null;
};

export type CheckoutResult =
  | { ok: true; orderId: string; checkoutUrl: string; expiresAt: string | null; raw: unknown }
  | { ok: false; error: string; raw: unknown };

/** The provider's own answer about one attempt. */
export type ProviderAnswer = {
  result: PaymentResult;
  paidSantim: number | null;
  currency: string | null;
  method: string | null;
  raw: unknown;
};

/** A webhook whose signature checked out. */
export type WebhookEvent = {
  deliveryId: string | null;
  event: string | null;
  orderId: string | null;
  reference: string | null;
  /** Null when the event is stored but not applied. */
  result: PaymentResult | null;
  paidSantim: number | null;
  currency: string | null;
  method: string | null;
  body: unknown;
};

export interface PaymentProvider {
  name: ProviderName;
  createPayment(input: CheckoutRequest): Promise<CheckoutResult>;
  /** Asks the provider about one attempt. Absent when it has no lookup; null when unreachable. */
  lookup?(attempt: { reference: string; orderId: string | null }): Promise<ProviderAnswer | null>;
  /** Null when the signature does not check out. */
  readWebhook(rawBody: string, headers: Headers): Promise<WebhookEvent | null>;
}

const configured: Record<ProviderName, () => boolean> = {
  payo: () => !!process.env.PAYO_API_KEY,
  chapa: () => !!process.env.CHAPA_SECRET_KEY,
  transfer: () => receivingAccount() !== null,
};
const providers: Record<ProviderName, PaymentProvider> = { payo, chapa, transfer };
const NAMES = Object.keys(providers) as ProviderName[];

/**
 * The provider new payments go through (PAYMENT_PROVIDER, else whichever has
 * a key), or a named one, for its webhook and lookups. Null when it has no key.
 */
export function getProvider(name?: ProviderName): PaymentProvider | null {
  const wanted = NAMES.find((n) => n === process.env.PAYMENT_PROVIDER);
  const pick: ProviderName | undefined = name ?? wanted ?? NAMES.find((n) => configured[n]());
  return pick && configured[pick]() ? providers[pick] : null;
}
