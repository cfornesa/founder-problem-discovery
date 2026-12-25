import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { ensureSchema } from '../src/db-schema.js';
import { mapWithConcurrency } from '../src/search-retry.js';

assert.ok(process.env.TEST_DATABASE_URL, 'Set TEST_DATABASE_URL to a fresh disposable local database.');
const url = new URL(process.env.TEST_DATABASE_URL);
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname));
assert.match(url.pathname, /^\/s2_[a-z0-9_]+$/);
const pools = [0, 1, 2].map(() => new pg.Pool({ connectionString: url.href, max: 5, connectionTimeoutMillis: 3000 }));
const source = await readFile(new URL('../src/server.js', import.meta.url), 'utf8');
function slice(start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a);
  assert.ok(a >= 0 && b > a, 'Missing source markers');
  return source.slice(a, b);
}
const program = slice('function currentMonthStart(', 'async function isTestRunExempt(')
  + 'async function isTestRunExempt() { return false; }\n'
  + slice('async function reserveMonthlyRun(', 'async function callForUser(')
  + slice('async function writeRunDiagnostic(', 'const runsInFlight = new Set();')
  + slice('const runsInFlight = new Set();', 'async function recoverStaleRuns(')
  + slice('async function runDueUsers(', 'registerManualRunRoutes(app,')
  + '\nglobalThis.run = runForUser; globalThis.due = runDueUsers;';
let gate = null;
function park() {
  let enter, release;
  const started = new Promise(resolve => { enter = resolve; });
  const waiting = new Promise(resolve => { release = resolve; });
  gate = { enter, waiting };
  return { started, release };
}
let lockPid;
const contexts = pools.slice(0, 2).map((pool, instance) => {
  const wrapped = {
    query: (...args) => pool.query(...args),
    async connect() {
      const client = await pool.connect();
      return {
        async query(sql, params) {
          if (instance === 0 && sql.includes('pg_try_advisory_lock')) {
            lockPid = (await client.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
            client.on('error', () => {}); // The test terminates this checked-out connection.
          }
          return client.query(sql, params);
        },
        release: (...args) => client.release(...args),
      };
    },
  };
  const context = vm.createContext({
    crypto, pool: wrapped, dbReady: true, recoverStaleRuns: async () => new Set(), console, Date, Promise, Set, Buffer, RegExp,
    monthlyRunAllowance: 30, dayMs: 86400000, topicSeeds: ['clinic'],
    configReady: () => true, hasNoProfileText: () => true,
    geographies: () => [{ query: 'City', label: 'City' }],
    addDays: (date, n) => new Date(Date.parse(date + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10),
    mapWithConcurrency,
    async searchArticles() {
      if (gate) { const current = gate; gate = null; current.enter(); await current.waiting; }
      return [];
    },
    chooseArticlePool: async () => ({ articles: [], coveredPlaces: [], braveFailures: 0, braveRequests: 0, passed: false, source: 'google_news' }),
    searchErrorDropCounts: () => ({}), process: { env: {} },
  });
  vm.runInContext(program, context);
  return context;
});
const [a, b] = contexts;
const db = pools[2];
const usage = async () => (await db.query('SELECT * FROM monthly_usage ORDER BY user_id, month_start')).rows;
const refusal = async (run, id) => {
  const executionId = crypto.randomUUID();
  const result = await run(id, 'manual', null, executionId);
  assert.equal(result.status, 409);
  assert.equal(result.body.outcome, 'guard_refusal');
  const row = (await db.query('SELECT error_code, failure_class, calls_used, cost_usd FROM run_diagnostics WHERE run_execution_id=$1', [executionId])).rows[0];
  assert.equal(row.error_code, 'MANUAL_RUN_IN_FLIGHT');
  assert.equal(row.failure_class, 'guard');
  assert.equal(Number(row.calls_used), 0);
  assert.equal(Number(row.cost_usd), 0);
  return result;
};
try {
  await ensureSchema(db);
  for (const id of ['U', 'V']) {
    await db.query('INSERT INTO profiles(user_id,profile_json) VALUES($1,$2)', [id, {
      facts: ['Clinic work', 'Form mapping'], geography: { country: 'Test', region: 'North', city: 'City' },
    }]);
  }
  let hold = park();
  let running = a.run('U', 'manual');
  await hold.started;
  const before = await usage();
  const same = await refusal(a.run, 'U');
  assert.deepEqual(await usage(), before);
  const cross = await refusal(b.run, 'U');
  assert.equal(cross.body.error, same.body.error);
  assert.deepEqual(await usage(), before);
  console.log('P1 PASS: same and cross-instance refusals have identical allowance and usage effects.');
  const different = await b.run('V', 'manual');
  assert.equal(different.body.outcome, 'pool_failure');
  console.log('P3 PASS: V admitted while U is held.');
  hold.release();
  await running;
  assert.equal((await b.run('U', 'manual')).body.outcome, 'pool_failure');
  console.log('P2 PASS: U admitted after release.');
  hold = park();
  running = a.run('U', 'manual');
  await hold.started;
  assert.equal((await db.query('SELECT pg_terminate_backend($1) AS terminated', [lockPid])).rows[0].terminated, true);
  // Wait for PostgreSQL to release the terminated backend's locks.
  for (let i = 0; i < 100; i++) {
    if (!(await db.query('SELECT 1 FROM pg_stat_activity WHERE pid=$1', [lockPid])).rowCount) break;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  assert.equal((await b.run('U', 'manual')).body.outcome, 'pool_failure');
  hold.release();
  await running;
  console.log('P4 PASS: terminating the lock backend permits a new admission.');

  let calls = 0, queries = 0, release, entered;
  const started = new Promise(resolve => { entered = resolve; });
  const wait = new Promise(resolve => { release = resolve; });
  let failQuery = false, failRun = false;
  const scheduler = vm.createContext({
    Date, console: { info() {} }, dbReady: true, recoverStaleRuns: async () => new Set(),
    pool: { async query() {
      queries++;
      if (failQuery) { failQuery = false; throw new Error('fixture'); }
      return { rows: [{ user_id: 'U' }] };
    } },
    async runForUser() {
      calls++;
      if (calls === 1) { entered(); await wait; }
      if (failRun) { failRun = false; throw new Error('fixture run'); }
      return { status: 200 };
    },
  });
  vm.runInContext(slice('let schedulerPassRunning = false;', 'async function recoverStaleRuns(') + slice('async function runDueUsers(', 'registerManualRunRoutes(app,') + '\nglobalThis.due = runDueUsers;', scheduler);
  const first = scheduler.due();
  await started;
  await scheduler.due();
  assert.equal(calls, 1);
  assert.equal(queries, 1);
  release();
  await first;
  await scheduler.due();
  assert.equal(calls, 2);
  failQuery = true;
  await assert.rejects(scheduler.due(), /fixture/);
  await scheduler.due();
  assert.equal(calls, 3);
  failRun = true;
  await scheduler.due();
  await scheduler.due();
  assert.equal(calls, 5);
  console.log('P5 PASS: overlapping pass skipped; normal and throwing passes clear the guard.');
} finally {
  await Promise.all(pools.map(pool => pool.end()));
}
