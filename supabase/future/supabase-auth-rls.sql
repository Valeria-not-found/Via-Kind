-- KINDVA — FUTURE schema for the Supabase Auth phase (NOT the current migration)
--
-- The live schema is supabase/migrations/0001_init.sql, generated from
-- src/server/db/schema.ts. This file is the planned next step: once sign-in
-- moves to Supabase Auth, ids become uuids referencing auth.users and these
-- row-level security policies protect data per user. It was checked by applying it to an in-memory
-- Postgres (PGlite) with a stubbed auth schema; it has NOT been run against
-- a live Supabase project. Review before use.
--
-- gen_random_uuid() is built into Postgres 13+, so pgcrypto is not required.
--
-- Differences from the SQLite schema:
--   * ids are uuid; users.id references auth.users (Supabase Auth replaces
--     the prototype's sessions, auth_tokens, password_hash and email outbox)
--   * timestamps are timestamptz, flags are boolean, *_json columns are jsonb
--   * row-level security is enabled on every table (see the bottom section)

create extension if not exists citext;

-- ── Accounts ─────────────────────────────────────────────────────────────
create table if not exists users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email citext NOT NULL UNIQUE,
  role text NOT NULL CHECK (role IN ('candidate','employer')),
  full_name text NOT NULL,
  email_verified_at timestamptz,
  is_demo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

create table if not exists account_settings (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  locale text NOT NULL DEFAULT 'en',
  notify_messages boolean NOT NULL DEFAULT true,
  notify_applications boolean NOT NULL DEFAULT true,
  notify_recommendations boolean NOT NULL DEFAULT true,
  notify_checkins boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ── Candidates ───────────────────────────────────────────────────────────
create table if not exists candidate_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  headline text,
  location text,
  contact_email text,
  phone text,
  availability text,
  work_arrangement text CHECK (work_arrangement IN ('remote','hybrid','onsite','flexible')),
  work_arrangement_importance text CHECK (work_arrangement_importance IN ('essential','important','flexible','none')),
  intro text,  -- candidate-written introduction
  ai_summary text,  -- generated draft, editable
  ai_summary_approved_at timestamptz,
  career_goals text,
  team_size_pref text,
  feedback_style text,
  specialisation_pref text,
  cv_file_name text,  -- simulated upload (metadata only)
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','hidden')),
  onboarding_step integer NOT NULL DEFAULT 1,
  published_at timestamptz,
  employment_status text NOT NULL DEFAULT 'seeking' CHECK (employment_status IN ('seeking','employed','not_seeking')),
  employer_company_id uuid,
  employed_since date,
  checkin_reminders boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

create table if not exists candidate_tags (
  candidate_id uuid NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('industry','employment_type')),
  value text NOT NULL,
  PRIMARY KEY (candidate_id, kind, value)
);

create index if not exists idx_candidate_tags_value ON candidate_tags(kind, value);

create table if not exists candidate_education (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  institution text NOT NULL,
  qualification text NOT NULL,
  subject text,
  start_date text,
  end_date text,
  notes text,
  sort integer NOT NULL DEFAULT 0
);

create table if not exists candidate_experience (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('work','internship','volunteer','project','competition','activity')),
  organisation text NOT NULL,
  title text NOT NULL,
  start_date text,
  end_date text,
  description text,
  achievements text,
  sort integer NOT NULL DEFAULT 0
);

create table if not exists candidate_skills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  name text NOT NULL,
  category text NOT NULL CHECK (category IN ('technical','professional','certification')),
  source text NOT NULL DEFAULT 'self_reported',
  UNIQUE (candidate_id, name, category)
);

create index if not exists idx_candidate_skills_name ON candidate_skills(lower(name));

create table if not exists candidate_languages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  language text NOT NULL,
  level text NOT NULL
);

create table if not exists candidate_goals (
  candidate_id uuid NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  goal_key text NOT NULL,
  PRIMARY KEY (candidate_id, goal_key)
);

create table if not exists candidate_motivations (
  candidate_id uuid NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  motivation_key text NOT NULL,
  rank integer NOT NULL,
  PRIMARY KEY (candidate_id, motivation_key)
);

