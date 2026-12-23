import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { ensureSchema } from '../src/db-schema.js';
import { generateProblems, parseGenerationReply, publicFeedEligibility } from '../src/run-pipeline.js';
import { mapWithConcurrency } from '../src/search-retry.js';

const articles = Array.from({ length: 60 }, (_, i) => ({
  title: `Clinic article ${i}`, publisher: 'Fixture News', date: '2026-11-22',
  publishedAt: '2026-11-22T12:00:00.000Z', geography: ['Sample City', 'North', 'Fixtureland'][i % 3],
  link: `https://example.test/article-${i}`,
}));
const cards = Array.from({ length: 4 }, (_, i) => ({
  title: `Clinic forms ${i}`, whoHasIt: `Clinic staff ${i}`, statement: 'Staff repeat forms.',
  direction: 'Map repeated fields.', deliverable: 'A tested form map',
  firstMove: { action: 'Ask', target: 'three staff', minutes: 30 },
  geography: 'Sample City', pairing: { lead: i, sources: [i] }, factRefs: ['A'],
  type: 'Digital', scale: 'work', durability: 3,
  options: ['strong', 'unusual', 'wild'].map((role) => ({ role, text: `${role} form test` })),
}));
const refs = {
  prefix: ['Fact A'], bare: ['A'], mixed: ['A', 'Fact A', 'Fact B:'],
  unknown: ['Fact Z', 'hello'], variants: ['  fAcT A:  ', 'A:', 'Fact a', 'Fact  B', ' B '],
};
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
  for (const user of ['prefix', 'bare', 'mixed', 'unknown', 'variants']) {
    await database.query('INSERT INTO profiles(user_id, profile_json) VALUES ($1,$2)', [user, profile]);
  }
  const source = await readFile(new URL('../src/server.js', import.meta.url), 'utf8');
  function section(start, end) {
    const a = source.indexOf(start), b = source.indexOf(end, a);
    assert.ok(a >= 0 && b > a, start);
    return source.slice(a, b);
  }
  let mode;
  let feedResult;
  const pool = { query: (...args) => database.query(...args), connect: () => database.connect() };
  const context = vm.createContext({
    Buffer, Date, Math, Map, Set, Object, String, Number, Array, JSON, Promise, Error, RegExp,
    crypto, pool, publicFeedEligibility: (...args) => (feedResult = publicFeedEligibility(...args)), generateProblems, mapWithConcurrency, dayMs: 86400000, monthlyRunAllowance: 30,
    maxRunInputChars: 30000, topicSeeds: ['one', 'two', 'three'],
    configReady: () => true, hasNoProfileText: () => true,
    geographies: () => ['Sample City', 'North', 'Fixtureland'].map((query) => ({ query, label: query })),
    searchArticles: async () => articles,
    chooseArticlePool: async () => ({ articles, coveredPlaces: ['city', 'region'], passed: true,
      source: 'google_news', braveRequests: 0, braveFailures: 0 }),
    searchErrorDropCounts: () => ({}), isTestRunExempt: async () => false,
    currentMonthStart: () => '2026-11-01',
    addDays: (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10),
    normalizeForm: (value) => String(value || '').toLowerCase().trim(),
    factLabel: (index) => String.fromCharCode(65 + index),
    process: { env: { AI_BASE_URL: 'https://example.test', MISTRAL_API_KEY: 'fixture', AI_MODEL: 'fixture' } },
    AbortSignal,
    fetch: async () => ({ ok: false, status: 503, json: async () => ({ usage: { prompt_tokens: 303, completion_tokens: 404 } }) }),
    async callForUser(_user, _purpose, _system, _payload, _tokens, { runBudget }) {
      runBudget.callsUsed++;
      return { value: { problems: structuredClone(cards.map((card) => ({ ...card, factRefs: refs[mode] }))) },
        finishReason: 'stop', usage: { prompt_tokens: 101, completion_tokens: 202 }, costUsd: 0.001 };
    },
    evaluateFollowups: async () => {}, optionCounts: async () => ({}), composeIntentLine: () => 'Fixture',
    console, setTimeout,
  });
  vm.runInContext(
    section('async function askModel(', 'function estimateUsd(') +
    section('async function reserveMonthlyRun(', 'async function callForUser(') +
    section('async function writeRunDiagnostic(', 'async function refundRunAllowance(') +
    section('async function refundRunAllowance(', 'async function runForUser(') +
    section('async function runForUser(', 'async function runDueUsers(') +
    '\nglobalThis.run = runForUser; globalThis.write = writeRunDiagnostic; globalThis.askModel = askModel;', context);
  const expected = {
    prefix: ['Clinic work'], bare: ['Clinic work'], mixed: ['Clinic work', 'Form mapping'],
    unknown: [], variants: ['Clinic work', 'Form mapping'],
  };
  for (mode of Object.keys(refs)) {
    const result = await context.run(mode, 'manual');
    assert.equal(result.body.outcome, 'set_saved', mode);
    const rows = (await database.query('SELECT gate_facts FROM problems WHERE user_id=$1', [mode])).rows;
    assert.equal(rows.length, 4, mode);
    for (const row of rows) assert.deepEqual(row.gate_facts, expected[mode], mode);
    assert.equal(feedResult.publicFeedCardCount, expected[mode].length ? 4 : 0, mode);
    console.log(`${mode} EXERCISED`);
  }
} finally {
  if (database) await database.end();
  await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
  await admin.end();
}
