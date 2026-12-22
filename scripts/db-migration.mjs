// Writes supabase/migrations/0001_init.sql from src/server/db/schema.ts, so the
// migration you apply to Supabase is exactly the schema the app uses.
// Usage: npm run db:migration            (write the file)
//        npm run db:migration -- --check (fail if the file is out of date)
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, "supabase/migrations/0001_init.sql");

export function buildMigration() {
  const src = fs.readFileSync(path.join(root, "src/server/db/schema.ts"), "utf8");
  const start = src.indexOf("/* sql */ `");
  const end = src.lastIndexOf("`;");
  if (start < 0 || end < 0) throw new Error("Could not find SCHEMA_SQL in schema.ts");
  const sql = src.slice(start + "/* sql */ `".length, end).trim();
  return `-- KINDVA database schema for Supabase (or any PostgreSQL 15+).
--
-- GENERATED from src/server/db/schema.ts by \`npm run db:migration\`. Do not edit
-- by hand: change schema.ts and regenerate.
--
-- Apply it in the Supabase SQL editor, or with:
--   psql "$DATABASE_URL" -f supabase/migrations/0001_init.sql
-- Every statement is idempotent, so running it twice is safe. The app also
-- applies it on start-up unless KINDVA_SKIP_SCHEMA=1.

${sql}
`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const sql = buildMigration();
  if (process.argv.includes("--check")) {
    const current = fs.existsSync(out) ? fs.readFileSync(out, "utf8") : "";
    if (current !== sql) {
      console.error("supabase/migrations/0001_init.sql is out of date. Run: npm run db:migration");
      process.exit(1);
    }
    console.log("Migration is up to date.");
  } else {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, sql);
    console.log("Wrote supabase/migrations/0001_init.sql");
  }
}
