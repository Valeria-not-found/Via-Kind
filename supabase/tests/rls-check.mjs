// Applies supabase/migrations/0001_init.sql to an in-memory Postgres (PGlite)
// with a stubbed Supabase auth schema, then checks the RLS rules as different users.
// Run: npm run test:rls
import { PGlite } from "@electric-sql/pglite";
import { citext } from "@electric-sql/pglite/contrib/citext";
import fs from "node:fs";
const db = await PGlite.create({ extensions: { citext } });
await db.exec(`
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create role anon nologin; create role authenticated nologin;
  grant usage on schema public, auth to anon, authenticated;
  alter default privileges in schema public grant all on tables to authenticated;
`);
await db.exec(fs.readFileSync(process.argv[2] ?? new URL("../migrations/0001_init.sql", import.meta.url), "utf8"));
await db.exec(`grant select, insert, update, delete on all tables in schema public to authenticated;`);
const C = "00000000-0000-0000-0000-00000000000c", E = "00000000-0000-0000-0000-00000000000e", O = "00000000-0000-0000-0000-00000000000f";
const CP = "10000000-0000-0000-0000-000000000001", CO = "20000000-0000-0000-0000-000000000001", CO2 = "20000000-0000-0000-0000-000000000002", J = "30000000-0000-0000-0000-000000000001";
await db.exec(`
  insert into auth.users values ('${C}'),('${E}'),('${O}');
  insert into users (id,email,role,full_name) values ('${C}','c@x.test','candidate','Cara'),('${E}','e@x.test','employer','Emil'),('${O}','o@x.test','employer','Otto');
  insert into candidate_profiles (id,user_id,status,contact_email,intro) values ('${CP}','${C}','draft','cara@private.test','hello');
  insert into companies (id,name,slug,status) values ('${CO}','Acme','acme','published'),('${CO2}','Other','other','published');
  insert into company_members values ('${CO}','${E}','owner',now()),('${CO2}','${O}','owner',now());
  insert into jobs (id,company_id,title,summary,description,responsibilities,experience_level,employment_type,location,work_arrangement) values ('${J}','${CO}','Dev','s','d','r','junior','full_time','Berlin','hybrid');
  insert into applications (id,job_id,candidate_id,status,consent_at) values ('40000000-0000-0000-0000-000000000001','${J}','${CP}','submitted',now());
  insert into application_shared_sections values ('40000000-0000-0000-0000-000000000001','skills');
  insert into candidate_skills (candidate_id,name,category) values ('${CP}','SQL','technical');
  insert into candidate_education (candidate_id,institution,qualification) values ('${CP}','Uni','BSc');
  insert into questionnaire_answers (candidate_id,question_id,value) values ('${CP}','q1',0.5);
  insert into checkins (candidate_id,period,answers_json,private_note,shared_summary,shared_with_company_id,shared_at) values ('${CP}','2026-11','{}','secret','Going well','${CO}',now());
  insert into checkins (candidate_id,period,answers_json,private_note) values ('${CP}','2026-10','{}','very secret');
`);
const as = async (uid, sql) => {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub','${uid}',false); set role authenticated;`);
  const r = await db.query(sql); await db.exec("reset role"); return r.rows;
};
const checks = [];
const t = async (name, uid, sql, expect) => { const rows = await as(uid, sql); const got = JSON.stringify(rows); const ok = expect(rows); checks.push(ok); console.log(ok ? "PASS" : "FAIL", name, ok ? "" : got); };
await t("employer sees shared skills", E, "select name from candidate_skills", r => r.length === 1);
await t("employer cannot see unshared education", E, "select * from candidate_education", r => r.length === 0);
await t("employer cannot read questionnaire answers", E, "select * from questionnaire_answers", r => r.length === 0);
await t("employer cannot read checkins table", E, "select * from checkins", r => r.length === 0);
await t("employer sees only the shared summary", E, "select * from shared_checkin_summaries", r => r.length === 1 && r[0].shared_summary === "Going well" && !("private_note" in r[0]));
await t("employer cannot read candidate_profiles directly", E, "select * from candidate_profiles", r => r.length === 0);
await t("view hides contact + unshared intro", E, "select contact_email, intro from employer_candidate_profiles", r => r.length === 1 && r[0].contact_email === null && r[0].intro === null);
await t("other company sees nothing (draft candidate)", O, "select * from employer_candidate_profiles", r => r.length === 0);
await t("other company sees no skills", O, "select * from candidate_skills", r => r.length === 0);
await t("other company sees no shared summaries", O, "select * from shared_checkin_summaries", r => r.length === 0);
await t("other company cannot see application", O, "select * from applications", r => r.length === 0);
await t("candidate sees own private data", C, "select (select count(*) from questionnaire_answers)::int q, (select count(*) from checkins)::int c", r => r[0].q === 1 && r[0].c === 2);
await t("candidate cannot see team profiles", C, "select * from team_profiles", r => r.length === 0);
// Withdrawal revokes access
await db.exec("update applications set status='withdrawn'");
await t("withdrawn: employer loses skills", E, "select * from candidate_skills", r => r.length === 0);
// Published + seeking + visible
await db.exec(`update candidate_profiles set status='published'; insert into profile_visibility values ('${CP}','education',true),('${CP}','contact',false);`);
await t("discoverable: other employer sees visible education", O, "select * from candidate_education", r => r.length === 1);
await t("discoverable: contact still hidden", O, "select contact_email from employer_candidate_profiles", r => r.length === 1 && r[0].contact_email === null);
await t("candidate cannot write into another table as employer", C, "select * from company_members", r => r.length === 0);
let denied = false; try { await as(E, `insert into checkins (candidate_id,period,answers_json) values ('${CP}','2026-12','{}')`); } catch { denied = true; }
checks.push(denied); console.log(denied ? "PASS" : "FAIL", "employer cannot insert a check-in for a candidate");
console.log(checks.every(Boolean) ? `ALL ${checks.length} RLS CHECKS PASSED` : "SOME CHECKS FAILED");
if (!checks.every(Boolean)) process.exit(1);
