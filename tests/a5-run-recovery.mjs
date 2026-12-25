import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { ensureSchema } from '../src/db-schema.js';
import { generateProblems, publicFeedEligibility } from '../src/run-pipeline.js';
import { chooseArticlePool } from '../src/article-pool.js';
import { mapWithConcurrency } from '../src/search-retry.js';
import { registerManualRunRoutes, manualRunOrphanMs } from '../src/manual-runs.js';

assert.ok(process.env.TEST_DATABASE_URL, 'Set a fresh disposable local database URL.');
const url = new URL(process.env.TEST_DATABASE_URL);
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname));
assert.match(url.pathname, /^\/a5_[a-z0-9_]+$/);
const pools = ['a5_doomed', 'a5_live', 'a5_observer'].map(application_name =>
  new pg.Pool({ connectionString: url.href, application_name, max: 8 }));
for (const pool of pools) {
  pool.on('error', () => {});
  pool.on('connect', client => client.on('error', () => {}));
}
const db = pools[2];
const source = await readFile(new URL('../src/server.js', import.meta.url), 'utf8');
function section(start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a);
  assert.ok(a >= 0 && b > a, 'Missing source markers');
  return source.slice(a, b);
}
const program = section('async function withRunProfile(', 'async function callForUser(')
  + section('function currentMonthStart(', 'async function isTestRunExempt(')
  + 'async function isTestRunExempt() { return false; }\n'
  + section('async function reserveMonthlyRun(', 'async function callForUser(')
  + section('async function writeRunDiagnostic(', 'registerManualRunRoutes(app,')
  + '\nglobalThis.run = runForUser; globalThis.due = runDueUsers; globalThis.writeDiagnostic = writeRunDiagnostic;';