-- Demonstrated strengths (from experience or the interview), used as evidence for complementary matching
create table if not exists candidate_strengths (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  evidence text NOT NULL,
  dimension text NOT NULL,
  direction text NOT NULL CHECK (direction IN ('higher','lower')),
  source text NOT NULL CHECK (source IN ('experience','interview','project')),
  approved boolean NOT NULL DEFAULT true
);

-- Raw questionnaire answers (PRIVATE: never shown to employers; only derived dimension scores are shareable)
create table if not exists questionnaire_answers (
  candidate_id uuid NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  question_id text NOT NULL,
  value double precision,
  special text CHECK (special IN ('depends','unsure','no_preference','explore','skipped')),
  note text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (candidate_id, question_id)
);

-- Normalised preferences on the shared dimensions, for every kind of owner
create table if not exists preferences (
  owner_type text NOT NULL CHECK (owner_type IN ('candidate','company_valued','company_current','job')),
  owner_id text NOT NULL,
  dimension text NOT NULL,
  value double precision CHECK (value IS NULL OR (value >= 0 AND value <= 1)),
  importance text CHECK (importance IN ('essential','important','flexible','none')),
  reason text,
  source text NOT NULL,
  note text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_type, owner_id, dimension)
);

create table if not exists interview_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  provider text NOT NULL,  -- 'simulated-rules-v1' until a real model is connected
  status text NOT NULL CHECK (status IN ('active','completed')),
  transcript_json jsonb NOT NULL,  -- free-form conversation: JSON is appropriate here
  extraction_json jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

create table if not exists profile_visibility (
  candidate_id uuid NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  section text NOT NULL,
  visible boolean NOT NULL,
  PRIMARY KEY (candidate_id, section)
);

-- ── Companies ────────────────────────────────────────────────────────────
create table if not exists companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  brand_color text NOT NULL DEFAULT '#5368D8',
  industry text,
  location text,
  size_band text,
  website text,
  tagline text,
  description text,
  mission text,
  products text,
  contact_email text,
  reality_note text,
  onboarding_step integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
  retention_months integer NOT NULL DEFAULT 6,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

create table if not exists company_members (
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner','admin','recruiter','viewer')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, user_id)
);

-- Per-question Workplace DNA answers (so the questionnaire can be revisited);
-- the normalised dimension values live in "preferences".
create table if not exists company_dna_answers (
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  layer text NOT NULL CHECK (layer IN ('valued','current')),
  question_id text NOT NULL,
  value double precision,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, layer, question_id)
);

create table if not exists company_opportunities (
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  growth_key text NOT NULL,
  PRIMARY KEY (company_id, growth_key)
);

create table if not exists team_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name text NOT NULL,
  size integer NOT NULL,
  strengths text,
  source text NOT NULL DEFAULT 'illustrative',
  updated_at timestamptz NOT NULL DEFAULT now()
);

create table if not exists team_traits (
  team_id uuid NOT NULL REFERENCES team_profiles(id) ON DELETE CASCADE,
  dimension text NOT NULL,
  value double precision NOT NULL CHECK (value >= 0 AND value <= 1),
  PRIMARY KEY (team_id, dimension)
);

create table if not exists team_needs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES team_profiles(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('working_style','skill')),
  dimension text,
  direction text CHECK (direction IN ('higher','lower')),
  skill text,
  note text NOT NULL
);

create table if not exists company_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('culture','tour','employee','behind_scenes','job','project','event','achievement')),
  title text NOT NULL,
  body text NOT NULL,
  media_style text NOT NULL,  -- key for a designed visual composition (no stock imagery)
  media_caption text,
  is_video boolean NOT NULL DEFAULT false,
  job_id uuid,
  industry_tags text,
  created_at timestamptz NOT NULL DEFAULT now()
);

create index if not exists idx_posts_company ON company_posts(company_id, created_at);

create table if not exists post_reactions (
  post_id uuid NOT NULL REFERENCES company_posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('like','save')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id, kind)
);

