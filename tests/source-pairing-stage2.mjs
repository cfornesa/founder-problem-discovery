import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { ensureSchema } from '../src/db-schema.js';
import { generateProblems, publicFeedEligibility } from '../src/run-pipeline.js';
import { chooseArticlePool } from '../src/article-pool.js';
import { mapWithConcurrency } from '../src/search-retry.js';

assert.ok(process.env.TEST_DATABASE_URL, 'Set TEST_DATABASE_URL to a new disposable database.');
const database = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 2 });
try {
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
  let provider, selected, candidates, modelCalls, googleCalls, braveCalls;
  const inserts = [];
  const pool = {
    query: (...args) => database.query(...args),
    async connect() {
      const client = await database.connect();
      return {
        query(sql, params) {
          if (sql.includes('INSERT INTO problem_sources')) inserts.push({ problem: params[2], link: params[6], lead: params[7] });
          return client.query(sql, params);
        },
        release() { client.release(); },
      };
    },
  };
  const titles = {
    'clinic/Houston': ['Clinic intake queues', 'Clinic forms review', 'Clinic forms changes', 'Satellite launch schedule', 'Ocean cargo schedule'],
    'transit/Houston': ['Clinic intake transport'],
    'library/Houston': ['Library opening hours'],
    'clinic/Texas': ['Clinic intake regional'],
    'transit/Nigeria': ['Transit station delays'],
  };
  function search(topic, geography, path) {
    return (titles[`${topic}/${geography}`] || []).map((title, index) => ({
      title, publisher: 'Fixture News', date: '2026-12-20', publishedAt: '2026-12-20T12:00:00.000Z',
      geography, query: `${topic} ${geography}`, link: `https://example.test/${path}/${topic}/${geography}/${index}`,
    }));
  }
  const context = vm.createContext({
    Buffer, Date, Math, Map, Set, Object, String, Number, Array, JSON, Promise, Error, RegExp,
    crypto, pool, publicFeedEligibility, generateProblems, mapWithConcurrency, runsInFlight: new Set(),
    dayMs: 86400000, maxRunInputChars: 30000, topicSeeds: ['clinic', 'transit', 'library'],
    configReady: () => true, hasNoProfileText: () => true,
    geographies: () => [
      { query: 'Houston', label: 'Houston' },
      { query: 'Texas', label: 'Texas', widened: true },
      { query: 'Nigeria', label: 'Nigeria', widened: true },
    ],
    async searchArticles(topic, geography) {
      googleCalls++;
      return provider === 'google' ? search(topic, geography, 'google') : [];
    },
    async searchBraveArticles(topic, geography, _now, _deadline, _execution, onRequest) {
      braveCalls++;
      onRequest();
      return search(topic, geography, 'brave');
    },
    async chooseArticlePool(options) {
      const choice = await chooseArticlePool(options);
      selected = choice.articles;
      return choice;
    },
    searchErrorDropCounts: () => ({}), isTestRunExempt: async () => false,
    currentMonthStart: () => '2026-12-01', reserveMonthlyRun: async () => true,
    writeRunDiagnostic: async () => true,
    addDays: (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10),
    normalizeForm: (value) => String(value || '').toLowerCase().trim(),
    factLabel: (index) => String.fromCharCode(65 + index),
    async callForUser(_user, _purpose, _system, payload, _tokens, { runBudget }) {
      modelCalls++;
      runBudget.callsUsed++;
      const articles = JSON.parse(payload).articles;
      assert.ok(articles.every((article) => !('topic' in article)), 'Prompt must stay unchanged.');
      const index = (title) => {
        const found = articles.findIndex((article) => article.title === title);
        assert.ok(found >= 0, title);
        return found;
      };
      const cases = [
        ['Clinic intake forms alpha', 'Clinic intake queues', ['Clinic forms changes', 'Clinic forms review']],
        ['Clinic intake forms beta', 'Clinic intake queues', ['Clinic intake transport']],
        ['Clinic intake forms gamma', 'Clinic intake queues', ['Clinic intake regional']],
        ['Clinic intake forms delta', 'Satellite launch schedule', []],
        ['Clinic intake forms epsilon', 'Ocean cargo schedule', []],
        ['Clinic intake forms zeta', 'Clinic intake queues', []],
      ];
      candidates = cases.map(([title, lead, extras]) => ({
        title, whoHasIt: 'Reception teams', statement: 'Forms need review.',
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

  for (provider of ['google', 'brave']) {
    selected = null;
    modelCalls = googleCalls = braveCalls = 0;
    inserts.length = 0;
    context.process.env.BRAVE_SEARCH_API_KEY = provider === 'brave' ? 'fixture-only' : '';
    const user = `fixture-${provider}`;
    await database.query('INSERT INTO profiles(user_id, profile_json) VALUES ($1,$2)', [user, profile]);
    const result = await context.run(user, 'manual');
    assert.equal(result.body.outcome, 'set_saved', JSON.stringify(result.body));
    assert.equal(modelCalls, 1);
    assert.equal(googleCalls, 5);
    assert.equal(braveCalls, provider === 'brave' ? 5 : 0);
    assert.ok(result.body.report.costUsd <= 0.03);
    assert.ok(selected.length >= 8);
    for (const article of selected) {
      const topic = new URL(article.link).pathname.split('/')[2];
      assert.equal(article.topic, topic, `${provider}: ${article.title}`);
    }
    const rows = (await database.query('SELECT id, title FROM problems WHERE user_id=$1', [user])).rows;
    assert.equal(rows.length, 6);
    const expected = [
      ['Clinic intake queues', 'Clinic forms changes', 'Clinic forms review'],
      ['Clinic intake queues'], ['Clinic intake queues'], ['Satellite launch schedule'],
      ['Ocean cargo schedule'], ['Clinic intake queues'],
    ];
    for (const [i, candidate] of candidates.entries()) {
      const row = rows.find((item) => item.title === candidate.title);
      assert.ok(row, candidate.title);
      const saved = (await database.query('SELECT title, link, is_lead FROM problem_sources WHERE problem_id=$1', [row.id])).rows;
      assert.deepEqual(saved.map((item) => item.title).sort(), [...expected[i]].sort());
      assert.deepEqual(saved.filter((item) => item.is_lead).map((item) => item.title), [expected[i][0]]);
      assert.deepEqual(inserts.filter((item) => item.problem === row.id).map((item) => item.link),
        expected[i].map((title) => selected.find((article) => article.title === title).link));
    }
    const week = (await database.query('SELECT reason FROM weeks WHERE id=$1', [result.body.report.weekId])).rows[0];
    assert.equal(JSON.parse(week.reason).leadWordMisses, 2);
    console.log(`${provider}: 6 cards saved, 2 lead word misses, exact source rows and order verified.`);
  }
  console.log('P1 PASS: matching topic, place and words kept.\nP2 PASS: different topic dropped.\nP3 PASS: different place dropped.\nP4 PASS: two unrelated leads saved and counted.\nP5 PASS: both providers carry task topics and save the expected rows.');
} finally {
  await database.end();
}
