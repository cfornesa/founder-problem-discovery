import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { ensureSchema } from '../src/db-schema.js';
import { generateProblems, publicFeedEligibility } from '../src/run-pipeline.js';
import { mapWithConcurrency } from '../src/search-retry.js';
import { registerManualRunRoutes } from '../src/manual-runs.js';

assert.ok(process.env.TEST_DATABASE_URL, 'Set TEST_DATABASE_URL to a disposable PostgreSQL database.');
const admin = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 2 });
const schema = 'choice_c_' + crypto.randomUUID().replaceAll('-', '');
let database;
try {
  await admin.query(`CREATE SCHEMA ${schema}`);
  database = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 2, options: `-c search_path=${schema}` });
  await ensureSchema(database);
  const profile = {
    summary: 'Fixture profile', skills: ['mapping'], workHistory: [], education: [], traits: ['curious'],
    interests: [], projects: [], limits: [], facts: ['Clinic work', 'Form mapping'],
    geography: { country: 'Fixtureland', region: 'North', city: 'Sample City' },
  };
  for (const user of ['counts-fail', 'normal']) {
    await database.query('INSERT INTO profiles(user_id, profile_json) VALUES ($1,$2)', [user, profile]);
  }
  const source = await readFile(new URL('../src/server.js', import.meta.url), 'utf8');
  function section(start, end) {
    const a = source.indexOf(start), b = source.indexOf(end, a);
    assert.ok(a >= 0 && b > a, start);
    return source.slice(a, b);
  }
  const articles = Array.from({ length: 60 }, (_, i) => ({
    title: `Clinic article ${i}`, publisher: 'Fixture News', date: '2026-11-22',
    publishedAt: '2026-11-22T12:00:00.000Z', geography: ['Sample City', 'North', 'Fixtureland'][i % 3],
    link: `https://example.test/article-${i}`,
  }));
  const candidates = Array.from({ length: 12 }, (_, i) => ({
    title: `Clinic forms ${i}`, whoHasIt: `Clinic staff ${i}`,
    statement: `Staff repeat form ${i} for each visit.`, direction: 'Map repeated fields and test a smaller form.',
    deliverable: 'A tested form map', firstMove: { action: 'Ask', target: 'three staff', minutes: 30 },
    geography: 'Sample City', pairing: { lead: i, sources: [i, (i + 1) % 60] }, factRefs: ['A'],
    type: 'Digital', scale: 'work', durability: 3,
    options: ['strong', 'unusual', 'wild'].map((role) => ({ role, text: `${role} form test` })),
  }));
  const transactions = [];
  let failCounts = false;
  let countFailures = 0;
  const pool = {
    async query(sql, params) {
      if (failCounts && sql.includes('SELECT role, intent, count(*)')) {
        countFailures++;
        throw new Error('Fixture count failure');
      }
      return database.query(sql, params);
    },
    async connect() {
      const connection = await database.connect();
      let transaction;
      return {
        async query(sql, params) {
          if (sql === 'BEGIN') { transaction = []; transactions.push(transaction); }
          if (transaction) transaction.push(sql.trim().split(/\s+/).slice(0, 3).join(' '));
          return connection.query(sql, params);
        },
        release() { connection.release(); },
      };
    },
  };
  const context = vm.createContext({
    Buffer, Date, Math, Map, Set, Object, String, Number, Array, JSON, Promise, Error, RegExp,
    crypto, pool, publicFeedEligibility, generateProblems, mapWithConcurrency, monthlyRunAllowance: 10,
    dayMs: 86400000, maxRunInputChars: 30000, topicSeeds: ['one', 'two', 'three'],
    configReady: () => true, hasNoProfileText: () => true,
    geographies: () => ['Sample City', 'North', 'Fixtureland'].map((query) => ({ query, label: query })),
    searchArticles: async () => articles,
    chooseArticlePool: async () => ({ articles, coveredPlaces: ['city', 'region', 'country'], passed: true,
      source: 'google_news', braveRequests: 0, braveFailures: 0 }),
    searchErrorDropCounts: () => ({}), isTestRunExempt: async () => false,
    currentMonthStart: () => '2026-11-01',
    addDays: (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10),
    normalizeForm: (value) => String(value || '').toLowerCase().trim(),
    factLabel: (index) => String.fromCharCode(65 + index),
    async callForUser(_user, _purpose, _system, _payload, _tokens, { runBudget }) {
      runBudget.callsUsed++;
      return { value: { problems: structuredClone(candidates) }, costUsd: 0.001 };
    },
    evaluateFollowups: async () => {}, composeIntentLine: () => 'Fixture',
    console, setTimeout, process: { env: {} },
  });
  vm.runInContext(
    section('async function reserveMonthlyRun(', 'async function callForUser(') +
    section('async function writeRunDiagnostic(', 'async function refundRunAllowance(') +
    section('async function refundRunAllowance(', 'async function runForUser(') +
    section('async function runForUser(', '\nasync function runDueUsers(') +
    section('async function optionCounts(', "\napp.get('/api/queue'") +
    '\nglobalThis.run = runForUser; globalThis.write = writeRunDiagnostic;', context,
  );
  for (const [user, failure] of [['counts-fail', true], ['normal', false]]) {
    failCounts = failure;
    const result = await context.run(user, 'manual');
    assert.equal(result.status, 201);
    assert.equal(result.body.outcome, 'set_saved');
    const saved = await database.query(`SELECT w.id, count(DISTINCT p.id)::int AS problems,
      count(s.id)::int AS sources, count(s.id) FILTER (WHERE s.is_lead)::int AS leads
      FROM weeks w JOIN problems p ON p.week_id=w.id JOIN problem_sources s ON s.problem_id=p.id
      WHERE w.user_id=$1 GROUP BY w.id`, [user]);
    assert.equal(saved.rowCount, 1);
    assert.deepEqual([saved.rows[0].problems, saved.rows[0].sources, saved.rows[0].leads], [12, 24, 12]);
    const diagnostic = await database.query(`SELECT outcome FROM run_diagnostics WHERE user_id=$1 AND run_execution_id=$2
      ORDER BY created_at DESC, id DESC LIMIT 1`, [user, result.body.executionId]);
    assert.equal(diagnostic.rows[0].outcome, 'set_saved');
    assert.equal((await database.query('SELECT run_count FROM monthly_usage WHERE user_id=$1', [user])).rows[0].run_count, 1);
    if (failure) {
      assert.equal(countFailures, 1);
      assert.equal(Object.values(result.body.report.roleCounts).reduce((a, b) => a + b, 0), 0);
      assert.equal(Object.values(result.body.report.intentCounts).reduce((a, b) => a + b, 0), 0);
      console.log('P1 EXERCISED: count failure preserves saved set and allowance.');
    } else {
      assert.deepEqual(Object.values(result.body.report.roleCounts), [12, 12, 12]);
      const actual = (await database.query('SELECT role, intent, count(*)::int AS count FROM options WHERE user_id=$1 GROUP BY role, intent', [user])).rows;
      for (const [role, count] of Object.entries(result.body.report.roleCounts)) {
        assert.equal(count, actual.filter((row) => row.role === role).reduce((sum, row) => sum + row.count, 0));
      }
      for (const [intent, count] of Object.entries(result.body.report.intentCounts)) {
        assert.equal(count, actual.filter((row) => row.intent === intent).reduce((sum, row) => sum + row.count, 0));
      }
      const tx = transactions.at(-1);
      assert.equal(tx[0], 'BEGIN');
      assert.equal(tx.at(-1), 'COMMIT');
      assert.equal(tx.filter((sql) => sql === 'INSERT INTO weeks').length, 1);
      assert.equal(tx.filter((sql) => sql === 'INSERT INTO problem_sources').length, 24);
      console.log('P2 EXERCISED: normal set, paired sources, transaction and real counts.');
    }
  }
  let poll;
  registerManualRunRoutes({ post() {}, get(_path, ...handlers) { poll = handlers.at(-1); } }, {
    pool, requireDb() {}, requireUser() {}, sameOrigin() {}, writeRunDiagnostic: context.write,
  });
  for (const [age, expected] of [[31, 'request_failure'], [1, 'running']]) {
    const executionId = crypto.randomUUID();
    await context.write(pool, { id: crypto.randomUUID(), userId: 'poll-user', runExecutionId: executionId,
      trigger: 'manual', attempt: 1, articles: 0, candidates: 0, valid: 0, dropCounts: {},
      outcome: 'running', stage: 'candidates', failureClass: 'none' });
    await database.query('UPDATE run_diagnostics SET created_at=now()-($1 * interval \'1 minute\') WHERE run_execution_id=$2', [age, executionId]);
    async function get() {
      let value;
      await poll({ userId: 'poll-user', params: { executionId } }, { json(v) { value = v; } }, (error) => { throw error; });
      return value;
    }
    assert.equal((await get()).outcome, expected);
    assert.equal((await get()).outcome, expected);
    const rows = (await database.query('SELECT outcome, error_code, failure_class, stage FROM run_diagnostics WHERE run_execution_id=$1 ORDER BY created_at', [executionId])).rows;
    assert.equal(rows.length, age === 31 ? 2 : 1);
    if (age === 31) assert.deepEqual(rows[1], { outcome: 'request_failure', error_code: 'RUN_ORPHANED', failure_class: 'instrument', stage: 'candidates' });
  }
  console.log('P3 EXERCISED: orphan closes once and recent run remains running.');
  const browser = vm.createContext({ window: {}, Date, setTimeout });
  vm.runInContext(await readFile(new URL('../public/manual-run-poll.js', import.meta.url), 'utf8'), browser);
  let requests = 0;
  const stopped = await browser.window.pollManualRun('fixture', async () => { requests++; return { outcome: 'running' }; }, null, 2, 10);
  assert.equal(stopped.outcome, 'request_failure');
  assert.equal(stopped.error, 'The run stopped before it finished. Try again later.');
  assert.ok(requests > 0 && requests < 1000);
  console.log('P4 EXERCISED: client stops when its duration expires.');
} finally {
  if (database) await database.end();
  await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
  await admin.end();
}