-- ── Recruitment ──────────────────────────────────────────────────────────
create table if not exists jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  title text NOT NULL,
  summary text NOT NULL,
  description text NOT NULL,
  responsibilities text NOT NULL,  -- newline-separated list
  experience_level text NOT NULL,
  employment_type text NOT NULL,
  location text NOT NULL,
  work_arrangement text NOT NULL,
  salary_min integer,
  salary_max integer,
  salary_currency text DEFAULT 'EUR',
  salary_period text DEFAULT 'year',
  deadline date,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('draft','open','closed')),
  team_id uuid REFERENCES team_profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

create index if not exists idx_jobs_company ON jobs(company_id, status);

create table if not exists job_requirements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('skill','qualification','language')),
  name text NOT NULL,
  required boolean NOT NULL
);

create table if not exists job_opportunities (
  job_id uuid NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  growth_key text NOT NULL,
  PRIMARY KEY (job_id, growth_key)
);

create table if not exists applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  candidate_id uuid NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('submitted','viewed','in_review','interview_requested','offer_received','accepted','rejected','withdrawn')),
  cover_note text,
  consent_at timestamptz NOT NULL,
  retention_until date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (job_id, candidate_id)
);

create index if not exists idx_applications_candidate ON applications(candidate_id);

-- Exactly which sections the candidate chose to share with this application
create table if not exists application_shared_sections (
  application_id uuid NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  section text NOT NULL,
  PRIMARY KEY (application_id, section)
);

create table if not exists application_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  status text NOT NULL,
  changed_by uuid REFERENCES users(id) ON DELETE SET NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

create table if not exists saved_candidates (
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  candidate_id uuid NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  saved_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, candidate_id)
);

-- ── Communication ────────────────────────────────────────────────────────
create table if not exists conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  candidate_id uuid NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  application_id uuid REFERENCES applications(id) ON DELETE SET NULL,
  job_id uuid REFERENCES jobs(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_message_at timestamptz NOT NULL
);

create table if not exists conversation_participants (
  conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_read_at timestamptz,
  PRIMARY KEY (conversation_id, user_id)
);

create table if not exists messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  kind text NOT NULL DEFAULT 'text' CHECK (kind IN ('text','interview_invite','interview_response','system')),
  body text NOT NULL,
  meta_json jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

create index if not exists idx_messages_conv ON messages(conversation_id, created_at);

create table if not exists message_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  mime_type text NOT NULL,
  size_bytes integer NOT NULL,
  storage_path text  -- private storage key; null in the prototype (metadata only)
);

create table if not exists notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type text NOT NULL,
  title text NOT NULL,
  body text,
  link text,
  channel text NOT NULL DEFAULT 'in_app',
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

create index if not exists idx_notifications_user ON notifications(user_id, read_at);

-- ── Employee development ─────────────────────────────────────────────────
create table if not exists checkins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  period text NOT NULL,  -- YYYY-MM
  answers_json jsonb NOT NULL,  -- PRIVATE to the employee
  private_note text,  -- PRIVATE to the employee
  shared_summary text,  -- only set if the employee explicitly chooses to share
  shared_with_company_id uuid REFERENCES companies(id) ON DELETE SET NULL,
  shared_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (candidate_id, period)
);

create table if not exists personal_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  progress integer NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','done','paused')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ── Privacy ──────────────────────────────────────────────────────────────
create table if not exists consent_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose text NOT NULL,
  target_type text,
  target_id text,
  granted boolean NOT NULL,
  details text,
  created_at timestamptz NOT NULL DEFAULT now()
);

create table if not exists data_access_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  company_id uuid REFERENCES companies(id) ON DELETE SET NULL,
  candidate_id uuid NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  action text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

create index if not exists idx_access_candidate ON data_access_log(candidate_id, created_at);

