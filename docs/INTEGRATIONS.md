# Integrations: what is real, what is simulated

KINDVA runs entirely locally. **No external service is connected, and no API keys are included or required.** Every simulated feature is labelled as simulated in the UI.

| Feature | Status in the prototype | To make it real |
| --- | --- | --- |
| Interview ("AI interview" step) | **Simulated.** `SimulatedInterviewer` in `src/lib/ai/interview.ts` asks scripted follow-up questions and picks out strengths with keyword patterns. The UI says it is simulated and does not use a real AI model. | Implement the `InterviewProvider` interface with a language-model client, chosen in `getInterviewProvider()` (for example `INTERVIEW_PROVIDER=llm`). Keep the API key server-side. Keep the guard-rails: no personality diagnosis, no inference of protected characteristics, and candidate review and approval of every output. |
| CV upload | **Simulated:** stores the file name only. | Private object storage (see below), plus optional parsing whose results the candidate confirms. |
| Message attachments | **Metadata only:** name, type and size. Type (PDF, DOCX, PNG, JPEG) and size (≤ 5 MB) are validated on the server. | Upload to a *private* bucket. Serve through short-lived signed URLs after checking that the requester takes part in the conversation. Scan for malware. |
| Email (verification, password reset, notifications) | **Simulated:** written to the demo outbox at `/dev/outbox`. | A transactional email provider called from the server, with its key in an environment variable. Respect the per-user notification preferences that already exist. |
| Push notifications | Not built. In-app notifications work. | Web Push with VAPID keys, behind the same preferences. |
| Feed images and video | **Designed compositions** rendered in code, with no stock photos and no real video. | Company-uploaded media in storage, with moderation. |
| Authentication | Real, local: scrypt passwords, hashed session tokens, email verification and reset (emails go to the outbox). | Supabase Auth or another identity provider. The Postgres schema already references `auth.users`. |
| Database | Real, local: SQLite (`node:sqlite`). | Postgres on Supabase: `supabase/migrations/0001_init.sql`, with row-level security. It is checked on PGlite but not yet run against a live project; see ARCHITECTURE.md. |
| Calendar for interview invitations | Invitations are messages with a date, duration and location, which the candidate accepts or declines. No calendar sync. | Generate `.ics` files or integrate a calendar API. |

## Rules for connecting anything

- Keep every secret in server-side environment variables. Never use `NEXT_PUBLIC_` for secrets, and never send a service-role key to the browser.
- Do not send private data (questionnaire answers, check-ins, interview transcripts) to a third party unless the candidate has been told and has agreed.
- Each new processor needs a data-processing agreement and an entry in the privacy information shown to users. That is a legal task, outside the scope of this prototype.
