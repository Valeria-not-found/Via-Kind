import { describe, expect, it, vi, beforeAll } from "vitest";
vi.mock("server-only", () => ({}));

let matchFor: typeof import("../repo/matching").matchFor;
let db: import("../db").Db;
const cand = async (email: string) => (await db.get<{ id: string }>("SELECT p.id FROM candidate_profiles p JOIN users u ON u.id=p.user_id WHERE u.email=?", email))!.id;
const company = async (slug: string) => (await db.get<{ id: string }>("SELECT id FROM companies WHERE slug=?", slug))!.id;
const job = async (title: string) => (await db.get<{ id: string }>("SELECT id FROM jobs WHERE title=?", title))!.id;

beforeAll(async () => {
  process.env.KINDVA_DB_PATH = ":memory:";
  ({ matchFor } = await import("../repo/matching"));
  db = (await import("../db")).getDb();
});

describe("demo data demonstrates the three kinds of compatibility", () => {
  it("Jonas is a strong direct match for Northvale's Operations Analyst", async () => {
    const m = (await matchFor(await cand("jonas@kindva.demo"), await company("northvale"), await job("Operations Analyst")))!;
    expect(m.direct.band).toBe("strong");
    expect(m.qualifications.status).not.toBe("missing_required");
  });

  it("Amara has lower direct compatibility but a strong complementary contribution at Northvale", async () => {
    const amara = (await matchFor(await cand("amara@kindva.demo"), await company("northvale"), await job("Operations Analyst")))!;
    const jonas = (await matchFor(await cand("jonas@kindva.demo"), await company("northvale"), await job("Operations Analyst")))!;
    expect(amara.direct.score!).toBeLessThan(jonas.direct.score!);
    expect(["low", "partial"]).toContain(amara.direct.band);
    expect(amara.complementary.status).toBe("identified");
    expect(amara.complementary.strength).toBe("strong");
    expect(jonas.complementary.status).toBe("none");
    expect(amara.qualifications.status).toBe("meets_required"); // lacks preferred Power BI
  });

  it("Mateo is a strong direct match for Atelier Loop", async () => {
    const m = (await matchFor(await cand("mateo@kindva.demo"), await company("atelier-loop"), await job("Junior UX Researcher")))!;
    expect(m.direct.band).toBe("strong");
  });

  it("Sofia brings a complementary contribution to Atelier Loop", async () => {
    const m = (await matchFor(await cand("sofia@kindva.demo"), await company("atelier-loop"), await job("Product Operations Coordinator")))!;
    expect(m.complementary.status).toBe("identified");
    expect(m.development.matched.map((x) => x.key)).toContain("leadership");
  });

  it("Noah, with little experience, has a strong developmental match for the apprenticeship and partial data is handled", async () => {
    const m = (await matchFor(await cand("noah@kindva.demo"), await company("fjord-field"), await job("Apprentice Application Developer")))!;
    expect(m.development.band).toBe("strong");
    expect(m.direct.confidence).not.toBe("high");
    expect(m.direct.dimensions.filter((d) => d.status === "missing").length).toBeGreaterThan(0);
    expect(m.qualifications.status).not.toBe("missing_required");
  });

  it("Lena matches Fjord & Field well, and Mateo lacks required skills for the Operations Analyst role", async () => {
    const lena = (await matchFor(await cand("lena@kindva.demo"), await company("fjord-field"), await job("Full-stack Developer")))!;
    expect(["strong", "good"]).toContain(lena.direct.band);
    const mateo = (await matchFor(await cand("mateo@kindva.demo"), await company("northvale"), await job("Operations Analyst")))!;
    expect(mateo.qualifications.status).toBe("missing_required");
  });

  it("prints a summary table", async () => {
    const rows: string[] = [];
    for (const e of ["lena", "jonas", "amara", "mateo", "sofia", "noah"]) for (const [slug, jt] of [["northvale", "Operations Analyst"], ["atelier-loop", "Junior UX Researcher"], ["atelier-loop", "Product Operations Coordinator"], ["fjord-field", "Full-stack Developer"], ["fjord-field", "Apprentice Application Developer"]]) {
      const m = (await matchFor(await cand(`${e}@kindva.demo`), await company(slug), await job(jt)))!;
      rows.push(`${e.padEnd(6)} ${jt.padEnd(32)} direct=${m.direct.score?.toFixed(2) ?? " -- "} ${m.direct.band.padEnd(8)} comp=${(m.complementary.strength ?? m.complementary.status).padEnd(9)} dev=${m.development.score?.toFixed(2)} qual=${m.qualifications.status}`);
    }
    console.log(rows.join("\n"));
  });
});