create table if not exists deletion_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scope text NOT NULL,
  target_id text,
  status text NOT NULL CHECK (status IN ('pending','completed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

alter table candidate_profiles add constraint candidate_profiles_employer_company_id_fkey foreign key (employer_company_id) REFERENCES companies(id) ON DELETE SET NULL;

alter table company_posts add constraint company_posts_job_id_fkey foreign key (job_id) REFERENCES jobs(id) ON DELETE SET NULL;

-- ═════════════════════════════════════════════════════════════════════════
-- Row-level security
--
-- Model: the Next.js server keeps doing its own authorisation checks (as it
-- does today). RLS is a second, independent layer so that a bug in the app,
-- or a leaked anon key, cannot expose private data. The service-role key
-- bypasses RLS and must only ever be used on the server.
-- ═════════════════════════════════════════════════════════════════════════

create or replace function public.current_candidate_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from candidate_profiles where user_id = auth.uid()
$$;

create or replace function public.is_company_member(cid uuid, roles text[] default null) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from company_members m
    where m.company_id = cid and m.user_id = auth.uid()
      and (roles is null or m.role = any(roles))
  )
$$;

create or replace function public.is_employer() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from company_members where user_id = auth.uid())
$$;

-- Can the signed-in employer see this section of this candidate?
-- Yes if (a) the candidate shared it on a non-withdrawn application to one of
-- the employer's companies, or (b) the candidate is published, seeking, and
-- has the section visible. Raw questionnaire answers are never a section.
create or replace function public.employer_can_view_section(cand uuid, sec text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
      select 1 from applications a
      join jobs j on j.id = a.job_id
      join company_members m on m.company_id = j.company_id and m.user_id = auth.uid()
      join application_shared_sections s on s.application_id = a.id and s.section = sec
      where a.candidate_id = cand and a.status <> 'withdrawn'
    )
    or (
      public.is_employer() and exists (
        select 1 from candidate_profiles cp
        join profile_visibility v on v.candidate_id = cp.id and v.section = sec and v.visible
        where cp.id = cand and cp.status = 'published' and cp.employment_status = 'seeking'
      )
    )
$$;

create or replace function public.employer_can_view_candidate(cand uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
      select 1 from applications a
      join jobs j on j.id = a.job_id
      join company_members m on m.company_id = j.company_id and m.user_id = auth.uid()
      where a.candidate_id = cand and a.status <> 'withdrawn'
    )
    or (
      public.is_employer() and exists (
        select 1 from candidate_profiles cp
        where cp.id = cand and cp.status = 'published' and cp.employment_status = 'seeking'
      )
    )
$$;

create or replace function public.is_conversation_participant(conv uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from conversation_participants p where p.conversation_id = conv and p.user_id = auth.uid())
$$;

