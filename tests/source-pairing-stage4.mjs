import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { ensureSchema } from '../src/db-schema.js';
import { generateProblems, publicFeedEligibility } from '../src/run-pipeline.js';
import { buildArticlePool, chooseArticlePool } from '../src/article-pool.js';
import { mapWithConcurrency } from '../src/search-retry.js';

const geoForPool = [{ query: 'A', label: 'A' }, { query: 'B', label: 'B' }, { query: 'C', label: 'C' }];
const dated = (topic, index, day, geography = ['A', 'B', 'C'][index % 3]) => ({
  title: `${topic} article ${index}`, link: `https://pool.test/${topic}/${index}`, topic, geography,
  date: `2026-12-${String(day).padStart(2, '0')}`,
});
const thick = Array.from({ length: 30 }, (_, index) => dated('thick', index, 20 - index % 15));
const thin = Array.from({ length: 4 }, (_, index) => dated('thin', index, 4 - index));
const floorPool = buildArticlePool([thick, thin], geoForPool, 0).articles;
assert.ok(thin.every((article) => floorPool.some((item) => item.link === article.link)));
assert.ok(floorPool.length <= 80);
console.log('P1 PASS: all four thin-topic articles survive and the 80 article cap holds.');
const ordinary = Array.from({ length: 80 }, (_, index) => dated(`topic-${Math.floor(index / 5)}`, index, 20 - index % 19));
ordinary.push({ ...ordinary[10], title: 'duplicate link later' });
const oldBehavior = [...new Map(ordinary.map((item) => [item.link, item])).values()]
  .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 80);
