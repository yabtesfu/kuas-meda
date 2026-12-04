// Fetches Telebirr receipt pages for the website, which Telebirr refuses
// because it runs outside Ethiopia. Run it on any computer in Ethiopia that
// stays on, and expose it with a Cloudflare Tunnel:
//
//   TELEBIRR_RELAY_KEY=<long random text> node scripts/telebirr-relay.mjs
//   cloudflared tunnel --url http://localhost:8790
//
// Then set TELEBIRR_RELAY_URL (the tunnel's https address) and the same
// TELEBIRR_RELAY_KEY on the Worker. It only ever asks Telebirr for one
// receipt by its 10 character number, so it cannot be used to reach anything else.

import { createServer } from "node:http";
import { timingSafeEqual } from "node:crypto";

const KEY = process.env.TELEBIRR_RELAY_KEY ?? "";
const PORT = Number(process.env.PORT ?? 8790);
if (KEY.length < 24) {
  console.error("Set TELEBIRR_RELAY_KEY to at least 24 random characters.");
  process.exit(1);
}

const keyOk = (given) => {
  const a = Buffer.from(String(given ?? ""));
  const b = Buffer.from(KEY);
  return a.length === b.length && timingSafeEqual(a, b);
};

// Thirty lookups a minute is far more than real payments need.
let window = Date.now();
let count = 0;

createServer(async (req, res) => {
  const ref = req.url?.match(/^\/receipt\/([A-Z0-9]{10})$/)?.[1];
  if (req.method !== "GET" || !ref) return res.writeHead(404).end();
  if (!keyOk(req.headers["x-relay-key"])) return res.writeHead(401).end();
  if (Date.now() - window > 60_000) [window, count] = [Date.now(), 0];
  if (++count > 30) return res.writeHead(429).end();

  // Ethio Telecom sometimes drops a first connection, so one retry.
  const ask = () =>
    fetch(`https://transactioninfo.ethiotelecom.et/receipt/${ref}`, {
      headers: { Accept: "text/html", "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
      signal: AbortSignal.timeout(6_000),
    });
  try {
    const answer = await ask().catch(ask);
    const html = (await answer.text()).slice(0, 400_000);
    console.log(new Date().toISOString(), ref, answer.status);
    res.writeHead(answer.ok ? 200 : 502, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }).end(html);
  } catch (error) {
    console.log(new Date().toISOString(), ref, "failed", error?.name);
    res.writeHead(504).end();
  }
}).listen(PORT, () => console.log(`Telebirr relay on http://localhost:${PORT}`));
