import { defineConfig } from "@playwright/test";

/**
 * Layout checks against the Worker build. `npm run test:overflow` builds and
 * serves the preview itself unless a server already answers on 8787; set
 * BASE_URL to point the checks at another origin, such as the live site.
 * Browsers come from `npx playwright install webkit chromium` once.
 */
export default defineConfig({
  testDir: "tests",
  timeout: 120_000,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:8787",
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
        reuseExistingServer: true,
        timeout: 600_000,
      },
});
