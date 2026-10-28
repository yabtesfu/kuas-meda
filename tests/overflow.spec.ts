import { test, expect, devices, type Browser } from "@playwright/test";

/**
 * No public route may be wider than the viewport, on real WebKit and on
 * Chromium, at phone, tablet and desktop widths, in portrait and landscape.
 * iOS grows its layout viewport to the document's width, so even a block
 * that only waits off screen to slide in shows up as blank space on pinch.
 * The check runs right after load, before any scroll entrance has played,
 * and again after scrolling the page through.
 */
const PUBLIC_ROUTES = ["/", "/about", "/fields", "/login", "/signup", "/forgot-password", "/support", "/terms", "/privacy"];
// The consoles need a session. Save one from a logged in browser with
// `npx playwright codegen --save-storage=state.json <url>` and point
// STORAGE_STATE at the file; the player's routes are then checked too, and
// MOCK_ROLE lets a build with a mock session cover the other consoles.
const PLAYER_ROUTES = ["/dashboard/player", "/dashboard/player/matches", "/dashboard/player/payments", "/applications", "/messages", "/profile", "/groups", "/support", "/about"];
const OPERATOR_ROUTES = ["/dashboard/operator", "/dashboard/operator/calendar", "/dashboard/operator/groups", "/dashboard/operator/reports", "/dashboard/operator/profile", "/dashboard/operator/support", "/dashboard/operator/about"];
const ADMIN_ROUTES = ["/dashboard/admin", "/dashboard/admin/fields", "/dashboard/admin/operators", "/dashboard/admin/users", "/dashboard/admin/reports", "/dashboard/admin/activity", "/dashboard/admin/profile", "/dashboard/admin/about"];
const MOCK_ROLE = process.env.MOCK_ROLE;
const ROUTES =
  MOCK_ROLE === "field_operator" ? OPERATOR_ROUTES
  : MOCK_ROLE === "admin" ? ADMIN_ROUTES
  : MOCK_ROLE === "player" || process.env.STORAGE_STATE ? PLAYER_ROUTES
  : PUBLIC_ROUTES;
const SIZES: [number, number][] = [
  [320, 672], [360, 756], [375, 788], [390, 819], [414, 869], [430, 903], [480, 1008],
  [768, 1024], [1024, 900], [1280, 900], [1440, 900], [1920, 900],
  [844, 390],
];

const iphone = devices["iPhone 13"];

// Runs in the page: the document overflow and the unclipped elements past the
// viewport, so a failure names the culprit instead of a number.
function measure() {
  const vw = document.documentElement.clientWidth;
  const over = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - vw;
  const clipped = (el: Element) => {
    for (let a = el.parentElement; a && a !== document.documentElement; a = a.parentElement) {
      const o = getComputedStyle(a).overflowX;
      if (o !== "visible") return true;
    }
    return false;
  };
  const culprits: string[] = [];
  if (over > 1) {
    for (const el of document.querySelectorAll("body *")) {
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      const r = el.getBoundingClientRect();
      if (r.right <= vw + 1 || (r.width === 0 && r.height === 0) || clipped(el)) continue;
      const cls = typeof el.className === "string" ? el.className.trim().split(/\s+/).slice(0, 3).join(".") : "";
      culprits.push(`${el.tagName.toLowerCase()}${cls ? `.${cls}` : ""} right=${Math.round(r.right)} transform=${cs.transform}`);
      if (culprits.length >= 6) break;
    }
  }
  return { over, culprits };
}

async function openAt(browser: Browser, width: number, height: number) {
  const mobile = width < 1024;
  const context = await browser.newContext({
    viewport: { width, height },
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: mobile ? 3 : 1,
    userAgent: mobile ? iphone.userAgent : undefined,
    storageState: process.env.STORAGE_STATE,
  });
  if (MOCK_ROLE) {
    await context.addCookies([{ name: "mock-role", value: MOCK_ROLE, url: process.env.BASE_URL ?? "http://localhost:8787" }]);
  }
  await context.addInitScript(() => {
    try {
      sessionStorage.setItem("km-intro-seen", "1");
    } catch {}
  });
  return context;
}

for (const route of ROUTES) {
  for (const [width, height] of SIZES) {
    test(`${route} fits ${width}x${height}`, async ({ browser, baseURL }) => {
      const context = await openAt(browser, width, height);
      const page = await context.newPage();
      await page.goto(`${baseURL}${route}`, { waitUntil: "load" });
      await page.waitForTimeout(400);
      // A page measured without its stylesheet says nothing about layout.
      if ((await page.evaluate(() => document.styleSheets.length)) === 0) {
        await page.reload({ waitUntil: "load" });
        await page.waitForTimeout(400);
      }
      expect(await page.evaluate(() => document.styleSheets.length), "stylesheet loaded").toBeGreaterThan(0);

      const atLoad = await page.evaluate(measure);
      expect(atLoad.over, `at load: ${atLoad.culprits.join(" | ")}`).toBeLessThanOrEqual(1);

      await page.evaluate(async () => {
        const h = document.documentElement.scrollHeight;
        for (let y = 0; y < h; y += 500) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 60));
        }
        window.scrollTo(0, 0);
      });
      await page.waitForTimeout(600);

      const afterScroll = await page.evaluate(measure);
      expect(afterScroll.over, `after scrolling: ${afterScroll.culprits.join(" | ")}`).toBeLessThanOrEqual(1);
      await context.close();
    });
  }
}
