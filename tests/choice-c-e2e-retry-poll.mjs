import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import express from 'express';
import pg from 'pg';
import { ensureSchema } from '../src/db-schema.js';
import { generateProblems, publicFeedEligibility } from '../src/run-pipeline.js';
import { mapWithConcurrency } from '../src/search-retry.js';
import { registerManualRunRoutes } from '../src/manual-runs.js';

assert.ok(process.env.TEST_DATABASE_URL, 'Set TEST_DATABASE_URL to a disposable PostgreSQL database.');
const admin = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 2 });
const schema = 'choice_c_e2e_' + crypto.randomUUID().replaceAll('-', '');
let database;
let server;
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
const enteredRetry = deferred();
const releaseRetry = deferred();
const calls = [];
let failAlways = false;
const running = new Map();

try {
  await admin.query(`CREATE SCHEMA ${schema}`);
  database = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 2, options: `-c search_path=${schema}` });
  await ensureSchema(database);
  const profile = {
    summary: 'Fixture profile', skills: ['mapping'], workHistory: [], education: [], traits: ['curious'],
    interests: [], projects: [], limits: [], facts: ['Clinic work', 'Form mapping'],
    geography: { country: 'Fixtureland', region: 'North', city: 'Sample City' },
  };
  for (const user of ['manual-founder', 'scheduled-founder']) {
    await database.query('INSERT INTO profiles(user_id, profile_json) VALUES ($1,$2)', [user, profile]);
  }
  const source = await readFile(new URL('../src/server.js', import.meta.url), 'utf8');
  const extract = (startMarker, endMarker) => {
    const start = source.indexOf(startMarker);
    const end = source.indexOf(endMarker, start);
    assert.ok(start >= 0 && end > start, 'Server extraction markers must exist');
    return source.slice(start, end);
  };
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
  const context = vm.createContext({
    Buffer, Date, Math, Map, Set, Object, String, Number, Array, JSON, Promise, Error, RegExp,
    crypto, pool: database, publicFeedEligibility, generateProblems, mapWithConcurrency,
    dayMs: 86400000, maxRunInputChars: 30000, monthlyRunAllowance: 30, topicSeeds: ['one', 'two', 'three'],
    configReady: () => true, hasNoProfileText: () => true,
    geographies: () => ['Sample City', 'North', 'Fixtureland'].map((query) => ({ query, label: query })),
    searchArticles: async () => articles,
    chooseArticlePool: async () => ({ articles, coveredPlaces: ['city', 'region', 'country'], passed: true,
      source: 'google_news', braveRequests: 0, braveFailures: 0 }),
    searchErrorDropCounts: () => ({}), isTestRunExempt: async () => false,
    addDays: (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10),
    normalizeForm: (value) => String(value || '').toLowerCase().trim(),
    factLabel: (index) => String.fromCharCode(65 + index),
    async callForUser(user, _purpose, system, payload, _tokens, { runBudget }) {
      runBudget.callsUsed++;
      calls.push({ user, system, payload });
      if (failAlways || calls.length === 1) {
        throw Object.assign(new Error('Fixture provider failed'), { code: 'PROVIDER_HTTP_ERROR', httpStatus: 500 });
      }
      if (calls.length === 2) {
        enteredRetry.resolve();
        await releaseRetry.promise;
      }
      return { value: { problems: structuredClone(candidates) }, costUsd: 0.001 };
    },
    evaluateFollowups: async () => {}, optionCounts: async () => ({}), composeIntentLine: () => 'Fixture',
    console, setTimeout, process: { env: {} },
  });
  vm.runInContext(
    extract('function currentMonthStart(', '\nasync function isTestRunExempt(')
    + extract('async function reserveMonthlyRun(', '\nasync function callForUser(')
    + extract('async function writeRunDiagnostic(', '\nasync function runDueUsers(')
    + '\nglobalThis.run = runForUser; globalThis.write = writeRunDiagnostic;',
    context,
  );
  const app = express();
  app.use(express.json());
  const requireDb = (_req, _res, next) => next();
  const requireUser = (req, _res, next) => { req.userId = 'manual-founder'; next(); };
  const sameOrigin = (req, res, next) => req.get('origin') === `http://${req.get('host')}`
    ? next() : res.status(403).json({ error: 'blocked' });
  registerManualRunRoutes(app, {
    pool: database, requireDb, requireUser, sameOrigin, writeRunDiagnostic: context.write,
    runForUser(...args) {
      const result = context.run(...args);
      running.set(args[2], result);
      return result;
    },
  });
  server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  async function request(path, options = {}) {
    const response = await fetch(baseUrl + path, {
      ...options, headers: { origin: baseUrl, 'content-type': 'application/json' },
    });
    assert.ok(response.ok, `HTTP ${response.status}`);
    return response.json();
  }
  const start = await request('/api/run', { method: 'POST', body: '{}' });
  assert.equal(start.outcome, 'running');
  await bounded(enteredRetry.promise);
  const diagnostics = async (executionId) => (await database.query(
    'SELECT outcome, error_code, calls_used FROM run_diagnostics WHERE run_execution_id=$1 ORDER BY created_at, id',
    [executionId],
  )).rows;
  const heldRows = await diagnostics(start.executionId);
  assert.equal(heldRows.at(-1).outcome, 'provider_error');
  assert.equal(heldRows.at(-1).error_code, 'PROVIDER_HTTP_ERROR');
  const heldPoll = await request(`/api/run/${start.executionId}`);
  assert.equal(heldPoll.outcome, 'running');
  console.log('P1 EXERCISED: HTTP poll reports running while the retry is held.');

  releaseRetry.resolve();
  const result = await bounded(running.get(start.executionId));
  assert.equal(result.body.outcome, 'set_saved');
  const savedPoll = await request(`/api/run/${start.executionId}`);
  assert.equal(savedPoll.outcome, 'set_saved');
  const saved = await database.query(
    'SELECT w.id, count(p.id)::int AS problems FROM weeks w JOIN problems p ON p.week_id=w.id WHERE w.user_id=$1 GROUP BY w.id',
    ['manual-founder'],
  );
  assert.equal(saved.rowCount, 1);
  assert.ok(saved.rows[0].problems >= 4);
  assert.equal(savedPoll.weekId, saved.rows[0].id);
  console.log('P2 EXERCISED: HTTP poll returns the saved week with its problems.');

  const outcomes = (await diagnostics(start.executionId)).map((row) => row.outcome);
  assert.deepEqual(outcomes.filter((outcome) => ['provider_error', 'generation_passed'].includes(outcome)),
    ['provider_error', 'generation_passed']);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].system, calls[1].system);
  assert.equal(calls[0].payload, calls[1].payload);
  console.log('P3 EXERCISED: diagnostics show error before pass; two model calls.');

  failAlways = true;
  const scheduled = await bounded(context.run('scheduled-founder', 'scheduled'));
  assert.equal(scheduled.body.outcome, 'request_failure');
  assert.equal(calls.filter((call) => call.user === 'scheduled-founder').length, 1);
  const scheduledRows = await diagnostics(scheduled.body.executionId);
  assert.ok(scheduledRows.some((row) => row.outcome === 'provider_error'));
  assert.ok(!scheduledRows.some((row) => row.outcome === 'set_saved'));
  console.log('P4 EXERCISED: scheduled failure makes one model call and saves no set.');
} finally {
  releaseRetry.resolve();
  if (server) await new Promise((resolve) => server.close(resolve));
  await Promise.allSettled(running.values());
  if (database) await database.end();
  await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
  await admin.end();
}
