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
let gate;
const deferred = () => {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
};
async function bounded(promise) {
  let timer;
  try {
    return await Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Fixture timed out')), 10000);
    })]);
  } finally { clearTimeout(timer); }
}

try {
  await admin.query(`CREATE SCHEMA ${schema}`);
  database = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 2, options: `-c search_path=${schema}` });
  await ensureSchema(database);
  const profile = {
    summary: 'Fixture profile', skills: ['mapping'], workHistory: [], education: [], traits: ['curious'],
    interests: [], projects: [], limits: [], facts: ['Clinic work', 'Form mapping'],
    geography: { country: 'Fixtureland', region: 'North', city: 'Sample City' },
  };
  for (const user of ['one', 'two', 'three', 'four']) {
    await database.query('INSERT INTO profiles(user_id, profile_json) VALUES ($1,$2)', [user, profile]);
  }
  const source = await readFile(new URL('../src/server.js', import.meta.url), 'utf8');
  const start = source.indexOf('async function runForUser(');
  const end = source.indexOf('\nasync function runDueUsers(', start);
  assert.ok(start >= 0 && end > start);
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
  const pool = {
    query: (...args) => database.query(...args),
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
  const calls = [];
  let entered;
  let reservations = 0;
  const context = vm.createContext({
    Buffer, Date, Math, Map, Set, Object, String, Number, Array, JSON, Promise, Error, RegExp,
    crypto, pool, publicFeedEligibility, generateProblems, mapWithConcurrency,
    dayMs: 86400000, maxRunInputChars: 30000, topicSeeds: ['one', 'two', 'three'],
    configReady: () => true, hasNoProfileText: () => true,
    geographies: () => ['Sample City', 'North', 'Fixtureland'].map((query) => ({ query, label: query })),
    searchArticles: async () => articles,
    chooseArticlePool: async () => ({ articles, coveredPlaces: ['city', 'region', 'country'], passed: true,
      source: 'google_news', braveRequests: 0, braveFailures: 0 }),
    searchErrorDropCounts: () => ({}), isTestRunExempt: async () => false,
    currentMonthStart: () => '2026-11-01', reserveMonthlyRun: async () => { reservations++; return true; },
    refundRunAllowance: async () => {}, writeRunDiagnostic: async () => true,
    addDays: (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10),
    normalizeForm: (value) => String(value || '').toLowerCase().trim(),
    factLabel: (index) => String.fromCharCode(65 + index),
    async callForUser(user, _purpose, _system, _payload, _tokens, { runBudget }) {
      calls.push(user);
      runBudget.callsUsed++;
      entered?.resolve();
      if (gate) await gate.promise;
      return { value: { problems: structuredClone(candidates) }, costUsd: 0.001 };
    },
    evaluateFollowups: async () => {}, optionCounts: async () => ({}), composeIntentLine: () => 'Fixture',
    console, setTimeout, process: { env: {} },
  });
  vm.runInContext(source.slice(start, end) + '\nglobalThis.run = runForUser;', context);

  gate = deferred();
  entered = deferred();
  const first = context.run('one', 'manual');
  const second = context.run('two', 'scheduled');
  await bounded((async () => {
    while (calls.length < 2) await new Promise((resolve) => setTimeout(resolve, 10));
  })());
  assert.equal(database.totalCount, 2);
  assert.equal(database.idleCount, 2, 'both connections returned while models wait');
  assert.equal((await bounded(database.query('SELECT 1 AS alive'))).rows[0].alive, 1);
  gate.resolve();
  const results = await bounded(Promise.all([first, second]));
  assert.deepEqual(results.map((result) => result.status), [201, 201]);
  console.log('P1 EXERCISED: two concurrent users finished with a real pool of two.');

  for (const [user, firstTrigger, secondTrigger] of [['three', 'manual', 'scheduled'], ['four', 'scheduled', 'manual']]) {
    gate = deferred();
    entered = deferred();
    const running = context.run(user, firstTrigger);
    await bounded(entered.promise);
    const before = calls.length;
    const reservedBefore = reservations;
    const refused = await bounded(context.run(user, secondTrigger));
    assert.equal(refused.status, 409);
    assert.equal(refused.body.outcome, 'guard_refusal');
    assert.equal(calls.length, before, 'refused trigger made no model call');
    assert.equal(reservations, reservedBefore, 'refused trigger reserved no run allowance');
    gate.resolve();
    assert.equal((await bounded(running)).status, 201);
  }
  console.log('P2 EXERCISED: second trigger refused before model admission in both orders.');

  const saved = await database.query(`SELECT w.id, count(DISTINCT p.id)::int AS problems,
    count(s.id)::int AS sources, count(s.id) FILTER (WHERE s.is_lead)::int AS leads
    FROM weeks w JOIN problems p ON p.week_id=w.id JOIN problem_sources s ON s.problem_id=p.id
    WHERE w.user_id='one' GROUP BY w.id`);
  assert.equal(saved.rowCount, 1);
  assert.deepEqual([saved.rows[0].problems, saved.rows[0].sources, saved.rows[0].leads], [12, 24, 12]);
  assert.equal(transactions.length, 4);
  assert.ok(transactions.every((tx) => tx[0] === 'BEGIN' && tx.at(-1) === 'COMMIT'
    && tx.filter((sql) => sql === 'INSERT INTO weeks').length === 1
    && tx.filter((sql) => sql === 'INSERT INTO problem_sources').length === 24));
  console.log('P3 EXERCISED: each set saved in one transaction with 12 problems and 24 paired sources.');

  let poll;
  let outcome;
  const app = { post() {}, get(_path, ...handlers) { poll = handlers.at(-1); } };
  registerManualRunRoutes(app, {
    pool: { query: async () => ({ rows: [{ outcome, stage: 'candidates' }] }) },
    requireDb() {}, requireUser() {}, sameOrigin() {},
  });
  for (outcome of ['generation_retry', 'generation_passed']) {
    let response;
    await poll({ userId: 'one', params: { executionId: 'fixture' } },
      { json(value) { response = value; } }, (error) => { throw error; });
    assert.equal(response.outcome, 'running');
  }
  console.log('R1 poll PASS: generation_retry and generation_passed both return running.');
} finally {
  gate?.resolve();
  if (database) await database.end();
  await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
  await admin.end();
}
