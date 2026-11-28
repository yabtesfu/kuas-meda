import "server-only";

import { chapa } from "./chapa";

/** The gateway's own answer about one payment. */
export type GatewayAnswer = {
  result: "success" | "failed" | "pending";
  paidSantim: number | null;
  currency: string | null;
  providerRef: string | null;
  method: string | null;
  feeSantim: number | null;
  raw: unknown;
};

export type CheckoutRequest = {
  txRef: string;
  amountSantim: number;
  email: string;
  firstName: string;
  lastName: string;
  description: string;
  callbackUrl: string;
  returnUrl: string;
  subaccountId: string;
};

export interface PaymentProvider {
  name: "chapa";
  initialize(input: CheckoutRequest): Promise<{ ok: true; checkoutUrl: string } | { ok: false; error: string; raw: unknown }>;
  /** Null when the gateway could not be reached. */
  verify(txRef: string): Promise<GatewayAnswer | null>;
  refund(txRef: string, amountSantim: number, reason: string): Promise<{ ok: boolean; raw: unknown }>;
  /** Checks the signature only; the body is never trusted for the outcome. */
  verifyWebhook(rawBody: string, headers: Headers): Promise<{ ok: boolean; txRef: string | null }>;
}

/** Null when no gateway key is configured. */
export function getProvider(): PaymentProvider | null {
  return process.env.CHAPA_SECRET_KEY ? chapa : null;
}
