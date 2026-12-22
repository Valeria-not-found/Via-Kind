import { describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
vi.mock("server-only", () => ({}));

const root = path.resolve(import.meta.dirname, "../../..");

describe("database layer", () => {
  it("converts ? placeholders to $n but leaves quoted text alone", async () => {
    const { toPgPlaceholders } = await import("../db");
    expect(toPgPlaceholders("SELECT * FROM t WHERE a = ? AND b = '?' AND c = ?")).toBe("SELECT * FROM t WHERE a = $1 AND b = '?' AND c = $2");
    expect(toPgPlaceholders(`SELECT "odd?col" FROM t WHERE x IN (?, ?)`)).toBe(`SELECT "odd?col" FROM t WHERE x IN ($1, $2)`);
  });

  it("keeps supabase/migrations/0001_init.sql in step with schema.ts", async () => {
    const { buildMigration } = await import("../../../scripts/db-migration.mjs");
    const current = fs.readFileSync(path.join(root, "supabase/migrations/0001_init.sql"), "utf8");
    expect(current, "Run: npm run db:migration").toBe(buildMigration());
  });

  it("applies the migration twice and enables row-level security on every table", async () => {
    const sql = fs.readFileSync(path.join(root, "supabase/migrations/0001_init.sql"), "utf8");
    const db = await PGlite.create();
    await db.exec("CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;");
    await db.exec(sql);
    // Simulate Supabase's default grants to its API roles, then re-apply (idempotent).
    await db.exec("GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;");
    await db.exec(sql);
    const { rows } = await db.query<{ relname: string; relrowsecurity: boolean }>(
      "SELECT c.relname, c.relrowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind = 'r'",
    );
    expect(rows.length).toBeGreaterThan(40);
    expect(rows.filter((r) => !r.relrowsecurity).map((r) => r.relname)).toEqual([]);
    // Supabase's public API roles get no table privileges.
    const grants = await db.query("SELECT 1 FROM information_schema.role_table_grants WHERE grantee IN ('anon','authenticated') AND table_schema = 'public'");
    expect(grants.rows).toEqual([]);
    await db.close();
  });
});
