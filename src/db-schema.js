export const validationRecordsSchema = `
  CREATE TABLE IF NOT EXISTS validation_records (
    id text PRIMARY KEY,
    study text NOT NULL CHECK (study IN ('combined', 'journal')),
    participant_key text NOT NULL CHECK (participant_key ~* '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
    event_kind text NOT NULL CHECK (event_kind IN ('surface_use', 'price_offer', 'retention_outcome', 'segment4_signup', 'concierge_draft', 'concierge_link_share', 'concierge_day14_pay_intent')),
    occurred_at timestamptz NOT NULL,
    surface text CHECK (surface IS NULL OR surface IN ('problem_card', 'journal_entry')),
    prompted boolean,
    price_shown_cents integer,
    price_chosen boolean,
    trigger_kind text CHECK (trigger_kind IS NULL OR trigger_kind IN ('review_date', 'job_landed', 'problem_chosen')),
    trigger_at timestamptz,
    card_active boolean,
    paid_after_90_days boolean,
    payer_qualified boolean,
    has_review_trigger boolean,
    has_job_search_trigger boolean,
    has_freelance_trigger boolean,
    draft_approved boolean,
    edit_fields text[],
    shared_with text CHECK (shared_with IS NULL OR shared_with IN ('employer', 'client')),
    shared_within_14_days boolean,
    day14_intent boolean,
    intended_price_cents integer,
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK (edit_fields IS NULL OR edit_fields <@ ARRAY['wording','order','title','tag','fact','date','link','claim']::text[]),
    CHECK ((event_kind LIKE 'concierge_%' AND study = 'journal') OR (event_kind NOT LIKE 'concierge_%' AND study = 'combined')),
    CHECK (
      (event_kind = 'surface_use' AND surface IS NOT NULL AND prompted IS NOT NULL) OR
      (event_kind = 'price_offer' AND price_shown_cents IS NOT NULL AND price_shown_cents IN (1200, 1500) AND price_chosen IS NOT NULL) OR
      (event_kind = 'retention_outcome' AND trigger_kind IS NOT NULL AND trigger_at IS NOT NULL AND card_active IS NOT NULL AND paid_after_90_days IS NOT NULL) OR
      (event_kind = 'segment4_signup' AND payer_qualified IS NOT NULL AND has_review_trigger IS NOT NULL AND has_job_search_trigger IS NOT NULL AND has_freelance_trigger IS NOT NULL) OR
      (event_kind = 'concierge_draft' AND draft_approved IS NOT NULL AND edit_fields IS NOT NULL) OR
      (event_kind = 'concierge_link_share' AND shared_with IS NOT NULL AND shared_within_14_days IS NOT NULL) OR
      (event_kind = 'concierge_day14_pay_intent' AND day14_intent IS NOT NULL AND intended_price_cents IS NOT NULL AND intended_price_cents = 900)
    )
  );
  CREATE INDEX IF NOT EXISTS validation_records_study_event_idx ON validation_records(study, event_kind, occurred_at);
  CREATE INDEX IF NOT EXISTS validation_records_participant_idx ON validation_records(study, participant_key, occurred_at);
`;

