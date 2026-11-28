// The Worker entry. It wraps the one OpenNext generates so resized images
// are kept: OpenNext runs every /_next/image request through the IMAGES
// binding again (half a second or more each) and sends photos from public/
// with no Cache-Control, so nothing ever reused them.

// @ts-ignore .open-next/worker.js exists only after `opennextjs-cloudflare build`
import { default as handler } from "./.open-next/worker.js";

type Ctx = { waitUntil(promise: Promise<unknown>): void };

const WEEK = 604800;

async function cachedImage(request: Request, env: unknown, ctx: Ctx): Promise<Response> {
  // The output format follows Accept, so it is part of the key.
  const accept = request.headers.get("Accept") ?? "";
  const format = accept.includes("image/avif") ? "avif" : accept.includes("image/webp") ? "webp" : "src";
  const key = new URL(request.url);
  key.searchParams.set("fmt", format);

  const cache = (caches as unknown as { default: Cache }).default;
  const hit = await cache.match(key.toString());
  if (hit) return hit;

  const response: Response = await handler.fetch(request, env, ctx);
  if (response.status !== 200) return response;

  const headers = new Headers(response.headers);
  if (!headers.has("Cache-Control")) headers.set("Cache-Control", `public, max-age=${WEEK}`);
  const kept = new Response(response.body, { status: 200, headers });
  ctx.waitUntil(cache.put(key.toString(), kept.clone()));
  return kept;
}

type Env = { PAYMENTS_CRON_SECRET?: string; NEXT_PUBLIC_SITE_URL?: string };

export default {
  async fetch(request: Request, env: unknown, ctx: Ctx) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/_next/image") {
      return cachedImage(request, env, ctx);
    }
    return handler.fetch(request, env, ctx);
  },

  // The cron in wrangler.jsonc: checks payments against the gateway.
  async scheduled(_event: unknown, env: Env, ctx: Ctx) {
    if (!env.PAYMENTS_CRON_SECRET) return;
    const site = env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") || "https://kuas-meda.yabtesfu.workers.dev";
    const request = new Request(`${site}/api/payments/reconcile`, {
      method: "POST",
      headers: { authorization: `Bearer ${env.PAYMENTS_CRON_SECRET}` },
    });
    ctx.waitUntil(handler.fetch(request, env, ctx));
  },
};
