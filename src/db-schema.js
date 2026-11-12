async function ensureSchema(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS profiles (
      user_id text PRIMARY KEY,
      profile_json jsonb NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS weeks (
      id text PRIMARY KEY,
      user_id text NOT NULL,
      week_start date NOT NULL,
      state text NOT NULL CHECK (state IN ('ready', 'partial', 'failed')),
      reason text,
      cost_usd numeric(12,6) NOT NULL DEFAULT 0,
      search_queries jsonb NOT NULL DEFAULT '[]'::jsonb,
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
      window_start date,
      next_run_at timestamptz,
      updated_at timestamptz NOT NULL DEFAULT now()
    );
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
    ALTER TABLE problems ADD COLUMN IF NOT EXISTS who_has_it text;
    ALTER TABLE problems ADD COLUMN IF NOT EXISTS first_move text;
    ALTER TABLE problems ADD COLUMN IF NOT EXISTS direction text;
    ALTER TABLE problems ADD COLUMN IF NOT EXISTS deliverable text;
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
  `);
}

export { ensureSchema };