const profile = {
  summary: 'Fixture profile', skills: [], workHistory: [], education: [], traits: [], interests: [],
  projects: [], limits: [], facts: ['Clinic work', 'Form mapping'],
  geography: { country: 'Fixtureland', region: 'North', city: 'Sample City' },
};
const places = ['Sample City', 'North', 'Fixtureland'];
const articles = Array.from({ length: 60 }, (_, i) => ({
  title: `Clinic article ${i}`, publisher: 'Fixture News', date: '2026-11-22',
  publishedAt: '2026-11-22T12:00:00.000Z', geography: places[i % 3], link: `https://example.test/article-${i}`,
}));
const candidates = Array.from({ length: 12 }, (_, i) => ({
  title: `Clinic forms ${i}`, whoHasIt: `Clinic staff ${i}`,
  statement: `Staff repeat form ${i} for each visit.`, direction: 'Map repeated fields and test a smaller form.',
  deliverable: 'A tested form map', firstMove: { action: 'Ask', target: 'three staff', minutes: 30 },
  geography: 'Sample City', pairing: { lead: i, sources: [i, (i + 1) % 60] }, factRefs: ['A'],
  type: 'Digital', scale: 'work', durability: 3,
  options: ['strong', 'unusual', 'wild'].map(role => ({ role, text: `${role} form test` })),
}));
function park() {
  let enter, release;
  const started = new Promise(resolve => { enter = resolve; });
  const waiting = new Promise(resolve => { release = resolve; });
  return { started, waiting, enter, release };
}
let gate;
let calls = 0;
const contexts = pools.slice(0, 2).map(pool => {
  const context = vm.createContext({
    crypto, pool, dbReady: true, console, Date, Promise, Set, Map, Buffer, RegExp, Number, Object,
    scheduledRunStaleMs: 25, manualRunOrphanMs: 25,
    generateProblems, publicFeedEligibility, chooseArticlePool, mapWithConcurrency,
    dayMs: 86400000, maxRunInputChars: 30000, monthlyRunAllowance: 30, topicSeeds: ['one', 'two', 'three'],
    configReady: () => true, hasNoProfileText: () => true,
    geographies: () => places.map(query => ({ query, label: query })),
    async searchArticles() {
      return articles;
    },
    searchErrorDropCounts: () => ({}),
    addDays: (date, n) => new Date(Date.parse(date + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10),
    normalizeForm: value => String(value || '').toLowerCase().trim(),
    factLabel: index => String.fromCharCode(65 + index),
    async callForUser(_user, _purpose, _system, _payload, _tokens, { runBudget }) {
      calls++; runBudget.callsUsed++;
      if (gate) {
        if (!gate.primed) { gate.primed = true; return { value: { problems: [] }, costUsd: 0 }; }
        const current = gate; gate = null; current.enter(); await current.waiting;
      }
      return { value: { problems: structuredClone(candidates) }, costUsd: 0.001 };
    },
    evaluateFollowups: async () => {}, optionCounts: async () => ({}), composeIntentLine: () => 'Fixture',
    process: { env: {} }, setTimeout,
  });
  vm.runInContext(program, context);
  return context;
});
const [dead, live] = contexts;
const sleep = () => new Promise(resolve => setTimeout(resolve, 60));
async function rows(sql, args = []) { return (await db.query(sql, args)).rows; }
async function settings(user) {
  return (await rows('SELECT * FROM run_settings WHERE user_id=$1', [user]))[0];
}
async function diagnostics(user, code) {
  return rows('SELECT * FROM run_diagnostics WHERE user_id=$1 AND error_code=$2', [user, code]);
}
async function kill() {
  const killed = await rows("SELECT pg_terminate_backend(pid) AS killed FROM pg_stat_activity WHERE application_name='a5_doomed' AND datname=current_database()");
  assert.ok(killed.length && killed.every(row => row.killed));
  for (let i = 0; i < 100; i++) {
    if (!(await rows("SELECT 1 FROM pg_stat_activity WHERE application_name='a5_doomed' AND datname=current_database()")).length) return;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  assert.fail('Terminated backends still present');
}
async function doomed(user, trigger = 'scheduled') {
  const hold = park(); gate = hold;
  const executionId = crypto.randomUUID();
  // A killed process never resumes its parked provider call.
  void dead.run(user, trigger, null, executionId).catch(() => {});
  await hold.started;
  await sleep();
  return executionId;
}
try {
  assert.equal((await rows("SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema='public'"))[0].n, 0);
  await ensureSchema(db);
  for (const user of ['recover', 'twice', 'live', 'manual', 'due', 'closed']) {
    await db.query('INSERT INTO profiles(user_id,profile_json) VALUES($1,$2)', [user, profile]);
  }
  // Save a real prior week, then make the next window due.
  assert.equal((await live.run('recover', 'scheduled')).body.outcome, 'set_saved');
  const prior = (await rows("SELECT * FROM weeks WHERE user_id='recover'"))[0];
  await db.query("UPDATE weeks SET week_start=current_date - 8 WHERE user_id='recover'");
  prior.week_start = (await rows("SELECT week_start FROM weeks WHERE user_id='recover'"))[0].week_start;
  await db.query("UPDATE run_settings SET window_start=current_date - 8, next_run_at=now() WHERE user_id='recover'");
  const id = await doomed('recover');
  const window = (await settings('recover')).window_start;
  await kill();
  await db.query("INSERT INTO run_settings(user_id,next_run_at) VALUES('due',now() - interval '1 second')");
  const before = calls;
  await live.due();
  assert.equal(calls - before, 2);
  const marks = await diagnostics('recover', 'RUN_ORPHANED');
  assert.equal(marks.length, 1); assert.equal(marks[0].run_execution_id, id);
  assert.equal((await rows("SELECT count(*)::int AS n FROM run_diagnostics WHERE run_execution_id=$1 AND outcome='set_saved'", [id]))[0].n, 1);
  assert.deepEqual((await settings('recover')).window_start, window);
  assert.equal((await rows("SELECT count(*)::int AS n FROM weeks WHERE user_id='recover' AND week_start=$1", [window]))[0].n, 1);
  assert.deepEqual((await rows('SELECT * FROM weeks WHERE id=$1', [prior.id]))[0], prior);
  console.log('P1 PASS: same execution and window saved; prior week unchanged.');
  assert.equal((await rows("SELECT count(*)::int AS n FROM weeks WHERE user_id='due'"))[0].n, 1);
  console.log('P5 PASS: due user ran in the recovery pass; recovered user ran once.');
  await db.query("INSERT INTO run_settings(user_id,next_run_at) VALUES('twice',now())");
  const twice = await doomed('twice'); await kill();
  const hold = park(); gate = hold;
  const pass = live.due();
  await hold.started; await sleep();
  // Terminate the live pool's lock backend for the second simulated process death.
  const killed = await rows("SELECT pg_terminate_backend(pid) AS killed FROM pg_stat_activity WHERE application_name='a5_live' AND datname=current_database()");
  assert.ok(killed.length && killed.every(row => row.killed));
  // Leave the parked pass suspended, and use the observer as the next process.
  const observer = vm.createContext({ ...live, pool: db });
  vm.runInContext(program, observer);
  await sleep();
  const callsBefore = calls;
  await observer.due();
  assert.equal(calls, callsBefore);
  assert.equal((await diagnostics('twice', 'RUN_ORPHANED')).filter(row => row.run_execution_id === twice).length, 1);
  assert.ok(new Date((await settings('twice')).next_run_at) > new Date());
  console.log('P2 PASS: second death was not restarted or marked again.');
  // The remaining proofs use the observer process.
  const active = park(); gate = active;
  const running = observer.run('live', 'scheduled');
  await active.started; await sleep();
  await observer.due();
  assert.equal((await diagnostics('live', 'RUN_ORPHANED')).length, 0);
  active.release();
  assert.equal((await running).body.outcome, 'set_saved');
  console.log('P3 PASS: held lock protected the live run; it saved normally.');
  const routes = {};
  registerManualRunRoutes({
    post(path, ...handlers) { routes[path] = handlers.at(-1); },
    get(path, ...handlers) { routes[path] = handlers.at(-1); },
  }, {
    pool: pools[0], runForUser: dead.run,
    writeRunDiagnostic: (pool, record) => dead.withRunProfile(pool, record.userId, client => dead.writeDiagnostic(client, record)),
  });
  const manualHold = park(); gate = manualHold;
  let started;
  await routes['/api/run']({ userId: 'manual', body: {} }, {
    status() { return this; }, json(value) { started = value; },
  }, error => { throw error; });
  const manual = started.executionId;
  await manualHold.started; await sleep();
  await kill(); await sleep();
  const manualBefore = calls;
  await observer.due();
  const manualMarks = await diagnostics('manual', 'RUN_ORPHANED');
  assert.equal(manualMarks.length, 1);
  assert.equal(manualMarks[0].run_execution_id, manual);
  assert.equal(manualMarks[0].trigger_kind, 'manual');
  assert.equal(manualMarks[0].outcome, 'request_failure');
  assert.equal(manualMarks[0].failure_class, 'instrument');
  assert.equal(calls, manualBefore);
  let response;
  await routes['/api/run/:executionId']({ userId: 'manual', params: { executionId: manual } },
    { json(value) { response = value; } }, error => { throw error; });
  assert.equal(response.outcome, 'request_failure');
  assert.match(response.error, /stopped before/);
  console.log('P4 PASS: tick closed manual run; poll read stored failure without restart.');
  const originalChoose = observer.chooseArticlePool;
  observer.chooseArticlePool = async () => ({ articles: [], coveredPlaces: [], braveFailures: 0, braveRequests: 0, passed: false, source: 'google_news' });
  assert.equal((await observer.run('closed', 'scheduled')).body.outcome, 'pool_failure');
  observer.chooseArticlePool = originalChoose;
  await observer.due();
  assert.equal((await diagnostics('closed', 'RUN_ORPHANED')).length, 0);
  assert.ok(new Date((await settings('closed')).next_run_at) > new Date());
  console.log('P6 PASS: closed pool failure retained its day deferral.');
} finally {
  await db.end();
  // A killed process retains its parked JavaScript stack until this fixture exits.
  for (const pool of pools.slice(0, 2)) void pool.end();
}
