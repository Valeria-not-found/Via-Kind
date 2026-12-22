import { beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

// Runs on in-memory PGlite by default. Set TEST_DATABASE_URL to run the same
// checks through the production `pg` driver against a real (disposable!) database.
let db: import("../db").Db;
let userId: string;

beforeAll(async () => {
  if (process.env.TEST_DATABASE_URL) {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
    process.env.KINDVA_SEED_DEMO = "1";
  } else process.env.KINDVA_DB_PATH = ":memory:";
  db = (await import("../db")).getDb();
  userId = (await db.get<{ id: string }>("SELECT id FROM users WHERE email = 'lena@kindva.demo'"))!.id;
});

const count = async (marker: string) =>
  Number((await db.get<{ n: number }>("SELECT COUNT(*) AS n FROM deletion_requests WHERE target_id = ?", marker))!.n);
const insert = (marker: string) =>
  db.run("INSERT INTO deletion_requests (id,user_id,scope,target_id,status,created_at) VALUES (?,?,?,?,?,?)", crypto.randomUUID(), userId, "test", marker, "pending", new Date().toISOString());

describe("transactions", () => {
  it("commits everything when the callback succeeds", async () => {
    const m = crypto.randomUUID();
    await db.tx(async () => {
      await insert(m);
      await insert(m);
    });
    expect(await count(m)).toBe(2);
  });

  it("rolls back every statement, including nested transactions, when the callback throws", async () => {
    const m = crypto.randomUUID();
    await expect(
      db.tx(async () => {
        await insert(m);
        await db.tx(async () => insert(m)); // nested: joins the outer transaction
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    expect(await count(m)).toBe(0);
  });

  it("returns COUNT(*) as a number and reports affected rows", async () => {
    const m = crypto.randomUUID();
    await insert(m);
    const r = await db.run("UPDATE deletion_requests SET status = 'completed' WHERE target_id = ?", m);
    expect(r.changes).toBe(1);
    expect(typeof (await db.get<{ n: unknown }>("SELECT COUNT(*) AS n FROM users"))!.n).toBe("number");
  });
});