async function ensureSchema(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS site_content (
      key text PRIMARY KEY,
      value text NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS profiles (
      user_id text PRIMARY KEY,
      profile_json jsonb NOT NULL,
      projects_offer_seen boolean NOT NULL DEFAULT false,
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    ALTER TABLE profiles ADD COLUMN IF NOT EXISTS projects_offer_seen boolean NOT NULL DEFAULT false;
    CREATE TABLE IF NOT EXISTS projects (
      id text PRIMARY KEY,
      user_id text NOT NULL,
      origin text NOT NULL CHECK (origin IN ('external', 'platform')),
      option_id text,
      problem_id text,
      title text NOT NULL,
      description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 1000),
      context text NOT NULL DEFAULT '' CHECK (char_length(context) <= 5000),
      stage text NOT NULL DEFAULT 'ideation' CHECK (stage IN ('ideation','prototype','production','paused','completed')),
      website_url text,
      video_url text,
      video_kind text CHECK (video_kind IS NULL OR video_kind IN ('youtube','other')),
      visibility text NOT NULL DEFAULT 'private' CHECK (visibility IN ('private','public')),
      portfolio_order integer,
      public_slug text,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CHECK ((origin='external' AND option_id IS NULL AND problem_id IS NULL) OR origin='platform')
    );
    CREATE UNIQUE INDEX IF NOT EXISTS projects_platform_option_uidx ON projects(option_id) WHERE origin='platform' AND option_id IS NOT NULL;
    CREATE INDEX IF NOT EXISTS projects_user_created_idx ON projects(user_id,created_at,id);
    CREATE UNIQUE INDEX IF NOT EXISTS projects_user_public_slug_uidx ON projects(user_id,public_slug) WHERE public_slug IS NOT NULL;
    CREATE TABLE IF NOT EXISTS public_profiles (
      user_id text PRIMARY KEY,
      handle text UNIQUE,
      display_name text,
      short_bio text CHECK (short_bio IS NULL OR char_length(short_bio) <= 160),
      long_bio text CHECK (long_bio IS NULL OR char_length(long_bio) <= 1000),
      website_url text,
      is_public boolean NOT NULL DEFAULT false,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS owner_links (
      id text PRIMARY KEY, user_id text NOT NULL, owner_kind text NOT NULL CHECK (owner_kind IN ('profile','project')),
      owner_id text NOT NULL, label text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 30),
      url text NOT NULL, position integer NOT NULL CHECK (position BETWEEN 1 AND 5),
      UNIQUE(owner_kind,owner_id,position)
    );
    CREATE INDEX IF NOT EXISTS owner_links_user_idx ON owner_links(user_id,owner_kind,owner_id);
    CREATE TABLE IF NOT EXISTS owner_photos (
      id text PRIMARY KEY, user_id text NOT NULL, owner_kind text NOT NULL CHECK (owner_kind IN ('profile','project')),
      owner_id text NOT NULL, mime_type text NOT NULL CHECK (mime_type IN ('image/jpeg','image/png','image/webp')),
      bytes bytea NOT NULL CHECK (octet_length(bytes) <= 5242880), alt_text text NOT NULL CHECK (char_length(alt_text) BETWEEN 1 AND 500),
      UNIQUE(owner_kind,owner_id)
    );
    CREATE TABLE IF NOT EXISTS public_profile_answers (
      id text PRIMARY KEY,
      user_id text NOT NULL REFERENCES public_profiles(user_id) ON DELETE CASCADE,
      question_code text NOT NULL,
      answer_text text NOT NULL CHECK (char_length(answer_text) <= 280),
      position integer NOT NULL CHECK (position BETWEEN 1 AND 3),
      UNIQUE (user_id, question_code),
      UNIQUE (user_id, position)
    );
    CREATE TABLE IF NOT EXISTS project_tools (
      project_id text NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      tool_key text NOT NULL,
      name text NOT NULL,
      level text CHECK (level IS NULL OR level IN ('want_to_learn','understands','expert')),
      position integer NOT NULL DEFAULT 1,
      PRIMARY KEY (project_id,tool_key)
    );
    CREATE TABLE IF NOT EXISTS project_tags (
      project_id text NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      tag_key text NOT NULL,
      name text NOT NULL,
      position integer NOT NULL DEFAULT 1,
      PRIMARY KEY (project_id,tag_key)
    );
    CREATE TABLE IF NOT EXISTS signal_ledger (
      id text PRIMARY KEY,
      user_id text NOT NULL,
      signal_class text NOT NULL CHECK (signal_class IN ('direct', 'repeated', 'proxy')),
      signal_key text NOT NULL,
      detail jsonb NOT NULL DEFAULT '{}'::jsonb,
      source_kind text,
      source_id text,
      profile_part text,
      counted_for text,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS signal_ledger_user_key_idx ON signal_ledger(user_id, signal_key, created_at);
    CREATE TABLE IF NOT EXISTS profile_proposals (
      id text PRIMARY KEY,
      user_id text NOT NULL,
      action text NOT NULL CHECK (action IN ('add', 'replace', 'remove')),
      profile_part text NOT NULL,
      old_text text,
      new_text text,
      reason_text text NOT NULL,
      signal_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
      status text NOT NULL CHECK (status IN ('proposed', 'accepted', 'accepted_edited', 'rejected', 'stale')),
      created_at timestamptz NOT NULL DEFAULT now(),
      decided_at timestamptz
    );
    CREATE INDEX IF NOT EXISTS profile_proposals_user_status_idx ON profile_proposals(user_id, status, created_at);
    CREATE TABLE IF NOT EXISTS profile_versions (
      id text PRIMARY KEY,
      user_id text NOT NULL,
      version integer NOT NULL,
      profile_json jsonb NOT NULL,
      change_note text,
      created_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (user_id, version)
    );
    CREATE TABLE IF NOT EXISTS profile_followups (
      id text PRIMARY KEY,
      user_id text NOT NULL,
      window_start date NOT NULL,
      trigger_kind text NOT NULL CHECK (trigger_kind IN ('gap', 'conflict', 'new_interest', 'first_set')),
      questions jsonb NOT NULL DEFAULT '[]'::jsonb,
      answers jsonb,
      share_offer jsonb,
      status text NOT NULL CHECK (status IN ('offered', 'answered', 'skipped')),
      created_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (user_id, window_start)
    );
    CREATE TABLE IF NOT EXISTS tag_glosses (
      tag text PRIMARY KEY,
      sentence text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    ALTER TABLE tag_glosses ADD COLUMN IF NOT EXISTS source_user_id text;
    ALTER TABLE tag_glosses ADD COLUMN IF NOT EXISTS source_week_id text;
    CREATE TABLE IF NOT EXISTS weeks (
      id text PRIMARY KEY,
      user_id text NOT NULL,
      week_start date NOT NULL,
      state text NOT NULL CHECK (state IN ('ready', 'partial', 'failed')),
      reason text,
      cost_usd numeric(12,6) NOT NULL DEFAULT 0,
      search_queries jsonb NOT NULL DEFAULT '[]'::jsonb,
      steering_facts jsonb,
      intent_line text NOT NULL DEFAULT '',
      created_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (id, user_id)
    );
    CREATE TABLE IF NOT EXISTS problems (
      id text PRIMARY KEY,
      week_id text NOT NULL,
      user_id text NOT NULL,
      title text NOT NULL,
      statement text NOT NULL,
      gate_facts jsonb NOT NULL,
      lane text NOT NULL CHECK (lane IN ('Novel', 'Interest', 'Project')),
      geography text NOT NULL,
      tags jsonb NOT NULL DEFAULT '[]'::jsonb,
      lead_article jsonb NOT NULL,
      intent text CHECK (intent IN ('career', 'learning', 'fun', 'community', 'Personal change')),
      type text CHECK (type IN ('Digital', 'Physical', 'In-person', 'Hybrid')),
      scale text CHECK (scale IN ('habits', 'work', 'community', 'world')),
      durability smallint CHECK (durability BETWEEN 1 AND 5),
      created_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (id, user_id),
      FOREIGN KEY (week_id, user_id) REFERENCES weeks(id, user_id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS ratings (
      user_id text NOT NULL,
      problem_id text NOT NULL,
      interest smallint CHECK (interest BETWEEN 1 AND 5),
      priority integer,
      not_me boolean NOT NULL DEFAULT false,
      not_me_reason text,
      not_me_week_start date,
      updated_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (user_id, problem_id),
      FOREIGN KEY (problem_id, user_id) REFERENCES problems(id, user_id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS ai_usage (
      user_id text NOT NULL,
      week_start date NOT NULL,
      reserved_usd numeric(12,6) NOT NULL DEFAULT 0,
      actual_usd numeric(12,6) NOT NULL DEFAULT 0,
      profile_calls smallint NOT NULL DEFAULT 0,
      run_calls smallint NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, week_start)
    );
    ALTER TABLE weeks ADD COLUMN IF NOT EXISTS cost_usd numeric(12,6) NOT NULL DEFAULT 0;
    ALTER TABLE weeks ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;
    ALTER TABLE weeks ADD COLUMN IF NOT EXISTS steering_facts jsonb;
    DO $$ DECLARE constraint_name text; BEGIN
      SELECT conname INTO constraint_name FROM pg_constraint
      WHERE conrelid = 'weeks'::regclass AND contype = 'u'
        AND pg_get_constraintdef(oid) = 'UNIQUE (user_id, week_start)';
      IF constraint_name IS NOT NULL THEN
        EXECUTE format('ALTER TABLE weeks DROP CONSTRAINT %I', constraint_name);
      END IF;
    END $$;
    CREATE UNIQUE INDEX IF NOT EXISTS weeks_user_window_version_uidx ON weeks(user_id, week_start, version);
    CREATE TABLE IF NOT EXISTS run_settings (
      user_id text PRIMARY KEY,
      cadence_days integer NOT NULL DEFAULT 7 CHECK (cadence_days BETWEEN 1 AND 30),
      profile_share integer NOT NULL DEFAULT 60 CHECK (profile_share BETWEEN 50 AND 90),
      graph_weight_enabled boolean NOT NULL DEFAULT true,
      window_start date,
      next_run_at timestamptz,
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    ALTER TABLE run_settings ADD COLUMN IF NOT EXISTS graph_weight_enabled boolean NOT NULL DEFAULT true;
    ALTER TABLE run_settings ADD COLUMN IF NOT EXISTS appearance text NOT NULL DEFAULT 'system' CHECK (appearance IN ('day', 'night', 'system'));
    CREATE TABLE IF NOT EXISTS monthly_usage (
      user_id text NOT NULL,
      month_start date NOT NULL,
      run_count integer NOT NULL DEFAULT 0,
      run_calls integer NOT NULL DEFAULT 0,
      profile_calls integer NOT NULL DEFAULT 0,
      reserved_usd numeric(12,6) NOT NULL DEFAULT 0,
      actual_usd numeric(12,6) NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, month_start)
    );
    ALTER TABLE monthly_usage ADD COLUMN IF NOT EXISTS brave_requests integer NOT NULL DEFAULT 0;
    CREATE TABLE IF NOT EXISTS profile_draft_log (
      id text PRIMARY KEY,
      user_id text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      outcome_class text NOT NULL CHECK (outcome_class IN ('proposals','cap_reached','provider_error','empty_output','invalid_files')),
      calls_used integer NOT NULL,
      call_cap integer NOT NULL,
      facts_proposed integer NOT NULL DEFAULT 0,
      tools_proposed integer NOT NULL DEFAULT 0,
      reply_keys text[] NOT NULL DEFAULT '{}',
      reply_chars integer NOT NULL DEFAULT 0,
      tool_snapshot jsonb NOT NULL DEFAULT '[]'::jsonb,
      free_first_call boolean NOT NULL DEFAULT false,
      source_kind text NOT NULL DEFAULT 'paste' CHECK (source_kind IN ('paste','upload'))
    );
    ALTER TABLE profile_draft_log ADD COLUMN IF NOT EXISTS free_first_call boolean NOT NULL DEFAULT false;
    ALTER TABLE profile_draft_log ADD COLUMN IF NOT EXISTS source_kind text NOT NULL DEFAULT 'paste' CHECK (source_kind IN ('paste','upload'));
    ALTER TABLE profile_draft_log ADD COLUMN IF NOT EXISTS reply_keys text[] NOT NULL DEFAULT '{}';
    ALTER TABLE profile_draft_log ADD COLUMN IF NOT EXISTS reply_chars integer NOT NULL DEFAULT 0;
    ALTER TABLE profile_draft_log DROP CONSTRAINT IF EXISTS profile_draft_log_outcome_class_check;
    ALTER TABLE profile_draft_log ADD CONSTRAINT profile_draft_log_outcome_class_check CHECK (outcome_class IN ('proposals','cap_reached','provider_error','empty_output','invalid_files'));
    CREATE INDEX IF NOT EXISTS profile_draft_log_user_created_idx ON profile_draft_log(user_id, created_at, id);
    CREATE UNIQUE INDEX IF NOT EXISTS profile_draft_log_one_free_call_idx ON profile_draft_log(user_id) WHERE free_first_call=true;
    CREATE TABLE IF NOT EXISTS run_diagnostics (
      id text PRIMARY KEY,
      user_id text NOT NULL,
      run_execution_id text NOT NULL,
      trigger_kind text NOT NULL CHECK (trigger_kind IN ('manual', 'scheduled')),
      attempt integer NOT NULL CHECK (attempt BETWEEN 1 AND 2),
      articles integer NOT NULL,
      candidates integer NOT NULL,
      valid integer NOT NULL,
      drop_counts jsonb NOT NULL,
      outcome text NOT NULL,
      searches_attempted integer NOT NULL DEFAULT 0,
      searches_failed integer NOT NULL DEFAULT 0,
      places_found integer NOT NULL DEFAULT 0,
      reply_keys text[] NOT NULL DEFAULT '{}',
      reply_chars integer NOT NULL DEFAULT 0,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    ALTER TABLE run_diagnostics ADD COLUMN IF NOT EXISTS stage text NOT NULL DEFAULT 'candidates' CHECK (stage IN ('pool','candidates','scoring','options','support','select','save'));
    ALTER TABLE run_diagnostics ADD COLUMN IF NOT EXISTS failure_class text NOT NULL DEFAULT 'none' CHECK (failure_class IN ('none','instrument','guard','quality','pool'));
    ALTER TABLE run_diagnostics ADD COLUMN IF NOT EXISTS error_code text;
    ALTER TABLE run_diagnostics ADD COLUMN IF NOT EXISTS http_status integer;
    ALTER TABLE run_diagnostics ADD COLUMN IF NOT EXISTS error_class text;
    ALTER TABLE run_diagnostics ADD COLUMN IF NOT EXISTS finish_reason text;
    ALTER TABLE run_diagnostics ADD COLUMN IF NOT EXISTS prompt_tokens integer;
    ALTER TABLE run_diagnostics ADD COLUMN IF NOT EXISTS completion_tokens integer;
    ALTER TABLE run_diagnostics ADD COLUMN IF NOT EXISTS calls_used integer NOT NULL DEFAULT 0;
    ALTER TABLE run_diagnostics ADD COLUMN IF NOT EXISTS cost_usd numeric NOT NULL DEFAULT 0;
    ALTER TABLE run_diagnostics ADD COLUMN IF NOT EXISTS guard text;
    ALTER TABLE run_diagnostics ADD COLUMN IF NOT EXISTS searches_attempted integer NOT NULL DEFAULT 0;
    ALTER TABLE run_diagnostics ADD COLUMN IF NOT EXISTS searches_failed integer NOT NULL DEFAULT 0;
    ALTER TABLE run_diagnostics ADD COLUMN IF NOT EXISTS places_found integer NOT NULL DEFAULT 0;
    ALTER TABLE run_diagnostics ADD COLUMN IF NOT EXISTS reply_keys text[] NOT NULL DEFAULT '{}';
    ALTER TABLE run_diagnostics ADD COLUMN IF NOT EXISTS reply_chars integer NOT NULL DEFAULT 0;
    ALTER TABLE run_diagnostics ADD COLUMN IF NOT EXISTS tool_snapshot jsonb NOT NULL DEFAULT '[]'::jsonb;
    ALTER TABLE run_diagnostics ADD COLUMN IF NOT EXISTS source_served text NOT NULL DEFAULT 'google_news';
    ALTER TABLE run_diagnostics ADD COLUMN IF NOT EXISTS google_searches_failed integer NOT NULL DEFAULT 0;
    ALTER TABLE run_diagnostics ADD COLUMN IF NOT EXISTS brave_requests integer NOT NULL DEFAULT 0;
    ALTER TABLE run_diagnostics ADD COLUMN IF NOT EXISTS fallback_status text NOT NULL DEFAULT 'not_needed';
    CREATE INDEX IF NOT EXISTS run_diagnostics_user_created_idx ON run_diagnostics(user_id, created_at, id);
    CREATE TABLE IF NOT EXISTS run_candidate_diagnostics (
      id text PRIMARY KEY,
      run_execution_id text NOT NULL,
      attempt integer NOT NULL CHECK (attempt BETWEEN 1 AND 2),
      candidate_index integer NOT NULL CHECK (candidate_index >= 0),
      first_move_action text NOT NULL DEFAULT '',
      first_move_target text NOT NULL DEFAULT '',
      first_move_minutes jsonb,
      fact_refs jsonb NOT NULL DEFAULT '[]'::jsonb,
      option_details jsonb NOT NULL DEFAULT '[]'::jsonb,
      candidate_geography text NOT NULL DEFAULT '',
      article_geography text NOT NULL DEFAULT '',
      fact_texts jsonb NOT NULL DEFAULT '[]'::jsonb,
      failed_fact_predicate text,
      dimension_details jsonb NOT NULL DEFAULT '{}'::jsonb,
      failed_checks jsonb NOT NULL DEFAULT '[]'::jsonb,
      g2_evidence jsonb,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    ALTER TABLE run_candidate_diagnostics ADD COLUMN IF NOT EXISTS judge_status text NOT NULL DEFAULT 'not_run' CHECK (judge_status IN ('ok','instrument_error','not_run'));
    ALTER TABLE run_candidate_diagnostics ADD COLUMN IF NOT EXISTS judge_reason text NOT NULL DEFAULT '';
    ALTER TABLE run_candidate_diagnostics ADD COLUMN IF NOT EXISTS scores jsonb NOT NULL DEFAULT '{}'::jsonb;
    ALTER TABLE run_candidate_diagnostics ADD COLUMN IF NOT EXISTS pairing jsonb NOT NULL DEFAULT '{}'::jsonb;
    ALTER TABLE run_candidate_diagnostics ADD COLUMN IF NOT EXISTS option_details jsonb NOT NULL DEFAULT '[]'::jsonb;
    ALTER TABLE run_candidate_diagnostics ADD COLUMN IF NOT EXISTS candidate_geography text NOT NULL DEFAULT '';
    ALTER TABLE run_candidate_diagnostics ADD COLUMN IF NOT EXISTS article_geography text NOT NULL DEFAULT '';
    ALTER TABLE run_candidate_diagnostics ADD COLUMN IF NOT EXISTS fact_texts jsonb NOT NULL DEFAULT '[]'::jsonb;
    ALTER TABLE run_candidate_diagnostics ADD COLUMN IF NOT EXISTS failed_fact_predicate text;
    ALTER TABLE run_candidate_diagnostics ADD COLUMN IF NOT EXISTS dimension_details jsonb NOT NULL DEFAULT '{}'::jsonb;
    ALTER TABLE run_candidate_diagnostics ADD COLUMN IF NOT EXISTS g2_evidence jsonb;
    CREATE INDEX IF NOT EXISTS run_candidate_diagnostics_execution_idx ON run_candidate_diagnostics(run_execution_id);
    ALTER TABLE problems ADD COLUMN IF NOT EXISTS who_has_it text;
    ALTER TABLE problems ADD COLUMN IF NOT EXISTS first_move text;
    ALTER TABLE problems ADD COLUMN IF NOT EXISTS direction text;
    ALTER TABLE problems ADD COLUMN IF NOT EXISTS deliverable text;
    ALTER TABLE problems ADD COLUMN IF NOT EXISTS reach text;
    ALTER TABLE problems ADD COLUMN IF NOT EXISTS intent text CHECK (intent IN ('career', 'learning', 'fun', 'community', 'Personal change'));
    ALTER TABLE problems ADD COLUMN IF NOT EXISTS type text CHECK (type IN ('Digital', 'Physical', 'In-person', 'Hybrid'));
    ALTER TABLE problems ADD COLUMN IF NOT EXISTS scale text CHECK (scale IN ('habits', 'work', 'community', 'world'));
    ALTER TABLE problems ADD COLUMN IF NOT EXISTS durability smallint CHECK (durability BETWEEN 1 AND 5);
    ALTER TABLE weeks ADD COLUMN IF NOT EXISTS intent_line text NOT NULL DEFAULT '';
    ALTER TABLE projects ADD COLUMN IF NOT EXISTS partner_note text;
    ALTER TABLE projects ADD COLUMN IF NOT EXISTS context text NOT NULL DEFAULT '' CHECK (char_length(context) <= 5000);
    CREATE TABLE IF NOT EXISTS project_insights (
      id text PRIMARY KEY, user_id text NOT NULL, project_id text NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      kind text NOT NULL CHECK (kind IN ('gap','conflict','next-step','give-back')), text text NOT NULL,
      citations jsonb NOT NULL, proposed_change jsonb, state text NOT NULL CHECK (state IN ('proposed','adopted','rejected')),
      created_at timestamptz NOT NULL DEFAULT now(), decided_at timestamptz
    );
    CREATE INDEX IF NOT EXISTS project_insights_user_project_idx ON project_insights(user_id,project_id,created_at);
    CREATE TABLE IF NOT EXISTS review_acts (
      id text PRIMARY KEY, user_id text NOT NULL, kind text NOT NULL, project_id text NOT NULL, result jsonb NOT NULL DEFAULT '{}'::jsonb,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    ALTER TABLE review_acts ADD COLUMN IF NOT EXISTS result jsonb NOT NULL DEFAULT '{}'::jsonb;
    ALTER TABLE review_acts ADD COLUMN IF NOT EXISTS cost_usd numeric(12,6) NOT NULL DEFAULT 0;
    CREATE INDEX IF NOT EXISTS review_acts_user_month_idx ON review_acts(user_id,created_at);
    CREATE TABLE IF NOT EXISTS website_reviews (
      id text PRIMARY KEY, user_id text NOT NULL, project_id text NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      read_date date NOT NULL, pages jsonb NOT NULL, outcome text NOT NULL,
      findings jsonb NOT NULL DEFAULT '[]'::jsonb, dismissed boolean NOT NULL DEFAULT false,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    ALTER TABLE website_reviews ADD COLUMN IF NOT EXISTS cost_usd numeric(12,6) NOT NULL DEFAULT 0;
    CREATE INDEX IF NOT EXISTS website_reviews_user_project_idx ON website_reviews(user_id,project_id,created_at);
    ALTER TABLE ratings ALTER COLUMN interest DROP NOT NULL;
    ALTER TABLE ratings ADD COLUMN IF NOT EXISTS priority integer;
    ALTER TABLE ratings ADD COLUMN IF NOT EXISTS not_me boolean NOT NULL DEFAULT false;
    ALTER TABLE ratings ADD COLUMN IF NOT EXISTS not_me_reason text;
    ALTER TABLE ratings ADD COLUMN IF NOT EXISTS not_me_week_start date;
    DO $$ BEGIN
      ALTER TABLE ratings ADD CONSTRAINT ratings_not_me_reason_check
        CHECK (not_me_reason IS NULL OR not_me_reason IN ('too_big', 'no_energy', 'wrong_market', 'wrong_skill', 'bad_timing'));
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$;
    CREATE INDEX IF NOT EXISTS problems_week_user_idx ON problems(week_id, user_id);
    CREATE TABLE IF NOT EXISTS options (
      id text PRIMARY KEY,
      user_id text NOT NULL,
      problem_id text NOT NULL,
      role text CHECK (role IN ('strong', 'unusual', 'wild')),
      origin text NOT NULL CHECK (origin IN ('model', 'user')),
      position integer NOT NULL,
      text text NOT NULL,
      difference_label text,
      mechanism_tag text,
      audience_tag text,
      intent text CHECK (intent IN ('career', 'learning', 'fun', 'community')),
      type text CHECK (type IN ('Digital', 'Physical', 'In-person', 'Hybrid')),
      scale text CHECK (scale IN ('habits', 'work', 'community', 'world')),
      created_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (id, user_id),
      FOREIGN KEY (problem_id, user_id) REFERENCES problems(id, user_id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS user_tools (
      id text PRIMARY KEY,
      user_id text NOT NULL,
      name text NOT NULL,
      name_key text NOT NULL,
      level text NOT NULL CHECK (level IN ('want_to_learn', 'understands', 'expert')),
      source text NOT NULL CHECK (source IN ('profile_text', 'project', 'manual')),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (user_id, name_key)
    );
    CREATE TABLE IF NOT EXISTS tool_proposals (
      id text PRIMARY KEY,
      user_id text NOT NULL,
      name text NOT NULL,
      name_key text NOT NULL,
      level text CHECK (level IS NULL OR level IN ('want_to_learn', 'understands', 'expert')),
      source_kind text NOT NULL CHECK (source_kind IN ('profile_text', 'project')),
      source_id text,
      reason_text text NOT NULL,
      status text NOT NULL CHECK (status IN ('proposed', 'accepted', 'accepted_edited', 'rejected', 'stale')),
      created_at timestamptz NOT NULL DEFAULT now(),
      decided_at timestamptz
    );
    ALTER TABLE tool_proposals ALTER COLUMN level DROP NOT NULL;
    CREATE INDEX IF NOT EXISTS tool_proposals_user_status_idx ON tool_proposals(user_id, status, created_at);
    CREATE TABLE IF NOT EXISTS option_tools (
      id text PRIMARY KEY,
      user_id text NOT NULL,
      option_id text NOT NULL,
      tool_name text NOT NULL,
      tool_key text NOT NULL,
      relation text NOT NULL CHECK (relation IN ('yours_expert', 'yours_known', 'yours_to_learn', 'adjacent', 'new')),
      base_tool_name text,
      position integer NOT NULL CHECK (position BETWEEN 1 AND 3),
      FOREIGN KEY (option_id, user_id) REFERENCES options(id, user_id) ON DELETE CASCADE,
      CHECK ((relation = 'adjacent' AND base_tool_name IS NOT NULL) OR (relation <> 'adjacent' AND base_tool_name IS NULL))
    );
    ALTER TABLE options ADD COLUMN IF NOT EXISTS intent text CHECK (intent IN ('career', 'learning', 'fun', 'community'));
    ALTER TABLE options ADD COLUMN IF NOT EXISTS type text CHECK (type IN ('Digital', 'Physical', 'In-person', 'Hybrid'));
    ALTER TABLE options ADD COLUMN IF NOT EXISTS scale text CHECK (scale IN ('habits', 'work', 'community', 'world'));
    CREATE TABLE IF NOT EXISTS decisions (
      id text PRIMARY KEY,
      user_id text NOT NULL,
      problem_id text NOT NULL,
      kind text NOT NULL CHECK (kind IN ('pick', 'none', 'own')),
      option_id text,
      is_current boolean NOT NULL DEFAULT true,
      created_at timestamptz NOT NULL DEFAULT now(),
      replaced_at timestamptz,
      UNIQUE (id, user_id),
      FOREIGN KEY (problem_id, user_id) REFERENCES problems(id, user_id) ON DELETE CASCADE,
      FOREIGN KEY (option_id, user_id) REFERENCES options(id, user_id)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS decisions_one_current_uidx ON decisions(user_id, problem_id) WHERE is_current;
    CREATE TABLE IF NOT EXISTS option_edits (
      id text PRIMARY KEY,
      user_id text NOT NULL,
      decision_id text NOT NULL,
      option_id text NOT NULL,
      before_text text NOT NULL,
      after_text text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      FOREIGN KEY (decision_id, user_id) REFERENCES decisions(id, user_id) ON DELETE CASCADE,
      FOREIGN KEY (option_id, user_id) REFERENCES options(id, user_id)
    );
    CREATE TABLE IF NOT EXISTS decision_chips (
      id text PRIMARY KEY,
      user_id text NOT NULL,
      decision_id text NOT NULL,
      chip_kind text NOT NULL CHECK (chip_kind IN ('pick_reason', 'pass_reason', 'failure_reason')),
      chip_value text NOT NULL,
      free_text text,
      created_at timestamptz NOT NULL DEFAULT now(),
      FOREIGN KEY (decision_id, user_id) REFERENCES decisions(id, user_id) ON DELETE CASCADE,
      CHECK (
        (chip_kind = 'pick_reason' AND chip_value IN ('best_fit', 'fastest_to_build', 'most_novel', 'most_useful')) OR
        (chip_kind = 'pass_reason' AND chip_value IN ('too_big', 'wrong_audience', 'too_costly', 'too_similar', 'not_my_skills')) OR
        (chip_kind = 'failure_reason' AND chip_value IN ('all_too_similar', 'none_fits_my_skills', 'wrong_problem', 'better_angle', 'too_big', 'bad_timing'))
      )
    );
    CREATE TABLE IF NOT EXISTS problem_sources (
      id text PRIMARY KEY,
      user_id text NOT NULL,
      problem_id text NOT NULL,
      title text NOT NULL,
      type text NOT NULL CHECK (type IN ('news_article', 'research_paper', 'journal_article', 'press_release', 'white_paper', 'policy_report', 'art_publication', 'social_post', 'preprint')),
      publisher text,
      source_date date,
      link text NOT NULL,
      is_lead boolean NOT NULL DEFAULT false,
      paywall boolean,
      created_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (problem_id, link),
      FOREIGN KEY (problem_id, user_id) REFERENCES problems(id, user_id) ON DELETE CASCADE
    );
    INSERT INTO problem_sources (id, user_id, problem_id, title, type, publisher, source_date, link, is_lead, paywall)
    SELECT gen_random_uuid()::text, p.user_id, p.id, p.lead_article->>'title', 'news_article',
      p.lead_article->>'publisher',
      CASE WHEN p.lead_article->>'publishedAt' ~ '^\\d{4}-\\d{2}-\\d{2}' THEN (p.lead_article->>'publishedAt')::date ELSE NULL END,
      p.lead_article->>'link', true, NULL
    FROM problems p
    WHERE NOT EXISTS (SELECT 1 FROM problem_sources s WHERE s.problem_id = p.id)
      AND NULLIF(p.lead_article->>'title', '') IS NOT NULL AND NULLIF(p.lead_article->>'link', '') IS NOT NULL
    ON CONFLICT DO NOTHING;
  `);
  await pool.query(validationRecordsSchema);
  const legacy = await pool.query("SELECT id,user_id,title FROM projects WHERE visibility='public' AND public_slug IS NULL ORDER BY user_id,created_at,id");
  for (const project of legacy.rows) {
    let base = Array.from(String(project.title).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '')).slice(0, 60).join('').replace(/-+$/g, '') || 'project';
    let slug = base; let suffix = 2;
    while ((await pool.query('SELECT 1 FROM projects WHERE user_id=$1 AND public_slug=$2 AND id<>$3', [project.user_id, slug, project.id])).rowCount) slug = `${base}-${suffix++}`;
    await pool.query("UPDATE projects SET public_slug=$2 WHERE id=$1 AND public_slug IS NULL AND visibility='public'", [project.id, slug]);
  }
}

export { ensureSchema };
