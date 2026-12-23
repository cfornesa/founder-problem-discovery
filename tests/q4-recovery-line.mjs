import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { ensureSchema } from '../src/db-schema.js';
import { generateProblems, publicFeedEligibility } from '../src/run-pipeline.js';
import { mapWithConcurrency } from '../src/search-retry.js';

assert.ok(process.env.TEST_DATABASE_URL, 'Set TEST_DATABASE_URL to a disposable PostgreSQL database.');
const admin = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 2 });
const schema = 'q4_recovery_' + crypto.randomUUID().replaceAll('-', '');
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
  const source = await readFile(new URL('../src/server.js', import.meta.url), 'utf8');
  function extract(startMarker, endMarker) {
    const start = source.indexOf(startMarker);
    const end = source.indexOf(endMarker, start);
    assert.ok(start >= 0 && end > start, 'Server extraction markers must exist');
    return source.slice(start, end);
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
  let failuresLeft = 0;
  let calls = 0;
  const context = vm.createContext({
    Buffer, Date, Math, Map, Set, Object, String, Number, Array, JSON, Promise, Error, RegExp,
    crypto, pool: database, publicFeedEligibility, generateProblems, mapWithConcurrency,
    runsInFlight: new Set(), notMeReasons: [],
    dayMs: 86400000, maxRunInputChars: 30000, topicSeeds: ['one', 'two', 'three'],
    configReady: () => true, hasNoProfileText: () => true,
    geographies: () => ['Sample City', 'North', 'Fixtureland'].map((query) => ({ query, label: query })),
    searchArticles: async () => articles,
    chooseArticlePool: async () => ({ articles, coveredPlaces: ['city', 'region', 'country'], passed: true,
      source: 'google_news', braveRequests: 0, braveFailures: 0 }),
    searchErrorDropCounts: () => ({}), isTestRunExempt: async () => false,
    currentMonthStart: () => '2026-11-01', reserveMonthlyRun: async () => true,
    refundRunAllowance: async () => {}, writeRunDiagnostic: async () => true,
    addDays: (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10),
    normalizeForm: (value) => String(value || '').toLowerCase().trim(),
    factLabel: (index) => String.fromCharCode(65 + index),
    async callForUser(_user, _purpose, _system, _payload, _tokens, { runBudget }) {
      calls++;
      runBudget.callsUsed++;
      if (failuresLeft-- > 0) throw Object.assign(new Error('Provider failed'), { code: 'PROVIDER_HTTP_ERROR' });
      return { value: { problems: structuredClone(candidates) }, costUsd: 0.001 };
    },
    evaluateFollowups: async () => {}, optionCounts: async () => ({}), composeIntentLine: () => 'Fixture',
    console, setTimeout, process: { env: {} },
  });
  vm.runInContext(
    extract('async function runForUser(', '\nasync function runDueUsers(') +
    extract('function readPlaceLabel(', 'function factLabel(') +
    extract('async function readWeek(', 'async function optionCounts(') +
    '\nglobalThis.run = runForUserPipeline; globalThis.read = readWeek; globalThis.flag = readProviderRetryRecovered;',
    context,
  );
  for (const [proof, trigger, failures, expectedCalls, saved] of [
    ['P1', 'manual', 1, 2, true],
    ['P2', 'manual', 0, 1, true],
    ['P3', 'manual', 2, 2, false],
    ['scheduled', 'scheduled', 1, 1, false],
  ]) {
    await database.query('INSERT INTO profiles(user_id, profile_json) VALUES ($1,$2)', [proof, profile]);
    failuresLeft = failures;
    calls = 0;
    const result = await context.run(proof, trigger);
    assert.equal(calls, expectedCalls, proof);
    const weeks = await database.query('SELECT id, reason FROM weeks WHERE user_id=$1', [proof]);
    assert.equal(weeks.rowCount, saved ? 1 : 0, proof);
    if (saved) {
      assert.equal(result.status, 201, proof);
      const { id, reason } = weeks.rows[0];
      const diagnostics = JSON.parse(reason);
      assert.equal(diagnostics.providerRetryRecovered === true, proof === 'P1', proof);
      assert.equal(context.flag(reason), proof === 'P1', proof);
      const payload = await context.read(proof, id);
      assert.equal(payload.week.providerRetryRecovered, proof === 'P1', proof);
    } else {
      assert.notEqual(result.status, 201, proof);
    }
    console.log(`${proof} EXERCISED`);
  }
  assert.equal(context.flag('invalid JSON'), false);
  const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const report = app.slice(app.indexOf('function showReport('), app.indexOf('\nasync function onDraft('));
  assert.match(report, /const retryLine = \$\('#report-retry'\);/);
  assert.match(report, /retryLine\.textContent = 'Recovered after a provider failure\.';/);
  assert.match(report, /retryLine\.hidden = week\.providerRetryRecovered !== true;/);
  assert.match(html, /<p id="report-feed" hidden><\/p>\s*<p id="report-retry" hidden><\/p>\s*<p id="report-roles" hidden><\/p>/);
  console.log('P4 EXERCISED');
} finally {
  if (database) await database.end();
  await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
  await admin.end();
}
