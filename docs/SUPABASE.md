# Connecting KINDVA to Supabase

KINDVA uses PostgreSQL everywhere. Locally it runs PGlite (a Postgres inside the app) with no set-up. To keep data in Supabase instead, you set one connection string. KINDVA's own sign-in keeps working; moving to Supabase Auth is a separate, later step.

> **Status:** tested end to end against PostgreSQL 16, including the full Playwright suite, transactions and TLS certificate verification. It has **not** yet been run against a live Supabase project. Supabase's dashboard labels below may differ slightly from what you see.

## 1. Create the project

1. Sign in at [supabase.com](https://supabase.com) and create a new project. Choose a region close to your users; for EU users, an EU region.
2. Set a strong **database password** and store it in a password manager. You'll need it for the connection string. It can be reset later in the project's database settings.

## 2. Create the tables

Open the project's **SQL Editor**, paste the contents of [`supabase/migrations/0001_init.sql`](../supabase/migrations/0001_init.sql) and run it.

The script is safe to run more than once. It also:
- turns on row-level security for every table; and
- removes all table access from Supabase's public `anon` and `authenticated` roles.

So Supabase's automatic REST/GraphQL API cannot read or change KINDVA data, even with the project's public "anon" key. KINDVA connects as the database owner, which those rules don't restrict.

(If you skip this step, KINDVA creates the same tables itself on first start.)

## 3. Get the connection string and certificate

1. In the project dashboard, click **Connect** and copy a connection string. Replace `[YOUR-PASSWORD]` with your database password.
   - Running KINDVA as a normal server (`npm start`, a VM or a container): use the **Session pooler** string.
   - Deploying to a serverless host such as Vercel: use the **Transaction pooler** string (port 6543), and set `DATABASE_POOL_MAX=1`.
   - The *direct* connection may only work over IPv6; the pooler strings also work over IPv4.
2. In the project's database settings, find **SSL configuration** and download the CA certificate. KINDVA uses it to check that it is really talking to Supabase.

## 4. Configure KINDVA

Create a file called `.env.local` in the project folder. It is git-ignored, so it is never committed. Never paste these values into a chat, an issue or a commit.

```bash
DATABASE_URL=postgresql://postgres.<project-ref>:<password>@<pooler-host>:5432/postgres
# The CA certificate you downloaded (move the file into the KINDVA folder):
DATABASE_SSL_CA_FILE=prod-ca-2021.crt
# On a host without files, paste the certificate's text instead, with each
# line break written as \n:
# DATABASE_SSL_CA="-----BEGIN CERTIFICATE-----\n...\n-----END CERTIFICATE-----"
# Load the demo accounts and data into the empty database (optional):
KINDVA_SEED_DEMO=1
# You applied the migration yourself in step 2, so the app needn't run DDL:
KINDVA_SKIP_SCHEMA=1
```

With a certificate set (`DATABASE_SSL_CA_FILE` or `DATABASE_SSL_CA`), KINDVA always uses an encrypted connection and checks the server's certificate against that CA. If the CA doesn't match, it refuses to connect. KINDVA never switches certificate checks off.

**Demo data on a public site:** the demo accounts share a published password (`kindva-demo`). That's fine for a demo deployment, but leave `KINDVA_SEED_DEMO` unset for anything holding real people's data.

## 5. Start and check

```bash
npm run build
npm start
```

Open the site and sign in. With `KINDVA_SEED_DEMO=1`, use `lena@kindva.demo` / `kindva-demo`. In Supabase's **Table Editor** you should now see rows in `users`, `jobs` and the other tables.

To run the automated checks against a **disposable** Supabase database (they create test data). The end-to-end suite deliberately ignores `DATABASE_URL` in `.env.local` and only uses `E2E_DATABASE_URL`:

```bash
TEST_DATABASE_URL="<connection string>" DATABASE_SSL_CA_FILE=prod-ca-2021.crt npx vitest run src/server/__tests__/transactions.test.ts
E2E_DATABASE_URL="<connection string>" DATABASE_SSL_CA_FILE=prod-ca-2021.crt npm run test:e2e
```

## Changing the schema later

Edit `src/server/db/schema.ts`, then run `npm run db:migration` to regenerate `supabase/migrations/0001_init.sql`. A unit test fails if you forget. Keep schema changes additive and idempotent (`ADD COLUMN IF NOT EXISTS` and similar), or add numbered migration files for changes that can't be.

## Troubleshooting

| Message | Likely cause |
| --- | --- |
| `unable to verify the first certificate` / `self-signed certificate in certificate chain` | The certificate is missing, incomplete, or from a different project. Download it again from the database settings. |
| `password authentication failed` | Wrong database password in `DATABASE_URL`, or the user name lacks the `.<project-ref>` suffix that pooler strings need. |
| `ENETUNREACH` / timeouts on the direct connection | Your network has no IPv6; use a pooler string instead. |
| Warning: `DATABASE_URL points to a remote server without TLS` | No certificate is set, so the connection may be unencrypted. Set `DATABASE_SSL_CA_FILE`. |