-- Enable RLS everywhere. With RLS on and no matching policy, access is denied.
do $$
declare t text;
begin
  foreach t in array array[
    'users','account_settings','candidate_profiles','candidate_tags','candidate_education',
    'candidate_experience','candidate_skills','candidate_languages','candidate_goals',
    'candidate_motivations','candidate_strengths','questionnaire_answers','preferences',
    'interview_sessions','profile_visibility','companies','company_members','company_dna_answers',
    'company_opportunities','team_profiles','team_traits','team_needs','company_posts',
    'post_reactions','jobs','job_requirements','job_opportunities','applications',
    'application_shared_sections','application_status_history','saved_candidates',
    'conversations','conversation_participants','messages','message_attachments',
    'notifications','checkins','personal_goals','consent_records','data_access_log',
    'deletion_requests'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- ── Own-account data ─────────────────────────────────────────────────────
create policy users_self on users for select using (id = auth.uid());
create policy users_self_update on users for update using (id = auth.uid()) with check (id = auth.uid());
-- Employers may see the name of candidates they are allowed to see, and colleagues.
create policy users_employer_read on users for select using (
  exists (select 1 from candidate_profiles cp where cp.user_id = users.id and public.employer_can_view_candidate(cp.id))
  or exists (select 1 from company_members a join company_members b on a.company_id = b.company_id
             where a.user_id = auth.uid() and b.user_id = users.id)
);
-- Candidates may see the names of people they are in a conversation with.
create policy users_conversation_read on users for select using (
  exists (select 1 from conversation_participants a join conversation_participants b on a.conversation_id = b.conversation_id
          where a.user_id = auth.uid() and b.user_id = users.id)
);

create policy account_settings_owner on account_settings for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notifications_owner on notifications for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy consent_owner_read on consent_records for select using (user_id = auth.uid());
create policy consent_owner_insert on consent_records for insert with check (user_id = auth.uid());
create policy deletion_owner on deletion_requests for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ── Candidate profile ────────────────────────────────────────────────────
-- Owners have full access. Employers do NOT read candidate_profiles directly
-- (it holds contact details and private settings); they use the
-- section-filtered view employer_candidate_profiles below.
create policy cp_owner on candidate_profiles for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace view public.employer_candidate_profiles with (security_barrier = true) as
select
  cp.id, cp.headline, cp.location, cp.availability, cp.work_arrangement,
  cp.work_arrangement_importance, cp.team_size_pref, cp.feedback_style, cp.specialisation_pref,
  case when public.employer_can_view_section(cp.id, 'intro') then cp.intro end as intro,
  case when public.employer_can_view_section(cp.id, 'ai_summary') and cp.ai_summary_approved_at is not null then cp.ai_summary end as ai_summary,
  case when public.employer_can_view_section(cp.id, 'goals') then cp.career_goals end as career_goals,
  case when public.employer_can_view_section(cp.id, 'contact') then cp.contact_email end as contact_email,
  case when public.employer_can_view_section(cp.id, 'contact') then cp.phone end as phone
from candidate_profiles cp
where public.employer_can_view_candidate(cp.id);

-- Section tables: owner full access; employers read only what the section rules allow.
create policy tags_owner on candidate_tags for all using (candidate_id = public.current_candidate_id()) with check (candidate_id = public.current_candidate_id());
create policy tags_employer on candidate_tags for select using (public.employer_can_view_candidate(candidate_id));

create policy edu_owner on candidate_education for all using (candidate_id = public.current_candidate_id()) with check (candidate_id = public.current_candidate_id());
create policy edu_employer on candidate_education for select using (public.employer_can_view_section(candidate_id, 'education'));

create policy exp_owner on candidate_experience for all using (candidate_id = public.current_candidate_id()) with check (candidate_id = public.current_candidate_id());
create policy exp_employer on candidate_experience for select using (
  public.employer_can_view_section(candidate_id, case when kind in ('work','internship') then 'experience' else 'projects' end)
);

create policy skills_owner on candidate_skills for all using (candidate_id = public.current_candidate_id()) with check (candidate_id = public.current_candidate_id());
create policy skills_employer on candidate_skills for select using (public.employer_can_view_section(candidate_id, 'skills'));

create policy lang_owner on candidate_languages for all using (candidate_id = public.current_candidate_id()) with check (candidate_id = public.current_candidate_id());
create policy lang_employer on candidate_languages for select using (public.employer_can_view_section(candidate_id, 'languages'));

create policy goals_owner on candidate_goals for all using (candidate_id = public.current_candidate_id()) with check (candidate_id = public.current_candidate_id());
create policy goals_employer on candidate_goals for select using (public.employer_can_view_section(candidate_id, 'goals'));

create policy motiv_owner on candidate_motivations for all using (candidate_id = public.current_candidate_id()) with check (candidate_id = public.current_candidate_id());
create policy motiv_employer on candidate_motivations for select using (public.employer_can_view_section(candidate_id, 'goals'));

create policy strengths_owner on candidate_strengths for all using (candidate_id = public.current_candidate_id()) with check (candidate_id = public.current_candidate_id());
create policy strengths_employer on candidate_strengths for select using (approved and public.employer_can_view_section(candidate_id, 'working_style'));

create policy visibility_owner on profile_visibility for all using (candidate_id = public.current_candidate_id()) with check (candidate_id = public.current_candidate_id());

-- PRIVATE: raw questionnaire answers and interview transcripts are owner-only. No employer policy exists.
create policy qa_owner on questionnaire_answers for all using (candidate_id = public.current_candidate_id()) with check (candidate_id = public.current_candidate_id());
create policy interview_owner on interview_sessions for all using (candidate_id = public.current_candidate_id()) with check (candidate_id = public.current_candidate_id());

-- Preferences (dimension-level, derived): polymorphic owner.
create policy prefs_candidate_owner on preferences for all
  using (owner_type = 'candidate' and owner_id = public.current_candidate_id()::text)
  with check (owner_type = 'candidate' and owner_id = public.current_candidate_id()::text);
create policy prefs_candidate_employer on preferences for select
  using (owner_type = 'candidate' and public.employer_can_view_section(owner_id::uuid, 'working_style'));
create policy prefs_company_read on preferences for select
  using (owner_type in ('company_valued','company_current','job'));  -- published company/job context, shown to candidates with labels
create policy prefs_company_write on preferences for all
  using (
    (owner_type in ('company_valued','company_current') and public.is_company_member(owner_id::uuid, array['owner','admin']))
    or (owner_type = 'job' and exists (select 1 from jobs j where j.id::text = owner_id and public.is_company_member(j.company_id, array['owner','admin','recruiter'])))
  )
  with check (
    (owner_type in ('company_valued','company_current') and public.is_company_member(owner_id::uuid, array['owner','admin']))
    or (owner_type = 'job' and exists (select 1 from jobs j where j.id::text = owner_id and public.is_company_member(j.company_id, array['owner','admin','recruiter'])))
  );

-- ── Companies (public-facing content is readable by any signed-in user) ──
create policy companies_read on companies for select using (status = 'published' or public.is_company_member(id));
create policy companies_write on companies for update using (public.is_company_member(id, array['owner','admin'])) with check (public.is_company_member(id, array['owner','admin']));
create policy members_read on company_members for select using (public.is_company_member(company_id));
create policy members_admin on company_members for all using (public.is_company_member(company_id, array['owner','admin'])) with check (public.is_company_member(company_id, array['owner','admin']));

create policy dna_read on company_dna_answers for select using (true);
create policy dna_write on company_dna_answers for all using (public.is_company_member(company_id, array['owner','admin'])) with check (public.is_company_member(company_id, array['owner','admin']));
create policy opp_read on company_opportunities for select using (true);
create policy opp_write on company_opportunities for all using (public.is_company_member(company_id, array['owner','admin'])) with check (public.is_company_member(company_id, array['owner','admin']));

-- Team profiles are illustrative and aggregated; still members-only.
create policy team_members on team_profiles for all using (public.is_company_member(company_id)) with check (public.is_company_member(company_id, array['owner','admin']));
create policy traits_members on team_traits for all
  using (exists (select 1 from team_profiles t where t.id = team_id and public.is_company_member(t.company_id)))
  with check (exists (select 1 from team_profiles t where t.id = team_id and public.is_company_member(t.company_id, array['owner','admin'])));
create policy needs_members on team_needs for all
  using (exists (select 1 from team_profiles t where t.id = team_id and public.is_company_member(t.company_id)))
  with check (exists (select 1 from team_profiles t where t.id = team_id and public.is_company_member(t.company_id, array['owner','admin'])));

create policy posts_read on company_posts for select using (true);
create policy posts_write on company_posts for all using (public.is_company_member(company_id, array['owner','admin','recruiter'])) with check (public.is_company_member(company_id, array['owner','admin','recruiter']));
-- Reactions are private to the reacting user; there are no public counts.
create policy reactions_owner on post_reactions for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ── Jobs ─────────────────────────────────────────────────────────────────
create policy jobs_read on jobs for select using (status = 'open' or public.is_company_member(company_id));
create policy jobs_write on jobs for all using (public.is_company_member(company_id, array['owner','admin','recruiter'])) with check (public.is_company_member(company_id, array['owner','admin','recruiter']));
create policy jobreq_read on job_requirements for select using (exists (select 1 from jobs j where j.id = job_id and (j.status = 'open' or public.is_company_member(j.company_id))));
create policy jobreq_write on job_requirements for all
  using (exists (select 1 from jobs j where j.id = job_id and public.is_company_member(j.company_id, array['owner','admin','recruiter'])))
  with check (exists (select 1 from jobs j where j.id = job_id and public.is_company_member(j.company_id, array['owner','admin','recruiter'])));
create policy jobopp_read on job_opportunities for select using (exists (select 1 from jobs j where j.id = job_id and (j.status = 'open' or public.is_company_member(j.company_id))));
create policy jobopp_write on job_opportunities for all
  using (exists (select 1 from jobs j where j.id = job_id and public.is_company_member(j.company_id, array['owner','admin','recruiter'])))
  with check (exists (select 1 from jobs j where j.id = job_id and public.is_company_member(j.company_id, array['owner','admin','recruiter'])));

-- ── Applications ─────────────────────────────────────────────────────────
create policy app_candidate_read on applications for select using (candidate_id = public.current_candidate_id());
create policy app_candidate_insert on applications for insert with check (candidate_id = public.current_candidate_id() and status = 'submitted');
-- Status changes (including withdraw and employer updates) go through server
-- actions using the service role, which enforce the allowed transitions.
create policy app_employer_read on applications for select using (
  exists (select 1 from jobs j where j.id = job_id and public.is_company_member(j.company_id))
);
create policy shared_sections_read on application_shared_sections for select using (
  exists (select 1 from applications a join jobs j on j.id = a.job_id
          where a.id = application_id and (a.candidate_id = public.current_candidate_id() or public.is_company_member(j.company_id)))
);
create policy shared_sections_insert on application_shared_sections for insert with check (
  exists (select 1 from applications a where a.id = application_id and a.candidate_id = public.current_candidate_id())
);
create policy history_read on application_status_history for select using (
  exists (select 1 from applications a join jobs j on j.id = a.job_id
          where a.id = application_id and (a.candidate_id = public.current_candidate_id() or public.is_company_member(j.company_id)))
);

create policy saved_members on saved_candidates for all
  using (public.is_company_member(company_id))
  with check (public.is_company_member(company_id) and public.employer_can_view_candidate(candidate_id));

-- ── Messaging ────────────────────────────────────────────────────────────
create policy conv_read on conversations for select using (public.is_conversation_participant(id));
create policy convp_read on conversation_participants for select using (public.is_conversation_participant(conversation_id));
create policy convp_update_self on conversation_participants for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy msg_read on messages for select using (public.is_conversation_participant(conversation_id));
create policy msg_insert on messages for insert with check (
  public.is_conversation_participant(conversation_id) and sender_user_id = auth.uid() and kind in ('text','interview_invite','interview_response')
);
create policy att_read on message_attachments for select using (
  exists (select 1 from messages m where m.id = message_id and public.is_conversation_participant(m.conversation_id))
);
create policy att_insert on message_attachments for insert with check (
  exists (select 1 from messages m where m.id = message_id and m.sender_user_id = auth.uid())
);

-- ── Employee development (PRIVATE by default) ────────────────────────────
-- Check-ins and personal goals are owner-only. Employers never read the
-- checkins table; they can only see summaries the employee explicitly shared,
-- through the view below, which exposes no answers and no private notes.
create policy checkins_owner on checkins for all using (candidate_id = public.current_candidate_id()) with check (candidate_id = public.current_candidate_id());
create policy goals_personal_owner on personal_goals for all using (candidate_id = public.current_candidate_id()) with check (candidate_id = public.current_candidate_id());

create or replace view public.shared_checkin_summaries with (security_barrier = true) as
select c.id, c.period, c.shared_summary, c.shared_with_company_id as company_id, c.shared_at, u.full_name
from checkins c
join candidate_profiles cp on cp.id = c.candidate_id
join users u on u.id = cp.user_id
where c.shared_summary is not null
  and c.shared_with_company_id is not null
  and public.is_company_member(c.shared_with_company_id);

-- ── Transparency log ─────────────────────────────────────────────────────
-- Candidates can see who viewed their profile; employers can write entries
-- only for their own company.
create policy access_log_candidate on data_access_log for select using (candidate_id = public.current_candidate_id());
create policy access_log_insert on data_access_log for insert with check (actor_user_id = auth.uid() and public.is_company_member(company_id));

-- Views run with the owner's rights; grant read to signed-in users only.
revoke all on public.employer_candidate_profiles, public.shared_checkin_summaries from anon, public;
grant select on public.employer_candidate_profiles, public.shared_checkin_summaries to authenticated;
