import "server-only";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { SCHEMA_SQL } from "./schema";
import { seedDatabase } from "./seed";

type Row = Record<string, unknown>;

/**
 * Thin, typed wrapper around node:sqlite. All SQL uses bound parameters.
 * Swap this module for a Postgres client to move to Supabase.
 */
export interface Db {
  all<T = Row>(sql: string, ...params: unknown[]): T[];
  get<T = Row>(sql: string, ...params: unknown[]): T | undefined;
  run(sql: string, ...params: unknown[]): { changes: number };
  tx<T>(fn: () => T): T;
  raw: DatabaseSync;
}

const globalForDb = globalThis as unknown as { __kindvaDb?: Db };

function open(): Db {
  const file = process.env.KINDVA_DB_PATH ?? path.join(process.cwd(), "data", "kindva.db");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const raw = new DatabaseSync(file);
  raw.exec(SCHEMA_SQL);

  const norm = (params: unknown[]) =>
    params.map((p) => (p === undefined ? null : typeof p === "boolean" ? (p ? 1 : 0) : p)) as (string | number | null)[];

  let depth = 0;
  const db: Db = {
    raw,
    // node:sqlite returns null-prototype rows; copy them into plain objects so they
    // can be passed safely to Client Components and serialised.
    all: <T,>(sql: string, ...params: unknown[]) => raw.prepare(sql).all(...norm(params)).map((r) => ({ ...r })) as T[],
    get: <T,>(sql: string, ...params: unknown[]) => {
      const r = raw.prepare(sql).get(...norm(params));
      return (r ? { ...r } : undefined) as T | undefined;
    },
    run: (sql, ...params) => {
      const r = raw.prepare(sql).run(...norm(params));
      return { changes: Number(r.changes) };
    },
    tx: (fn) => {
      if (depth > 0) return fn();
      depth++;
      raw.exec("BEGIN");
      try {
        const out = fn();
        raw.exec("COMMIT");
        return out;
      } catch (e) {
        raw.exec("ROLLBACK");
        throw e;
      } finally {
        depth--;
      }
    },
  };

  const count = db.get<{ n: number }>("SELECT COUNT(*) AS n FROM users");
  if (!count || count.n === 0) seedDatabase(db);
  return db;
}

export function getDb(): Db {
  if (!globalForDb.__kindvaDb) globalForDb.__kindvaDb = open();
  return globalForDb.__kindvaDb;
}

export const id = () => crypto.randomUUID();
export const now = () => new Date().toISOString();