assert.deepEqual(buildArticlePool([ordinary], geoForPool, 0).articles.map((item) => item.link), oldBehavior.map((item) => item.link));
console.log('P2 PASS: below-floor topic groups preserve dedupe, date order, and cap behavior.');
assert.ok(process.env.TEST_DATABASE_URL, 'Set TEST_DATABASE_URL to a PostgreSQL connection with CREATE DATABASE permission.');
const admin = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 2 });
const name = 'source_pairing_s4_' + crypto.randomUUID().replaceAll('-', '');
let database;
try {
  const absent = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
  assert.equal(absent.rowCount, 0, `Disposable database already exists: ${name}`);
  await admin.query(`CREATE DATABASE ${name}`);
  const url = new URL(process.env.TEST_DATABASE_URL);
  url.pathname = '/' + name;
  database = new pg.Pool({ connectionString: url.toString(), max: 2 });
  await ensureSchema(database);
  const profile = {
    summary: 'Fixture profile', skills: ['mapping'], workHistory: [], education: [], traits: ['curious'],
    interests: [], projects: [], limits: [], facts: ['Clinic work', 'Form mapping'],
    geography: { country: 'United States', region: 'Texas', city: 'Houston' },
  };
  const source = await readFile(new URL('../src/server.js', import.meta.url), 'utf8');
  const start = source.indexOf('async function runForUserPipeline(');
  const end = source.indexOf('\nasync function runDueUsers(', start);
  assert.ok(start >= 0 && end > start);
  const inserts = [];
  const pool = {
    query: (...args) => database.query(...args),
    async connect() {
      const client = await database.connect();
      return {
        query(sql, params) {
          if (sql.includes('INSERT INTO problem_sources')) inserts.push({ problem: params[2], title: params[3], lead: params[7] });
          return client.query(sql, params);
        },
        release() { client.release(); },
      };
    },
  };
  const titles = {
    'clinic/Houston': ['Clinic intake queues', 'Clinic forms changes', 'Forms review bulletin', 'Clinic intake update',
      'Clinic intake report', 'Clinic intake survey', 'Houston Texas United States harbor traffic', 'Satellite launch schedule', 'Ocean cargo schedule', 'Clinic intake update'],
    'transit/Houston': ['Clinic intake transport'],
    'library/Houston': ['Library opening hours'],
    'clinic/Texas': ['Clinic intake regional'],
    'transit/Nigeria': ['Transit station delays'],
  };
  function search(topic, geography) {
    return (titles[`${topic}/${geography}`] || []).map((title, index) => ({
      title, publisher: 'Fixture News', date: '2026-12-20', publishedAt: '2026-12-20T12:00:00.000Z',
      geography, query: `${topic} ${geography}`, link: `https://example.test/${topic}/${geography}/${index}`,
    }));
  }
  let selected, candidates;
  const context = vm.createContext({
    Buffer, Date, Math, Map, Set, Object, String, Number, Array, JSON, Promise, Error, RegExp,
    crypto, pool, publicFeedEligibility, mapWithConcurrency, runsInFlight: new Set(),
    dayMs: 86400000, maxRunInputChars: 30000, topicSeeds: ['clinic', 'transit', 'library'],
    configReady: () => true, hasNoProfileText: () => true,
    geographies: () => [
      { query: 'Houston', label: 'Houston' },
      { query: 'Texas', label: 'Texas', widened: true },
      { query: 'Nigeria', label: 'Nigeria', widened: true },
    ],
    async searchArticles(topic, geography) { return search(topic, geography); },
    async chooseArticlePool(options) {
      const choice = await chooseArticlePool(options);
      selected = choice.articles;
      return choice;
    },
    async generateProblems(options) { return generateProblems(options); },
    searchErrorDropCounts: () => ({}), isTestRunExempt: async () => false,
    currentMonthStart: () => '2026-12-01', reserveMonthlyRun: async () => true,
    writeRunDiagnostic: async () => true,
    addDays: (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10),
    normalizeForm: (value) => String(value || '').toLowerCase().trim(),
    factLabel: (index) => String.fromCharCode(65 + index),
    async callForUser(_user, _purpose, _system, payload, _tokens, { runBudget }) {
      runBudget.callsUsed++;
      const articles = JSON.parse(payload).articles;
      assert.ok(articles.every((article) => !('topic' in article)), 'Prompt must stay unchanged.');
      const index = (title) => {
        const found = articles.findIndex((article) => article.title === title);
        assert.ok(found >= 0, title);
        return found;
      };
      const cases = [
        ['Clinic intake first duplicate check', 'Clinic intake queues', []],
        ['Clinic intake second duplicate check', 'Clinic intake queues', ['Clinic intake update']],
        ['Clinic intake third duplicate check', 'Clinic intake queues', []],
        ['Clinic forms independent control', 'Clinic forms changes', []],
      ];
      candidates = cases.map(([title, lead, extras, tags = []]) => ({
        title, tags, whoHasIt: 'Reception teams', statement: 'Harbor traffic needs review.',
        direction: 'Map repeated fields.', deliverable: 'A tested map',
        firstMove: { action: 'Ask', target: 'three staff', minutes: 30 },
        geography: 'Houston', pairing: { lead: index(lead), sources: [index(lead), ...extras.map(index)] },
        factRefs: ['A'], type: 'Digital', scale: 'work', durability: 3,
        options: ['strong', 'unusual', 'wild'].map((role) => ({ role, text: `${role} form test` })),
      }));
      return { value: { problems: structuredClone(candidates) }, costUsd: 0.001 };
    },
    evaluateFollowups: async () => {}, optionCounts: async () => ({}), composeIntentLine: () => 'Fixture',
    console, setTimeout, process: { env: {} },
  });
  vm.runInContext(source.slice(start, end) + '\nglobalThis.run = runForUserPipeline;', context);
  await database.query('INSERT INTO profiles(user_id, profile_json) VALUES ($1,$2)', ['fixture', profile]);
  const result = await context.run('fixture', 'manual');
  assert.equal(result.body.outcome, 'set_saved', JSON.stringify(result.body));
  const expected = [
    ['Clinic intake queues'],
    ['Clinic intake update'],
    ['Clinic intake queues'],
    ['Clinic forms changes'],
  ];
  const rows = (await database.query('SELECT id, title, lead_article FROM problems WHERE user_id=$1', ['fixture'])).rows;
  assert.equal(rows.length, expected.length);
  for (const [i, candidate] of candidates.entries()) {
    const row = rows.find((item) => item.title === candidate.title);
    assert.ok(row, candidate.title);
    const saved = (await database.query('SELECT title, is_lead FROM problem_sources WHERE problem_id=$1', [row.id])).rows;
    assert.deepEqual(saved.map((item) => item.title).sort(), [...expected[i]].sort(), candidate.title);
    assert.deepEqual(saved.filter((item) => item.is_lead).map((item) => item.title), [expected[i][0]], candidate.title);
    assert.equal(row.lead_article.title, expected[i][0], candidate.title);
    assert.deepEqual(inserts.filter((item) => item.problem === row.id).map(({ title, lead }) => ({ title, lead })),
      expected[i].map((title, index) => ({ title, lead: index === 0 })), candidate.title);
  }
  const week = (await database.query('SELECT reason FROM weeks WHERE id=$1', [result.body.report.weekId])).rows[0];
  const reason = typeof week.reason === 'string' ? JSON.parse(week.reason) : week.reason;
  assert.equal(reason.leadWordMisses, 0);
  assert.equal(reason.leadSwaps, 1);
  assert.equal(reason.leadUnmatched, 1);
  assert.equal(reason.pairingLine, 'Pairing: lead swaps 1, unmatched leads 1.');
  assert.equal(result.body.report.pairingLine, reason.pairingLine);
  assert.equal(reason.leadWordMisses, 0, 'duplicate word-valid leads do not count as word misses');
  assert.equal(rows.find((item) => item.title === 'Clinic intake first duplicate check').lead_article.title, 'Clinic intake queues');
  assert.equal(rows.find((item) => item.title === 'Clinic intake second duplicate check').lead_article.title, 'Clinic intake update');
  assert.equal(rows.find((item) => item.title === 'Clinic intake third duplicate check').lead_article.title, 'Clinic intake queues');
  console.log('P3 PASS: first duplicate lead stays; second swaps to its passing unused extra.');
  console.log('P4 PASS: duplicate lead stays when no passing unused extra exists; unmatched counted.');
  console.log(`Database retained: ${name}`);
} finally {
  if (database) await database.end();
  await admin.end();
}
