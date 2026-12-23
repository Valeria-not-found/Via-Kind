# Architecture

## Stack

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | Next.js 16 (App Router, Server Components, Server Actions), React 19, TypeScript | One codebase for UI and server logic; data never has to be exposed through a public API |
| Styling | Tailwind CSS v4 with brand tokens in `src/app/globals.css` | Consistent design system: ivory, navy, blue, lavender, sage; Manrope and Inter |
| Validation | Zod (server side, in every action) | Client checks are for UX only; the server re-validates everything |
| Storage (local) | PostgreSQL via PGlite, in-process (`data/pglite`) | Zero set-up; seeded automatically; the same SQL dialect as production |
| Storage (production) | Supabase or any PostgreSQL 15+, via `DATABASE_URL` and the `pg` driver | Managed, backed-up Postgres; see docs/SUPABASE.md |
| Tests | Vitest (unit, incl. transactions on both drivers), Playwright (end-to-end), PGlite (RLS checks) | |

## Folder layout

```
src/
  app/                    routes (App Router)
    (auth)/               login, register, verify, reset
    candidate/onboarding  6-step candidate onboarding
    candidate/(app)/      candidate app: home, discover, jobs, applications, messages, growth, privacy, ...
    employer/onboarding   6-step employer onboarding
    employer/(app)/       employer dashboard: overview, jobs, candidates, applications, messages, company, DNA, team, settings
    actions/              Server Actions ("use server"): the only write paths
    dev/outbox            demo email outbox (disabled in production)
  components/             UI components (brand, ui primitives, feature components)
  content/                questionnaire, sections, check-in questions, onboarding steps
  lib/
    matching/             pure, tested matching engine (no I/O)
    ai/interview.ts       simulated interviewer behind an InterviewProvider interface
    i18n/                 UI strings (English)
    validation.ts         shared Zod schemas and upload limits
  server/                 server-only code (import "server-only")
    auth/                 password hashing (scrypt), sessions, role guards, rate limiting
    db/                   schema, connection, seed
    repo/                 data access and authorisation-aware queries
supabase/                 Postgres migration with RLS, plus an RLS check script
e2e/                      Playwright journeys A–F
```

## Security model

- **Authentication:** email and password with scrypt hashes. The session token is a random 32-byte value in an `httpOnly`, `SameSite=Lax` cookie (`Secure` in production). Only its SHA-256 hash is stored. Email verification and password reset use single-use, expiring tokens. Sign-in, registration and reset are rate-limited, in memory and per process.
- **Authorisation on the server:** every page and action calls `requireCandidate()` or `requireEmployer()`, and repository functions scope every query to the signed-in user or company. Hiding a button is never the only protection. Employer roles (owner, admin, recruiter, viewer) are checked in actions that change company data.
- **Section-level access to candidate data:** `employerAccess(companyId, candidateId)` in `src/server/repo/applications.ts` decides which profile sections an employer may see:
  - the sections the candidate shared on a live (not withdrawn) application to that company; plus
  - the sections the candidate made visible, if their profile is published and they are seeking work.

  Withdrawing an application removes the access it granted. Contact details are shown only if the candidate chose to.
- **Never shared:** raw questionnaire answers, interview transcripts, monthly check-in answers and private notes. Employers see check-ins only as a summary the employee wrote and explicitly chose to share, and the employee can unshare it.
- **Transparency:** each time an employer views a profile, an entry is written to `data_access_log` (deduplicated per hour). Candidates can read it in their privacy centre.
- **No protected characteristics:** the data model has no fields for age, gender, ethnicity, religion, disability, health or sexual orientation, and matching never infers them.
- **Uploads:** checked against an allow-list (PDF, DOCX, PNG, JPEG) with a 5 MB limit on the server. Only metadata is stored in the prototype. Real storage must be private; see INTEGRATIONS.md.
- **Redirects:** the `next` parameter at login and notification links accept internal paths only.
- **Headers:** `next.config.ts` sets `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` and `Permissions-Policy`.
- **Logs:** application code does not log personal data.
- **Secrets:** the prototype needs none. In production, keep secrets in environment variables. A Supabase service-role key must only ever be read on the server; never prefix it with `NEXT_PUBLIC_`.

## Data and privacy

- **Consent:** each application stores which sections were shared and when consent was given, and a consent record is written. Visibility changes are recorded too.
- **Retention:** each company has a retention period (default 6 months), shown to candidates. Applications carry a `retention_until` date. Automatic deletion when it passes is **not** implemented yet; it needs a scheduled job.
- **Export:** `/candidate/privacy/export` returns the candidate's data as JSON.
- **Deletion:** candidates can delete their check-ins, their interview data, or their whole account. Account deletion anonymises the user row, withdraws open applications and deletes profile data. Demo accounts are protected.

## Database

`src/server/db/index.ts` is the only module that talks to the database. Every query uses bound parameters (`?`, converted to `$1, $2, …`). It has two drivers with one SQL dialect:

- **`DATABASE_URL` set:** a connection pool to PostgreSQL through `pg` (Supabase, or any Postgres 15+). TLS is verified as configured in the connection string; a provider CA can be supplied as a file (`DATABASE_SSL_CA_FILE`) or as text (`DATABASE_SSL_CA`). Verification is never switched off in code.
- **Otherwise:** PGlite, a full Postgres compiled to WebAssembly that runs inside the Node process and stores data in `data/pglite`.

Transactions use `db.tx(async () => …)`. Queries made anywhere inside the callback join the transaction automatically (through `AsyncLocalStorage`), nested calls join the outer one, and any error rolls back everything.

The schema lives in `src/server/db/schema.ts`. `npm run db:migration` writes the same SQL to `supabase/migrations/0001_init.sql`, and a unit test fails if the two differ. The schema:
- is idempotent, and the app applies it on start-up unless `KINDVA_SKIP_SCHEMA=1`;
- **enables row-level security on every table and revokes all privileges from Supabase's `anon` and `authenticated` roles**. Supabase's auto-generated Data API therefore cannot read or change anything, even with the public anon key. KINDVA connects as the table owner, which row-level security does not restrict.

Demo data is seeded automatically into an empty local database. On a real database it is seeded only with `KINDVA_SEED_DEMO=1`.

## Next step: Supabase Auth

Sign-in is still KINDVA's own (scrypt passwords, hashed session tokens). `supabase/future/supabase-auth-rls.sql` is the planned schema for moving to Supabase Auth: uuid ids referencing `auth.users`, plus row-level security policies per user, with security-barrier views for employers. `npm run test:rls` applies it to PGlite with a stubbed `auth` schema and runs 18 access checks. For example, an employer cannot read questionnaire answers, check-ins or unshared sections, and withdrawing an application revokes access. With Supabase Auth, the server would query with the user's JWT so those policies apply as a second layer of defence.
