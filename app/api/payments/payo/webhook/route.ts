import { createAdminClient } from "@/lib/supabase/admin";
import { getProvider } from "@/lib/payments/provider";
import { applyResult } from "@/lib/payments/settle";

// Payo's webhook. The body is trusted only after x-pygate-signature checks
// out against the raw bytes; each delivery is stored once under its
// x-pygate-delivery-id, and the database checks the order id, amount and
// currency before a payment or booking changes. Payo retries anything that
// is not a 2xx.
export async function POST(request: Request) {
  const payo = getProvider("payo");
  const admin = createAdminClient();
  if (!payo || !admin) return new Response("payments are off", { status: 503 });

  const raw = await request.text();
  const event = await payo.readWebhook(raw, request.headers);
  if (!event) {
    // Not stored, so nobody can fill the table by posting junk.
    console.error("payments: payo webhook with a bad signature", request.headers.get("x-pygate-delivery-id"));
    return new Response("bad signature", { status: 401 });
  }

  const { data: stored, error: storeError } = await admin
    .rpc("record_payment_event", {
      p_provider: "payo",
      p_kind: "webhook",
      p_provider_event_id: event.deliveryId,
      p_provider_order_id: event.orderId,
      p_reference: null,
      p_signature_ok: true,
      p_body: event.body ?? {},
    })
    .single<{ event_id: number; processed: boolean }>();
  if (storeError || !stored) {
    console.error("payments: payo webhook not stored", storeError?.message);
    return new Response("try again", { status: 500 });
  }
  if (stored.processed) return new Response("already processed");

  const finish = (error: string | null) =>
    admin.rpc("finish_payment_event", { p_event: stored.event_id, p_error: error });

  if (!event.result || !event.orderId) {
    await finish(null);
    return new Response("stored");
  }

  const outcome = await applyResult(admin, "payo", { ...event, result: event.result });
  if (outcome === "error") {
    await finish("apply failed");
    return new Response("try again", { status: 500 });
  }
  if (outcome === "unknown") {
    // An order we have no attempt for. A retry helps if the order id was not
    // saved yet; otherwise the admin sees it on the payments page.
    await finish("unknown order");
    return new Response("unknown order", { status: 409 });
  }
  await finish(null);
  return new Response("ok");
}
