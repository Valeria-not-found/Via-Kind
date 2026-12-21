# KINDVA

**More than a CV. A better connection.**

KINDVA is a two-sided recruitment and professional-matching prototype. Candidates build a profile that goes beyond a CV (working style, goals, experience in their own words). Employers describe how they actually work (Workplace DNA, values vs. reality, team needs). Matching is explained, never collapsed into a single score, and never makes hiring decisions.

> This is a working prototype, not a production service. It is **not** certified as GDPR-compliant. See [Known limitations](#known-limitations).

## Run it

Requirements: **Node.js 22.5 or newer** (the prototype uses the built-in `node:sqlite` module).

```bash
npm install
npm run dev          # http://localhost:3000
```

No external services or API keys are needed. On the first request, a SQLite database is created at `data/kindva.db` and filled with realistic demo data.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server on port 3000 |
| `npm run build && npm start` | Production build and server |
| `npm run db:reset` | Delete the local database; it is re-seeded on the next request |
| `npm test` | Unit tests (matching engine, demo scenarios) |
| `npm run test:e2e` | Playwright end-to-end tests for Journeys A–F (starts its own server on port 3100 with a separate database; stop `npm run dev` first, since Next.js allows one dev server per folder) |
| `npm run test:rls` | Applies the Supabase migration to an in-memory Postgres and checks the row-level security rules |
| `npm run typecheck` / `npm run lint` | TypeScript and ESLint |

## Demo accounts

Every demo account uses the password **`kindva-demo`**. The sign-in page also has one-click demo buttons.

| Email | Role | Who |
| --- | --- | --- |
| `lena@kindva.demo` | Candidate | Lena Hoffmann, frontend developer and recent graduate (job seeker) |
| `elif@kindva.demo` | Candidate (employed) | Elif Demir, product designer at Atelier Loop. Use this account for monthly check-ins and growth |
| `jonas@kindva.demo` | Candidate | Operations analyst, logistics |
| `amara@kindva.demo` | Candidate | Data analyst |
| `mateo@kindva.demo` | Candidate | UX researcher |
| `sofia@kindva.demo` | Candidate | Project coordinator |
| `noah@kindva.demo` | Candidate | School leaver looking for an apprenticeship |
| `hr@northvale.demo` | Employer (owner) | Northvale Freight Systems, logistics |
| `people@atelierloop.demo` | Employer (owner) | Atelier Loop, design and research |
| `hello@fjordfield.demo` | Employer (owner) | Fjord & Field, software |

New accounts can be registered too. Verification and password-reset emails are not sent; they appear in the **demo outbox** at `/dev/outbox`, which is disabled in production builds unless `KINDVA_DEMO_OUTBOX=1`. Demo accounts cannot be deleted, so the demo data stays intact.

## What's in it

- **Candidates:** a 6-step onboarding (basics; background; a working-style questionnaire with "It depends", "Not sure" and "No preference" answers plus importance weighting; a simulated interview; review; visibility). Also a discovery feed, job and company pages, applying with per-application section sharing and consent, status tracking, withdrawal, messaging, a privacy centre (visibility, access log, consent history, JSON export, deletion), and monthly check-ins once employed.
- **Employers:** onboarding (company, Workplace DNA, priorities, values vs. reality, illustrative team profile, first job), dashboard overview, jobs with three separate recommendation categories, a candidate search with filters, side-by-side comparison (explicitly not a ranking), applications with status updates, messaging with interview invitations, company profile and posts, and settings.
- **Matching:** Direct, Complementary and Developmental compatibility are shown separately, with explanations and limitations. Qualifications are evaluated on their own. See [docs/MATCHING.md](docs/MATCHING.md).

More detail:
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): structure, security model and data.
- [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md): what is simulated and how to connect real services.

## Known limitations

- **Simulated features:**
  - The **AI interview** is a deterministic, rule-based interviewer, labelled as simulated in the UI. No language model is involved.
  - **CV upload** stores only the file name.
  - **Message attachments** store only metadata (name, type, size), after type and size validation.
  - **Emails** go to the demo outbox.
  - **Feed visuals** are designed compositions, not photos or videos.
- **Storage:** SQLite through `node:sqlite`, which Node still marks as experimental. That is fine for a single-instance demo but not for production. A Postgres/Supabase schema with row-level security is in `supabase/migrations/0001_init.sql`. It is tested against an in-memory Postgres (PGlite), **not** against a live Supabase project, and the app does not use it yet.
- **Partial:** sign-in, registration and password reset are rate-limited, but only in memory for a single process.
- **Not built:** distributed rate limiting, CSRF tokens beyond Next.js Server Action origin checks, background jobs (such as enforcing retention periods automatically), real push or email delivery.
- **Language:** English only. Text is centralised for translation, but no second language ships yet.
- **Legal:** privacy features are modelled on GDPR principles (consent, minimisation, access, export, deletion, retention), but the prototype is **not** legally reviewed or certified.
