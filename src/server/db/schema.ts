/**
 * PostgreSQL schema, used both locally (PGlite, an in-process Postgres) and in
 * production (Supabase or any Postgres 15+). `supabase/migrations/0001_init.sql`
 * is generated from this file by `npm run db:migration`, so the two cannot drift.
 *
 * Flags are integers (0/1) and timestamps ISO-8601 text, so the SQL stays
 * identical to the original SQLite prototype.
 *
 * Conventions: text UUID primary keys, ISO-8601 timestamps, structured columns
 * for anything used in matching, filtering or permissions; JSON only for
 * genuinely free-form payloads (interview transcripts, check-in answers).
 */
export const SCHEMA_SQL = /* sql */ `

-- ── Accounts ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('candidate','employer')),
  full_name TEXT NOT NULL,
  email_verified_at TEXT,
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,               -- sha256 of the cookie token, never the token itself
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  user_agent TEXT
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS auth_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('verify_email','reset_password')),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL
);

-- Simulated outgoing email (no email provider is connected in the prototype)
CREATE TABLE IF NOT EXISTS outbox_emails (
  id TEXT PRIMARY KEY,
  to_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  link TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS account_settings (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  locale TEXT NOT NULL DEFAULT 'en',
  notify_messages INTEGER NOT NULL DEFAULT 1,
  notify_applications INTEGER NOT NULL DEFAULT 1,
  notify_recommendations INTEGER NOT NULL DEFAULT 1,
  notify_checkins INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);

-- ── Candidates ───────────────────────────────────────────────────────────
-- (companies is created before candidate_profiles, which references it)
CREATE TABLE IF NOT EXISTS companies (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  brand_color TEXT NOT NULL DEFAULT '#5368D8',
  industry TEXT,
  location TEXT,
  size_band TEXT,
  website TEXT,
  tagline TEXT,
  description TEXT,
  mission TEXT,
  products TEXT,
  contact_email TEXT,
  reality_note TEXT,
  onboarding_step INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
  retention_months INTEGER NOT NULL DEFAULT 6,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS candidate_profiles (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  headline TEXT,
  location TEXT,
  contact_email TEXT,
  phone TEXT,
  availability TEXT,
  work_arrangement TEXT CHECK (work_arrangement IN ('remote','hybrid','onsite','flexible')),
  work_arrangement_importance TEXT CHECK (work_arrangement_importance IN ('essential','important','flexible','none')),
  intro TEXT,                          -- candidate-written introduction
  ai_summary TEXT,                     -- generated draft, editable
  ai_summary_approved_at TEXT,
  career_goals TEXT,
  team_size_pref TEXT,
  feedback_style TEXT,
  specialisation_pref TEXT,
  cv_file_name TEXT,                   -- simulated upload (metadata only)
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','hidden')),
  onboarding_step INTEGER NOT NULL DEFAULT 1,
  published_at TEXT,
  employment_status TEXT NOT NULL DEFAULT 'seeking' CHECK (employment_status IN ('seeking','employed','not_seeking')),
  employer_company_id TEXT REFERENCES companies(id) ON DELETE SET NULL,
  employed_since TEXT,
  checkin_reminders INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS candidate_tags (
  candidate_id TEXT NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('industry','employment_type')),
  value TEXT NOT NULL,
  PRIMARY KEY (candidate_id, kind, value)
);
CREATE INDEX IF NOT EXISTS idx_candidate_tags_value ON candidate_tags(kind, value);

CREATE TABLE IF NOT EXISTS candidate_education (
  id TEXT PRIMARY KEY,
  candidate_id TEXT NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  institution TEXT NOT NULL,
  qualification TEXT NOT NULL,
  subject TEXT,
  start_date TEXT,
  end_date TEXT,
  notes TEXT,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS candidate_experience (
  id TEXT PRIMARY KEY,
  candidate_id TEXT NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('work','internship','volunteer','project','competition','activity')),
  organisation TEXT NOT NULL,
  title TEXT NOT NULL,
  start_date TEXT,
  end_date TEXT,
  description TEXT,
  achievements TEXT,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS candidate_skills (
  id TEXT PRIMARY KEY,
  candidate_id TEXT NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('technical','professional','certification')),
  source TEXT NOT NULL DEFAULT 'self_reported',
  UNIQUE (candidate_id, name, category)
);
CREATE INDEX IF NOT EXISTS idx_candidate_skills_name ON candidate_skills(lower(name));

CREATE TABLE IF NOT EXISTS candidate_languages (
  id TEXT PRIMARY KEY,
  candidate_id TEXT NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  language TEXT NOT NULL,
  level TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS candidate_goals (
  candidate_id TEXT NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  goal_key TEXT NOT NULL,
  PRIMARY KEY (candidate_id, goal_key)
);

CREATE TABLE IF NOT EXISTS candidate_motivations (
  candidate_id TEXT NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  motivation_key TEXT NOT NULL,
  rank INTEGER NOT NULL,
  PRIMARY KEY (candidate_id, motivation_key)
);

-- Demonstrated strengths (from experience or the interview), used as evidence for complementary matching
CREATE TABLE IF NOT EXISTS candidate_strengths (
  id TEXT PRIMARY KEY,
  candidate_id TEXT NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  evidence TEXT NOT NULL,
  dimension TEXT NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('higher','lower')),
  source TEXT NOT NULL CHECK (source IN ('experience','interview','project')),
  approved INTEGER NOT NULL DEFAULT 1
);

-- Raw questionnaire answers (PRIVATE: never shown to employers; only derived dimension scores are shareable)
CREATE TABLE IF NOT EXISTS questionnaire_answers (
  candidate_id TEXT NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL,
  value DOUBLE PRECISION,
  special TEXT CHECK (special IN ('depends','unsure','no_preference','explore','skipped')),
  note TEXT,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (candidate_id, question_id)
);

-- Normalised preferences on the shared dimensions, for every kind of owner
CREATE TABLE IF NOT EXISTS preferences (
  owner_type TEXT NOT NULL CHECK (owner_type IN ('candidate','company_valued','company_current','job')),
  owner_id TEXT NOT NULL,
  dimension TEXT NOT NULL,
  value DOUBLE PRECISION CHECK (value IS NULL OR (value >= 0 AND value <= 1)),
  importance TEXT CHECK (importance IN ('essential','important','flexible','none')),
  reason TEXT,
  source TEXT NOT NULL,
  note TEXT,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (owner_type, owner_id, dimension)
);

CREATE TABLE IF NOT EXISTS interview_sessions (
  id TEXT PRIMARY KEY,
  candidate_id TEXT NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,               -- 'simulated-rules-v1' until a real model is connected
  status TEXT NOT NULL CHECK (status IN ('active','completed')),
  transcript_json TEXT NOT NULL,        -- free-form conversation: JSON is appropriate here
  extraction_json TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS profile_visibility (
  candidate_id TEXT NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  section TEXT NOT NULL,
  visible INTEGER NOT NULL,
  PRIMARY KEY (candidate_id, section)
);

-- ── Companies ────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS company_members (
  company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner','admin','recruiter','viewer')),
  created_at TEXT NOT NULL,
  PRIMARY KEY (company_id, user_id)
);

-- Per-question Workplace DNA answers (so the questionnaire can be revisited);
-- the normalised dimension values live in "preferences".
CREATE TABLE IF NOT EXISTS company_dna_answers (
  company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  layer TEXT NOT NULL CHECK (layer IN ('valued','current')),
  question_id TEXT NOT NULL,
  value DOUBLE PRECISION,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (company_id, layer, question_id)
);

CREATE TABLE IF NOT EXISTS company_opportunities (
  company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  growth_key TEXT NOT NULL,
  PRIMARY KEY (company_id, growth_key)
);

CREATE TABLE IF NOT EXISTS team_profiles (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  size INTEGER NOT NULL,
  strengths TEXT,
  source TEXT NOT NULL DEFAULT 'illustrative',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS team_traits (
  team_id TEXT NOT NULL REFERENCES team_profiles(id) ON DELETE CASCADE,
  dimension TEXT NOT NULL,
  value DOUBLE PRECISION NOT NULL CHECK (value >= 0 AND value <= 1),
  PRIMARY KEY (team_id, dimension)
);

CREATE TABLE IF NOT EXISTS team_needs (
  id TEXT PRIMARY KEY,
  team_id TEXT NOT NULL REFERENCES team_profiles(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('working_style','skill')),
  dimension TEXT,
  direction TEXT CHECK (direction IN ('higher','lower')),
  skill TEXT,
  note TEXT NOT NULL
);

-- (jobs is created before company_posts, which references it)
CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  description TEXT NOT NULL,
  responsibilities TEXT NOT NULL,      -- newline-separated list
  experience_level TEXT NOT NULL,
  employment_type TEXT NOT NULL,
  location TEXT NOT NULL,
  work_arrangement TEXT NOT NULL,
  salary_min INTEGER,
  salary_max INTEGER,
  salary_currency TEXT DEFAULT 'EUR',
  salary_period TEXT DEFAULT 'year',
  deadline TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('draft','open','closed')),
  team_id TEXT REFERENCES team_profiles(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS company_posts (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('culture','tour','employee','behind_scenes','job','project','event','achievement')),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  media_style TEXT NOT NULL,           -- key for a designed visual composition (no stock imagery)
  media_caption TEXT,
  is_video INTEGER NOT NULL DEFAULT 0,
  job_id TEXT REFERENCES jobs(id) ON DELETE SET NULL,
  industry_tags TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_posts_company ON company_posts(company_id, created_at);

CREATE TABLE IF NOT EXISTS post_reactions (
  post_id TEXT NOT NULL REFERENCES company_posts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('like','save')),
  created_at TEXT NOT NULL,
  PRIMARY KEY (post_id, user_id, kind)
);

-- ── Recruitment ──────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_jobs_company ON jobs(company_id, status);

CREATE TABLE IF NOT EXISTS job_requirements (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('skill','qualification','language')),
  name TEXT NOT NULL,
  required INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS job_opportunities (
  job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  growth_key TEXT NOT NULL,
  PRIMARY KEY (job_id, growth_key)
);

CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  candidate_id TEXT NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('submitted','viewed','in_review','interview_requested','offer_received','accepted','rejected','withdrawn')),
  cover_note TEXT,
  consent_at TEXT NOT NULL,
  retention_until TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (job_id, candidate_id)
);
CREATE INDEX IF NOT EXISTS idx_applications_candidate ON applications(candidate_id);

-- Exactly which sections the candidate chose to share with this application
CREATE TABLE IF NOT EXISTS application_shared_sections (
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  section TEXT NOT NULL,
  PRIMARY KEY (application_id, section)
);

CREATE TABLE IF NOT EXISTS application_status_history (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  changed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  note TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS saved_candidates (
  company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  candidate_id TEXT NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  saved_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (company_id, candidate_id)
);

-- ── Communication ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  candidate_id TEXT NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  application_id TEXT REFERENCES applications(id) ON DELETE SET NULL,
  job_id TEXT REFERENCES jobs(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  last_message_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS conversation_participants (
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_read_at TEXT,
  PRIMARY KEY (conversation_id, user_id)
);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  kind TEXT NOT NULL DEFAULT 'text' CHECK (kind IN ('text','interview_invite','interview_response','system')),
  body TEXT NOT NULL,
  meta_json TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id, created_at);

CREATE TABLE IF NOT EXISTS message_attachments (
  id TEXT PRIMARY KEY,
  message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  storage_path TEXT                     -- private storage key; null in the prototype (metadata only)
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  link TEXT,
  channel TEXT NOT NULL DEFAULT 'in_app',
  read_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, read_at);

-- ── Employee development ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS checkins (
  id TEXT PRIMARY KEY,
  candidate_id TEXT NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  period TEXT NOT NULL,                 -- YYYY-MM
  answers_json TEXT NOT NULL,           -- PRIVATE to the employee
  private_note TEXT,                    -- PRIVATE to the employee
  shared_summary TEXT,                  -- only set if the employee explicitly chooses to share
  shared_with_company_id TEXT REFERENCES companies(id) ON DELETE SET NULL,
  shared_at TEXT,
  created_at TEXT NOT NULL,
  UNIQUE (candidate_id, period)
);

CREATE TABLE IF NOT EXISTS personal_goals (
  id TEXT PRIMARY KEY,
  candidate_id TEXT NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  progress INTEGER NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','done','paused')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- ── Privacy ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS consent_records (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  granted INTEGER NOT NULL,
  details TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS data_access_log (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  company_id TEXT REFERENCES companies(id) ON DELETE SET NULL,
  candidate_id TEXT NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_access_candidate ON data_access_log(candidate_id, created_at);

CREATE TABLE IF NOT EXISTS deletion_requests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scope TEXT NOT NULL,
  target_id TEXT,
  status TEXT NOT NULL CHECK (status IN ('pending','completed')),
  created_at TEXT NOT NULL,
  completed_at TEXT
);

-- ── Lock down Supabase's Data API ────────────────────────────────────────
-- Supabase publishes tables through an auto-generated REST/GraphQL API that
-- anyone with the project's public "anon" key can call. KINDVA never uses that
-- API: the server connects as the table owner, which row-level security does
-- not restrict. Enabling RLS with no policies, and revoking the API roles'
-- privileges, means the API can read or change nothing. Safe to re-run; on a
-- plain Postgres without those roles only the RLS step applies.
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = current_schema() LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA %I FROM anon', current_schema());
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA %I FROM authenticated', current_schema());
  END IF;
END $$;
`;
