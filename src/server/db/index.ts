import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import fs from "node:fs";
import path from "node:path";
import { SCHEMA_SQL } from "./schema";
import { seedDatabase } from "./seed";

type Row = Record<string, unknown>;

/**
 * The app's only way to talk to the database. All SQL uses bound parameters
 * (`?` placeholders, converted to Postgres `$1, $2, …`).
 *
 * Two drivers, one SQL dialect (PostgreSQL):
 *  - DATABASE_URL set  → a pooled connection to Postgres, e.g. Supabase.
 *  - otherwise         → PGlite, an in-process Postgres stored in data/pglite,
 *                        so local development needs no set-up at all.
 */
export interface Db {
  all<T = Row>(sql: string, ...params: unknown[]): Promise<T[]>;
  get<T = Row>(sql: string, ...params: unknown[]): Promise<T | undefined>;
  run(sql: string, ...params: unknown[]): Promise<{ changes: number }>;
  /** Runs `fn` in a transaction. Queries made inside it (at any depth) join it. */
  tx<T>(fn: () => Promise<T>): Promise<T>;
}

interface Conn {
  query(sql: string, params: unknown[]): Promise<{ rows: Row[]; changes: number }>;
}
interface Driver {
  kind: "postgres" | "pglite";
  base: Conn;
  transaction<T>(fn: (c: Conn) => Promise<T>): Promise<T>;
  exec(sql: string): Promise<void>;
}

/** Converts `?` placeholders to `$n`, leaving quoted strings and identifiers alone. */
export function toPgPlaceholders(sql: string): string {
  let out = "";
  let n = 0;
  let quote: string | null = null;
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (quote) {
      out += ch;
      if (ch === quote) quote = null;
    } else if (ch === "'" || ch === '"') {
      quote = ch;
      out += ch;
    } else if (ch === "?") {
      out += `$${++n}`;
    } else out += ch;
  }
  return out;
}

const normParams = (params: unknown[]) =>
  params.map((p) => (p === undefined ? null : typeof p === "boolean" ? (p ? 1 : 0) : p));

/* ── Drivers ───────────────────────────────────────────────────────────── */

async function postgresDriver(url: string): Promise<Driver> {
  const pg = (await import("pg")).default;
  // COUNT(*) and SUM() return bigint/numeric; the app expects plain numbers.
  pg.types.setTypeParser(20, (v) => Number(v));
  pg.types.setTypeParser(1700, (v) => Number(v));
  // TLS is verified as configured in DATABASE_URL. For providers with their own
  // CA (Supabase), supply its CA certificate (see below). Verification is
  // never switched off here.
  // The CA can be given as a file path (DATABASE_SSL_CA_FILE, e.g. the
  // prod-ca-2021.crt Supabase lets you download) or as text (DATABASE_SSL_CA).
  const caFile = process.env.DATABASE_SSL_CA_FILE;
  const ca = caFile
    ? fs.readFileSync(path.resolve(process.cwd(), caFile), "utf8")
    : process.env.DATABASE_SSL_CA?.replace(/\\n/g, "\n");
  const parsed = new URL(url);
  if (ca) {
    // An sslmode in the URL would override the ssl option below; with a CA we
    // always want full verification against it.
    parsed.searchParams.delete("sslmode");
    parsed.searchParams.delete("sslrootcert");
  } else if (!/^(localhost|127\.0\.0\.1|::1|\[::1\])$/.test(parsed.hostname) && !parsed.searchParams.get("sslmode")) {
    console.warn("KINDVA: DATABASE_URL points to a remote server without TLS. Set DATABASE_SSL_CA_FILE (see docs/SUPABASE.md).");
  }
  const pool = new pg.Pool({
    connectionString: parsed.toString(),
    max: Number(process.env.DATABASE_POOL_MAX ?? 5),
    ...(ca ? { ssl: { ca, rejectUnauthorized: true } } : {}),
  });
  const wrap = (c: { query: (s: string, p: unknown[]) => Promise<{ rows: Row[]; rowCount: number | null }> }): Conn => ({
    query: async (s, p) => {
      const r = await c.query(s, p);
      return { rows: r.rows, changes: r.rowCount ?? 0 };
    },
  });
  return {
    kind: "postgres",
    base: wrap(pool),
    exec: async (s) => void (await pool.query(s)),
    transaction: async (fn) => {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const out = await fn(wrap(client));
        await client.query("COMMIT");
        return out;
      } catch (e) {
        await client.query("ROLLBACK").catch(() => {});
        throw e;
      } finally {
        client.release();
      }
    },
  };
}

