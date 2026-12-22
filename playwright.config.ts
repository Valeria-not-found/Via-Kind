import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests for journeys A–F. They run against their own database
 * (data/e2e-pglite, recreated and re-seeded for every run) on port 3100, so the
 * development database is never touched.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 180_000,
  expect: { timeout: 20_000 },
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3100",
    trace: "off",
    viewport: { width: 1280, height: 900 },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 } } }],
  webServer: {
    command: "rm -rf data/e2e-pglite && KINDVA_DB_PATH=data/e2e-pglite npx next dev -p 3100",
    url: "http://localhost:3100",
    reuseExistingServer: false,
    timeout: 180_000,
    // Never run the suite against the database in .env.local by accident: it
    // creates test data. To test a disposable Postgres/Supabase database, set
    // E2E_DATABASE_URL explicitly.
    env: {
      DATABASE_URL: process.env.E2E_DATABASE_URL ?? "",
      ...(process.env.E2E_DATABASE_URL ? { KINDVA_SEED_DEMO: "1" } : {}),
    },
  },
});
