import { reconcile } from "@/lib/payments/settle";
import { sameSecret } from "@/lib/payments/signature";

// Called by the Worker's cron (worker.ts) with PAYMENTS_CRON_SECRET.
export async function POST(request: Request) {
  const secret = process.env.PAYMENTS_CRON_SECRET;
  const given = (request.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  if (!secret || !sameSecret(given, secret)) return new Response("forbidden", { status: 403 });

  const run = await reconcile();
  if (!run) return new Response("payments are off", { status: 503 });
  return Response.json(run);
}
