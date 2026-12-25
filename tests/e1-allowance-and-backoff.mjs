import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { ensureSchema } from '../src/db-schema.js';
import { generateProblems, publicFeedEligibility } from '../src/run-pipeline.js';
import { chooseArticlePool, parseBraveNewsResults } from '../src/article-pool.js';
import { fetchWith429Retry, mapWithConcurrency } from '../src/search-retry.js';

assert.ok(process.env.TEST_DATABASE_URL, 'Set TEST_DATABASE_URL to a fresh disposable local database.');
const database = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 4 });
const source = await readFile(new URL('../src/server.js', import.meta.url), 'utf8');
const extract = (start, end) => {
  const a = source.indexOf(start);
  const b = source.indexOf(end, a);
  assert.ok(a >= 0 && b > a, 'Expected server markers');
  return source.slice(a, b);
};
const profile = {
  summary: 'Fixture profile', skills: ['mapping'], workHistory: [], education: [], traits: ['curious'],
  interests: [], projects: [], limits: [], facts: ['Clinic work', 'Form mapping'],
  geography: { country: 'Fixtureland', region: 'North', city: 'Sample City' },
};
const places = ['Sample City', 'North', 'Fixtureland'];
const articles = Array.from({ length: 60 }, (_, i) => ({
  title: `Clinic article ${i}`, publisher: 'Fixture News', date: '2026-11-22',
  publishedAt: '2026-11-22T12:00:00.000Z', geography: places[i % 3],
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
let googleCalls = 0;
let braveCalls = 0;
let googleWorks = false;
const context = vm.createContext({
  Buffer, Date, Math, Map, Set, Object, String, Number, Array, JSON, Promise, Error, RegExp,
  crypto, pool: database, dbReady: true, recoverStaleRuns: async () => new Set(), generateProblems, publicFeedEligibility, chooseArticlePool, parseBraveNewsResults,
  fetchWith429Retry, mapWithConcurrency, AbortSignal, URL,
  dayMs: 86400000, maxRunInputChars: 30000, monthlyRunAllowance: 30, braveMonthlyCap: 1000,
  braveUsageId: ':app:brave', topicSeeds: ['one', 'two', 'three'],
  configReady: () => true, hasNoProfileText: () => true,
  geographies: () => places.map((query) => ({ query, label: query })),
  searchArticles: async () => { googleCalls++; return googleWorks ? articles : []; },
  searchErrorDropCounts: () => ({}), logSearchFailure: () => {}, searchErrorDetail: () => ({}),
  isTestRunExempt: async () => false,
  addDays: (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10),
  normalizeForm: (value) => String(value || '').toLowerCase().trim(),
  factLabel: (index) => String.fromCharCode(65 + index),
  async callForUser(_user, _purpose, _system, _payload, _tokens, { runBudget }) {
    runBudget.callsUsed++;
    return { value: { problems: structuredClone(candidates) }, costUsd: 0.001 };
  },
  evaluateFollowups: async () => {}, optionCounts: async () => ({}), composeIntentLine: () => 'Fixture',
  fetch: async () => { braveCalls++; return new Response(JSON.stringify({ results: [] }), { status: 200 }); },
  console, setTimeout, process: { env: { BRAVE_SEARCH_API_KEY: 'fixture' } },
});
try {
  await ensureSchema(database);
  vm.runInContext(
    extract('async function searchBraveArticles(', '\nfunction xmlText(')
    + extract('function currentMonthStart(', '\nasync function isTestRunExempt(')
    + extract('async function reserveMonthlyRun(', '\nasync function callForUser(')
    + extract('async function writeRunDiagnostic(', 'async function recoverStaleRuns(')
    + extract('async function runDueUsers(', '\nregisterManualRunRoutes(')
    + '\nglobalThis.run = runForUser; globalThis.due = runDueUsers;', context,
  );
  for (const user of ['limited', 'waiting', 'manual', 'normal', 'brave']) {
    await database.query('INSERT INTO profiles(user_id,profile_json) VALUES($1,$2)', [user, profile]);
    await database.query('INSERT INTO run_settings(user_id,next_run_at) VALUES($1,$2)', [user, user === 'limited' ? new Date() : null]);
  }
  const month = new Date().toISOString().slice(0, 7) + '-01';
  const count = async (user) => Number((await database.query(
    'SELECT run_count FROM monthly_usage WHERE user_id=$1 AND month_start=$2', [user, month],
  )).rows[0]?.run_count || 0);
  await database.query('INSERT INTO monthly_usage(user_id,month_start,run_count) VALUES($1,$3,30),($2,$3,30)', ['limited', 'manual', month]);
  await context.due();
  assert.equal(googleCalls, 0, 'P1 limited user must not search Google');
  assert.equal(braveCalls, 0, 'P1 limited user must not search Brave');
  const limited = await database.query("SELECT searches_attempted FROM run_diagnostics WHERE user_id='limited' ORDER BY created_at DESC LIMIT 1");
  assert.equal(limited.rows[0].searches_attempted, 0);
  console.log('P1 PASS: due limited user made zero Google or Brave searches.');
  await database.query("UPDATE run_settings SET next_run_at=now() - interval '1 minute' WHERE user_id='waiting'");
  await context.due();
  assert.equal(googleCalls, 3);
  assert.equal(braveCalls, 3);
  const next = (await database.query("SELECT next_run_at FROM run_settings WHERE user_id='waiting'")).rows[0].next_run_at;
  assert.ok(Math.abs(next.valueOf() - Date.now() - 86400000) < 60000);
  assert.equal(await count('waiting'), 0);
  await database.query("UPDATE run_settings SET next_run_at=NULL WHERE user_id='limited'");
  const before = googleCalls + braveCalls;
  await context.due();
  assert.equal(googleCalls + braveCalls, before);
  console.log('P2 PASS: pool failure refunded; next try is 24 hours later; second pass made zero searches.');
  const manual = await context.run('manual', 'manual');
  assert.equal(manual.body.error, 'You have used all 30 runs this month. They start again on the first of next month.');
  assert.equal(googleCalls + braveCalls, before);
  console.log('P3 PASS: manual allowance line returned with zero searches.');
  await database.query('UPDATE monthly_usage SET brave_requests=1000 WHERE user_id=$1 AND month_start=$2', [':app:brave', month]);
  const capped = await context.run('brave', 'manual');
  assert.equal(capped.body.outcome, 'pool_failure');
  assert.equal(braveCalls, 3);
  assert.equal(await count('brave'), 0);
  await database.query('UPDATE monthly_usage SET brave_requests=997 WHERE user_id=$1 AND month_start=$2', [':app:brave', month]);
  await context.run('brave', 'manual');
  assert.equal(braveCalls, 6);
  const used = (await database.query('SELECT brave_requests FROM monthly_usage WHERE user_id=$1 AND month_start=$2', [':app:brave', month])).rows[0].brave_requests;
  assert.equal(used, 1000);
  console.log('P4 PASS: cap blocked Brave and used the pool-failure path; three requests raised the counter from 997 to 1000.');
  googleWorks = true;
  const normal = await context.run('normal', 'manual');
  assert.equal(normal.body.outcome, 'set_saved');
  const saved = await database.query("SELECT count(p.id)::int AS n FROM weeks w JOIN problems p ON p.week_id=w.id WHERE w.user_id='normal'");
  assert.ok(saved.rows[0].n >= 4);
  assert.equal(await count('normal'), 1);
  console.log('P5 PASS: normal fixture saved a set with at least four problems and used one run.');
} finally {
  await database.end();
}
