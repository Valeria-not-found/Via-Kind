# Architecture

## Stack

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | Next.js 16 (App Router, Server Components, Server Actions), React 19, TypeScript | One codebase for UI and server logic; data never has to be exposed through a public API |
| Styling | Tailwind CSS v4 with brand tokens in `src/app/globals.css` | Consistent design system: ivory, navy, blue, lavender, sage; Manrope and Inter |
| Validation | Zod (server side, in every action) | Client checks are for UX only; the server re-validates everything |
| Storage (prototype) | SQLite through `node:sqlite` (`data/kindva.db`) | Zero set-up and no external services; seeded automatically |
| Storage (planned) | Postgres on Supabase: `supabase/migrations/0001_init.sql` | Managed auth, row-level security, private object storage |
| Tests | Vitest (unit), Playwright (end-to-end), PGlite (RLS checks) | |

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

## Moving to Supabase

`supabase/migrations/0001_init.sql` mirrors the SQLite schema with:
- uuid keys;
- `users.id` referencing `auth.users`, so Supabase Auth replaces the prototype's sessions, tokens and outbox;
- `timestamptz`, `boolean` and `jsonb` types;
- **row-level security on every table**.

Two security-barrier views give employers a filtered window:
- `employer_candidate_profiles` (contact and unshared sections are nulled);
- `shared_checkin_summaries` (no answers or private notes).

`npm run test:rls` applies the migration to an in-memory Postgres (PGlite) with a stubbed `auth` schema and runs 18 access checks. For example: an employer cannot read questionnaire answers, check-ins or unshared sections; withdrawing an application revokes access; another company sees nothing.

The migration has **not** been run against a live Supabase project, and the app still uses SQLite. Switching means rewriting `src/server/db` and `src/server/repo` to use the Supabase client, with server-side calls using the user's JWT so that RLS applies.
