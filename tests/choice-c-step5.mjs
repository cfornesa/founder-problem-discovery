import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { ensureSchema } from '../src/db-schema.js';
import { generateProblems, parseGenerationReply, publicFeedEligibility } from '../src/run-pipeline.js';
import { mapWithConcurrency } from '../src/search-retry.js';
import { registerManualRunRoutes } from '../src/manual-runs.js';

const articles = Array.from({ length: 60 }, (_, i) => ({
  title: `Clinic article ${i}`, publisher: 'Fixture News', date: '2026-11-22',
  publishedAt: '2026-11-22T12:00:00.000Z', geography: ['Sample City', 'North', 'Fixtureland'][i % 3],
  link: `https://example.test/article-${i}`,
}));
const cards = Array.from({ length: 14 }, (_, i) => ({
  title: `Clinic forms ${i}`, whoHasIt: `Clinic staff ${i}`, statement: 'Staff repeat forms.',
  direction: 'Map repeated fields.', deliverable: 'A tested form map',
  firstMove: { action: 'Ask', target: 'three staff', minutes: 30 },
  geography: 'Sample City', pairing: { lead: i, sources: [i] }, factRefs: ['A'],
  type: 'Digital', scale: 'work', durability: 3,
  options: ['strong', 'unusual', 'wild'].map((role) => ({ role, text: `${role} form test` })),
}));
let calls = 0;
await assert.rejects(generateProblems({
  payload: {}, articles,
  async callModel() {
    calls++;
    return { value: { problems: cards.slice(0, 3) }, finishReason: 'stop', usage: { prompt_tokens: 101, completion_tokens: 202 } };
  },
}), (error) => {
  assert.equal(error.code, 'GENERATION_FAILED');
  assert.equal(error.valid, 3);
  assert.equal(error.candidates, 3);
  assert.deepEqual([error.finishReason, error.promptTokens, error.completionTokens], ['stop', 101, 202]);
  return true;
});
assert.equal(calls, 2);
let parseCalls = 0;
await assert.rejects(generateProblems({
  payload: {}, articles,
  async callModel() {
    if (++parseCalls === 1) return { value: { problems: cards.slice(0, 3) }, finishReason: 'stop' };
    throw Object.assign(new Error('Invalid JSON'), {
      code: 'MODEL_CONTENT_JSON_PARSE', finishReason: 'length', promptTokens: 11, completionTokens: 22,
    });
  },
}), (error) => {
  assert.equal(error.code, 'GENERATION_FAILED');
  assert.equal(error.valid, 0);
  assert.deepEqual([error.finishReason, error.promptTokens, error.completionTokens], ['length', 11, 22]);
  return true;
});
console.log('P1 EXERCISED');
const bad = { ...cards[0], title: '', direction: '' };
const parsedBad = parseGenerationReply({ problems: [bad, cards[0], cards[0]] }, articles);
assert.deepEqual(parsedBad.dropCounts, { problem: 1, exact_duplicate: 1 });
assert.deepEqual(parsedBad.failedClasses, ['problem', 'direction']);
assert.equal(parsedBad.candidateCount, 3);
console.log('P3 EXERCISED');
const parsed = parseGenerationReply({ problems: cards }, articles);
assert.deepEqual([parsed.problems.length, parsed.candidateCount, parsed.unreadCount, parsed.candidateCount - parsed.problems.length], [12, 12, 2, 0]);
console.log('P4 EXERCISED');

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
  for (const user of ['saved', 'floor', 'http']) {
    await database.query('INSERT INTO profiles(user_id, profile_json) VALUES ($1,$2)', [user, profile]);
  }
  const source = await readFile(new URL('../src/server.js', import.meta.url), 'utf8');
  function section(start, end) {
    const a = source.indexOf(start), b = source.indexOf(end, a);
    assert.ok(a >= 0 && b > a, start);
    return source.slice(a, b);
  }
  let mode;
  const pool = { query: (...args) => database.query(...args), connect: () => database.connect() };
  const context = vm.createContext({
    Buffer, Date, Math, Map, Set, Object, String, Number, Array, JSON, Promise, Error, RegExp,
    crypto, pool, publicFeedEligibility, generateProblems, mapWithConcurrency, dayMs: 86400000, monthlyRunAllowance: 30,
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
      if (mode === 'http') return context.askModel('', '', { maxTokens: 100 });
      return { value: { problems: structuredClone(mode === 'floor' ? cards.slice(0, 3) : cards) },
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
  const results = {};
  for (mode of ['saved', 'floor', 'http']) results[mode] = await context.run(mode, 'manual');
  async function rows(user) {
    return (await database.query(`SELECT outcome, attempt, candidates, valid, finish_reason, prompt_tokens, completion_tokens
      FROM run_diagnostics WHERE user_id=$1 ORDER BY created_at, id`, [user])).rows;
  }
  assert.equal(results.saved.body.outcome, 'set_saved');
  const saved = (await rows('saved')).find((row) => row.outcome === 'set_saved');
  assert.deepEqual([saved.finish_reason, saved.prompt_tokens, saved.completion_tokens], ['stop', 101, 202]);
  assert.deepEqual([results.saved.body.report.attempts[0].dropped, results.saved.body.report.attempts[0].unread], [0, 2]);
  assert.equal(results.floor.body.outcome, 'floor_failure');
  const floor = (await rows('floor')).find((row) => row.outcome === 'floor_failure');
  assert.deepEqual([floor.valid, floor.finish_reason, floor.prompt_tokens, floor.completion_tokens], [3, 'stop', 101, 202]);
  const http = (await rows('http')).find((row) => row.outcome === 'provider_error');
  assert.deepEqual([http.prompt_tokens, http.completion_tokens], [303, 404]);
  console.log('P5 EXERCISED');
  let poll;
  registerManualRunRoutes({ post() {}, get(_path, ...handlers) { poll = handlers.at(-1); } }, {
    pool, requireDb() {}, requireUser() {}, sameOrigin() {}, writeRunDiagnostic: context.write,
  });
  let message;
  await poll({ userId: 'floor', params: { executionId: results.floor.body.executionId } },
    { json(value) { message = value; } }, (error) => { throw error; });
  assert.equal(message.counts.places, 2);
  assert.equal(message.error, 'The run found 3 valid problems. A set needs 4. Try again later.');
  console.log('P2 EXERCISED');
} finally {
  if (database) await database.end();
  await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
  await admin.end();
}