async function pgliteDriver(dir: string): Promise<Driver> {
  const { PGlite } = await import("@electric-sql/pglite");
  // ":memory:" (used by the unit tests) keeps the whole database in memory.
  const inMemory = dir === ":memory:" || dir.startsWith("memory://");
  if (!inMemory) fs.mkdirSync(dir, { recursive: true });
  const parsers = { 20: (v: string) => Number(v), 1700: (v: string) => Number(v) };
  const db = await PGlite.create(inMemory ? "memory://" : dir, { parsers });
  type Q = { query: (s: string, p: unknown[]) => Promise<{ rows: unknown[]; affectedRows?: number }> };
  const wrap = (c: Q): Conn => ({
    query: async (s, p) => {
      const r = await c.query(s, p);
      return { rows: r.rows as Row[], changes: r.affectedRows ?? 0 };
    },
  });
  return {
    kind: "pglite",
    base: wrap(db),
    exec: async (s) => void (await db.exec(s)),
    transaction: (fn) => db.transaction((tx) => fn(wrap(tx))),
  };
}

/* ── Connection, schema and seed ───────────────────────────────────────── */

const txConn = new AsyncLocalStorage<Conn>();
const globalForDb = globalThis as unknown as { __kindvaDb?: Promise<Driver> };

async function open(): Promise<Driver> {
  const url = process.env.DATABASE_URL;
  const driver = url
    ? await postgresDriver(url)
    : await pgliteDriver(process.env.KINDVA_DB_PATH ?? path.join(process.cwd(), "data", "pglite"));
  // The schema is idempotent (CREATE … IF NOT EXISTS). On a managed database you
  // can apply supabase/migrations/0001_init.sql yourself and set
  // KINDVA_SKIP_SCHEMA=1 so the app never runs DDL.
  if (process.env.KINDVA_SKIP_SCHEMA !== "1") await driver.exec(SCHEMA_SQL);
  const { rows } = await driver.base.query("SELECT COUNT(*) AS n FROM users", []);
  const empty = Number(rows[0]?.n ?? 0) === 0;
  // Demo data is always seeded locally; on a real database only when asked.
  const seed = driver.kind === "pglite" ? process.env.KINDVA_SEED_DEMO !== "0" : process.env.KINDVA_SEED_DEMO === "1";
  if (empty && seed) await seedDatabase(makeDb(Promise.resolve(driver)));
  return driver;
}

function makeDb(ready: Promise<Driver>): Db {
  const query = async (sql: string, params: unknown[]) => {
    const conn = txConn.getStore() ?? (await ready).base;
    return conn.query(toPgPlaceholders(sql), normParams(params));
  };
  return {
    all: async <T,>(sql: string, ...params: unknown[]) => (await query(sql, params)).rows.map((r) => ({ ...r })) as T[],
    get: async <T,>(sql: string, ...params: unknown[]) => {
      const r = (await query(sql, params)).rows[0];
      return (r ? { ...r } : undefined) as T | undefined;
    },
    run: async (sql, ...params) => ({ changes: (await query(sql, params)).changes }),
    tx: async (fn) => {
      if (txConn.getStore()) return fn();
      return (await ready).transaction((conn) => txConn.run(conn, fn));
    },
  };
}

let dbInstance: Db | undefined;

export function getDb(): Db {
  if (!globalForDb.__kindvaDb) {
    globalForDb.__kindvaDb = open();
    // If opening fails, allow a retry on the next request instead of caching the error.
    globalForDb.__kindvaDb.catch(() => (globalForDb.__kindvaDb = undefined));
    dbInstance = undefined;
  }
  dbInstance ??= makeDb(globalForDb.__kindvaDb);
  return dbInstance;
}

export const id = () => crypto.randomUUID();
export const now = () => new Date().toISOString();
