import { createAdminClient } from "@/lib/supabase/admin";
import { getProvider } from "@/lib/payments/provider";
import { checkWithProvider } from "@/lib/payments/settle";

// Chapa's webhook. The signature is checked and the body kept, but the
// outcome comes from asking Chapa again (checkWithProvider), never from the body.
export async function POST(request: Request) {
  const chapa = getProvider("chapa");
  const admin = createAdminClient();
  if (!chapa || !admin) return new Response("payments are off", { status: 503 });

  const raw = await request.text();
  const event = await chapa.readWebhook(raw, request.headers);
  if (!event) {
    // Not stored, so nobody can fill the table by posting junk.
    console.error("payments: chapa webhook with a bad signature");
    return new Response("bad signature", { status: 401 });
  }

  await admin.rpc("record_payment_event", {
    p_provider: "chapa",
    p_kind: "webhook",
    p_provider_event_id: null,
    p_provider_order_id: null,
    p_reference: event.reference,
    p_signature_ok: true,
    p_body: event.body ?? {},
  });

  // Payout events carry no reference of ours.
  if (!event.reference) return new Response("ok");
  const outcome = await checkWithProvider(event.reference);
  // Chapa retries anything that is not a 200.
  if (outcome === "unreachable" || outcome === "error") return new Response("try again", { status: 503 });
  return new Response("ok");
}

// Chapa's callback_url: a GET with ?trx_ref= once the checkout ends.
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const reference = params.get("trx_ref") ?? params.get("tx_ref");
  if (reference && /^km_[0-9a-f]{20}$/.test(reference)) await checkWithProvider(reference);
  return new Response("ok");
}
