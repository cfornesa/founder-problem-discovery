import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { ensureSchema } from '../src/db-schema.js';
import { generateProblems, publicFeedEligibility } from '../src/run-pipeline.js';
import { mapWithConcurrency } from '../src/search-retry.js';
import { captureRating, captureNotMe } from '../src/profile-loop.js';
import { computeGauge } from '../src/learning.js';

assert.ok(process.env.TEST_DATABASE_URL, 'Set a fresh disposable local database URL.');
const url = new URL(process.env.TEST_DATABASE_URL);
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname));
assert.equal(url.pathname, '/m1_disposable');
const db = new pg.Pool({ connectionString: url.href });
const source = await readFile(new URL('../src/server.js', import.meta.url), 'utf8');
function section(start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a);
  assert.ok(a >= 0 && b > a, start);
  return source.slice(a, b);
}
const articles = Array.from({ length: 60 }, (_, i) => ({
  title: `Clinic article ${i}`, publisher: 'Fixture News', date: '2026-11-22',
  publishedAt: '2026-11-22T12:00:00.000Z', geography: 'Sample City',
  link: `https://example.test/article-${i}`,
}));
const cards = Array.from({ length: 4 }, (_, i) => ({
  title: `Clinic forms ${i}`, whoHasIt: 'Clinic staff', statement: 'Staff repeat forms.',
  direction: 'Map fields.', deliverable: 'A form map',
  firstMove: { action: 'Ask', target: 'three staff', minutes: 30 },
  geography: 'Sample City', pairing: { lead: i, sources: [i] }, factRefs: ['A'],
  ...(i === 3 ? {} : { tags: [' clinic ', 'clinic', 'Clinic', '', 'Forms', 42] }),
  type: 'Digital', scale: 'work', durability: 3,
  options: ['strong', 'unusual', 'wild'].map(role => ({ role, text: `${role} form test` })),
}));
const context = vm.createContext({
  Buffer, Date, Math, Map, Set, Object, String, Number, Array, JSON, Promise, Error, RegExp,
  crypto, pool: db, publicFeedEligibility, generateProblems, mapWithConcurrency, dayMs: 86400000,
  monthlyRunAllowance: 30, maxRunInputChars: 30000, topicSeeds: ['one', 'two', 'three'],
  configReady: () => true, hasNoProfileText: () => true,
  geographies: () => ['Sample City', 'North', 'Fixtureland'].map(query => ({ query, label: query })),
  searchArticles: async () => articles,
  chooseArticlePool: async () => ({ articles, coveredPlaces: ['city', 'region'], passed: true,
    source: 'google_news', braveRequests: 0, braveFailures: 0 }),
  searchErrorDropCounts: () => ({}), isTestRunExempt: async () => false,
  currentMonthStart: () => '2026-11-01',
  addDays: (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10),
  normalizeForm: value => String(value || '').toLowerCase().trim(),
  factLabel: index => String.fromCharCode(65 + index),
  async callForUser(_user, _purpose, system, _payload, _tokens, { runBudget }) {
    runBudget.callsUsed++;
    assert.match(system, /tags is an array/);
    return { value: { problems: structuredClone(cards) }, costUsd: 0.001 };
  },
  evaluateFollowups: async () => {}, optionCounts: async () => ({}), composeIntentLine: () => 'Fixture',
  console, setTimeout, process: { env: {} },
});
vm.runInContext(
  section('async function reserveMonthlyRun(', 'async function callForUser(')
  + section('async function writeRunDiagnostic(', 'async function refundRunAllowance(')
  + section('async function refundRunAllowance(', 'async function runForUser(')
  + section('async function runForUser(', 'async function runDueUsers(')
  + '\nglobalThis.run = runForUser;', context);
try {
  assert.equal((await db.query("SELECT count(*)::int n FROM information_schema.tables WHERE table_schema='public'")).rows[0].n, 0);
  await ensureSchema(db);
  await db.query('INSERT INTO profiles(user_id,profile_json) VALUES($1,$2)', ['m1', {
    summary: 'Fixture', skills: ['mapping'], workHistory: [], education: [], traits: ['curious'],
    interests: [], projects: [], limits: [], facts: ['Clinic work', 'Form mapping'],
    geography: { country: 'Fixtureland', region: 'North', city: 'Sample City' },
  }]);
  const result = await context.run('m1', 'manual');
  assert.equal(result.body.outcome, 'set_saved');
  const rows = (await db.query('SELECT id,title,tags FROM problems WHERE user_id=$1 ORDER BY title', ['m1'])).rows;
  assert.equal(rows.length, 4);
  for (const row of rows.slice(0, 3)) assert.deepEqual([...row.tags].sort(), ['clinic', 'forms']);
  console.log('P1 PASS: stored tags are trimmed and deduplicated.');
  await db.query('INSERT INTO ratings(user_id,problem_id,interest) VALUES($1,$2,5)', ['m1', rows[0].id]);
  await captureRating(db, 'm1', rows[0], 5);
  const signals = async kind => (await db.query('SELECT signal_key FROM signal_ledger WHERE user_id=$1 AND source_kind=$2 ORDER BY signal_key', ['m1', kind])).rows.map(r => r.signal_key);
  assert.deepEqual((await signals('rating')).sort(), ['rating:high:clinic', 'rating:high:forms']);
  console.log('P2 PASS: rating writes tag signals.');
  await db.query('INSERT INTO ratings(user_id,problem_id,not_me) VALUES($1,$2,true)', ['m1', rows[1].id]);
  await captureNotMe(db, 'm1', rows[1]);
  assert.deepEqual((await signals('not_me')).sort(), ['notme:clinic', 'notme:forms']);
  console.log('P3 PASS: Not me writes tag signals.');
  const gauge = await computeGauge(db, 'm1');
  assert.ok(gauge.tags.some(row => row.tag === 'clinic'));
  assert.ok(gauge.tags.some(row => row.tag === 'forms'));
  console.log('P4 PASS: Gauge includes new tags.');
  assert.deepEqual(rows[3].tags, []);
  console.log('P5 PASS: all four saved, including the untagged problem.');
  await db.query("UPDATE problems SET tags='[]'::jsonb WHERE user_id=$1", ['m1']);
  const legacy = (await db.query('SELECT id,title,tags FROM problems WHERE id=$1', [rows[2].id])).rows[0];
  await computeGauge(db, 'm1');
  const before = await signals('rating');
  await db.query('INSERT INTO ratings(user_id,problem_id,interest) VALUES($1,$2,5)', ['m1', legacy.id]);
  await captureRating(db, 'm1', legacy, 5);
  assert.deepEqual((await signals('rating')).sort(), before.sort());
  console.log('P6 PASS: legacy empty tags load and rating writes no signal.');
} finally {
  await db.end();
}
