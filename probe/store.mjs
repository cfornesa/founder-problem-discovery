import pg from 'pg';

export function probePool() {
  const connectionString = process.env.PROBE_DEV_DATABASE_URL ||
    (!process.env.REPLIT_DEPLOYMENT && process.env.NODE_ENV !== 'production' ? process.env.DATABASE_URL : null);
  if (!connectionString) throw new Error('Development probe database is not configured.');
  return new pg.Pool({ connectionString, max: 2, allowExitOnIdle: true, connectionTimeoutMillis: 5000 });
}

export async function setup(pool) {
  await pool.query(`CREATE TABLE IF NOT EXISTS probe_entries (
    id text PRIMARY KEY, title text NOT NULL, state text NOT NULL
  )`);
  await pool.query(`CREATE TABLE IF NOT EXISTS probe_heartbeats (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    caller text NOT NULL, started_at timestamptz NOT NULL
  )`);
  await pool.query(`INSERT INTO probe_entries (id,title,state) VALUES
    ('published','Published entry','published'), ('draft','Draft entry','draft'),
    ('private','Private entry','private') ON CONFLICT (id) DO UPDATE
    SET title=EXCLUDED.title,state=EXCLUDED.state`);
}
