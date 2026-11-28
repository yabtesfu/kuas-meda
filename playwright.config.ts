import { defineConfig } from "@playwright/test";

/**
 * Layout checks against the Worker build. `npm run test:overflow` builds and
 * serves its own isolated preview. A
 * separately started server must use fictional test data (see docs/TESTING.md).
 * Browsers come from `npx playwright install webkit chromium` once.
 */
if (process.env.CI && process.env.KUAS_ALLOW_CI_TESTS !== "1") {
  throw new Error("Tests run locally. CI requires explicit user authorization and KUAS_ALLOW_CI_TESTS=1.");
}

const baseURL = process.env.BASE_URL ?? "http://localhost:8787";
const target = new URL(baseURL);
if (
  !["http:", "https:"].includes(target.protocol) ||
  !["localhost", "127.0.0.1", "[::1]"].includes(target.hostname) ||
  target.username || target.password
) {
  throw new Error("Browser tests require a loopback URL without credentials. See docs/TESTING.md.");
}

export default defineConfig({
  testDir: "tests",
  outputDir: "test-results",
  timeout: 120_000,
  retries: 0,
  reporter: "list",
  use: {
    baseURL,
  },
  projects: [
    { name: "webkit", use: { browserName: "webkit" } },
    { name: "chromium", use: { browserName: "chromium" } },
  ],
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: "npm run preview",
        url: "http://localhost:8787",
        reuseExistingServer: false,
        timeout: 600_000,
        env: {
          NEXT_PUBLIC_USE_SUPABASE: "false",
          NEXT_PUBLIC_SUPABASE_URL: "",
          NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
          SUPABASE_SERVICE_ROLE_KEY: "",
          BREVO_API_KEY: "",
        },
      },
});
