import { createAdminClient } from "@/lib/supabase/admin";
import { getProvider } from "@/lib/payments/provider";
import { settle } from "@/lib/payments/settle";

// Chapa's webhook. The signature is checked and the body kept, but the
// outcome comes from asking Chapa again (settle), never from the body.
export async function POST(request: Request) {
  const provider = getProvider();
  const admin = createAdminClient();
  if (!provider || !admin) return new Response("payments are off", { status: 503 });

  const raw = await request.text();
  const { ok, txRef } = await provider.verifyWebhook(raw, request.headers);
  if (!ok) {
    // Not stored, so nobody can fill the table by posting junk.
    console.error("payments: webhook with a bad signature", txRef);
    return new Response("bad signature", { status: 401 });
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    body = { raw };
  }
  await admin.rpc("log_payment_event", {
    p_provider: provider.name,
    p_tx_ref: txRef,
    p_kind: "webhook",
    p_signature_ok: true,
    p_body: body,
  });

  // Payout events carry no tx_ref of ours.
  if (!txRef) return new Response("ok");
  const outcome = await settle(txRef);
  // Chapa retries anything that is not a 200.
  if (outcome === "unreachable") return new Response("try again", { status: 503 });
  return new Response("ok");
}

// Chapa's callback_url: a GET with ?trx_ref= once the checkout ends.
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const txRef = params.get("trx_ref") ?? params.get("tx_ref");
  if (txRef && /^km_[0-9a-f]{20}$/.test(txRef)) await settle(txRef);
  return new Response("ok");
}
