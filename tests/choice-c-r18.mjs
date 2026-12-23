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
const schema = 'choice_c_r18_' + crypto.randomUUID().replaceAll('-', '');
let database;
try {
  await admin.query(`CREATE SCHEMA ${schema}`);
  database = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 2, options: `-c search_path=${schema}` });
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
  let articles, candidates;
  const inserts = [];
  const pool = {
    query: (...args) => database.query(...args),
    async connect() {
      const client = await database.connect();
      return {
        query(sql, params) {
          if (sql.includes('INSERT INTO problem_sources')) inserts.push({ problem: params[2], title: params[3] });
          return client.query(sql, params);
        },
        release() { client.release(); },
      };
    },
  };
  const context = vm.createContext({
    Buffer, Date, Math, Map, Set, Object, String, Number, Array, JSON, Promise, Error, RegExp,
    crypto, pool, publicFeedEligibility, generateProblems, mapWithConcurrency, runsInFlight: new Set(),
    dayMs: 86400000, maxRunInputChars: 30000, topicSeeds: ['one', 'two', 'three'],
    configReady: () => true, hasNoProfileText: () => true,
    geographies: () => ['Houston', 'Texas', 'United States'].map((query) => ({ query, label: query })),
    searchArticles: async () => articles,
    chooseArticlePool: async () => ({ articles, coveredPlaces: ['city', 'region', 'country'],
      passed: true, source: 'google_news', braveRequests: 0, braveFailures: 0 }),
    searchErrorDropCounts: () => ({}), isTestRunExempt: async () => false,
    currentMonthStart: () => '2026-12-01', reserveMonthlyRun: async () => true,
    writeRunDiagnostic: async () => true,
    addDays: (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10),
    normalizeForm: (value) => String(value || '').toLowerCase().trim(),
    factLabel: (index) => String.fromCharCode(65 + index),
    async callForUser(_user, _purpose, _system, _payload, _tokens, { runBudget }) {
      runBudget.callsUsed++;
      return { value: { problems: structuredClone(candidates) }, costUsd: 0.001 };
    },
    evaluateFollowups: async () => {}, optionCounts: async () => ({}), composeIntentLine: () => 'Fixture',
    console, setTimeout, process: { env: {} },
  });
  vm.runInContext(source.slice(start, end) + '\nglobalThis.run = runForUserPipeline;', context);

  const cases = [
    { proof: 'P1', geographies: ['Houston, Texas, United States', 'Nigeria', 'United Kingdom'],
      card: 'Houston, Texas, United States', pairing: [0, 1, 2], expected: [0] },
    { proof: 'P2', geographies: ['Nigeria', '  TEXAS, global ', 'United Kingdom'],
      card: 'Houston, Texas, United States', pairing: [2, 0, 1], expected: [0, 1] },
    { proof: 'P3 global', geographies: ['global', 'Houston', 'Texas'],
      card: 'global', pairing: [0, 1, 2], expected: [0] },
    { proof: 'P3 empty', geographies: ['', 'Houston', 'Texas'],
      card: '', pairing: [0, 1, 2], expected: [0] },
    { proof: 'P4', geographies: ['Houston', 'Texas', 'United States'],
      card: 'Houston, Texas, United States', pairing: [2, 0, 1], expected: [0, 2, 1] },
  ];
  for (const { proof, geographies, card, pairing, expected } of cases) {
    await database.query('INSERT INTO profiles(user_id, profile_json) VALUES ($1,$2)', [proof, profile]);
    articles = geographies.map((geography, i) => ({
      title: `Article ${i}`, publisher: 'Fixture News', date: '2026-12-20',
      publishedAt: '2026-12-20T12:00:00.000Z', geography, link: `https://example.test/article-${i}`,
    }));
    candidates = Array.from({ length: 4 }, (_, i) => ({
      title: `Clinic forms ${i}`, whoHasIt: `Clinic staff ${i}`, statement: 'Staff repeat forms.',
      direction: 'Map repeated fields.', deliverable: 'A tested form map',
      firstMove: { action: 'Ask', target: 'three staff', minutes: 30 },
      geography: card, pairing: { lead: 0, sources: pairing }, factRefs: ['A'],
      type: 'Digital', scale: 'work', durability: 3,
      options: ['strong', 'unusual', 'wild'].map((role) => ({ role, text: `${role} form test` })),
    }));
    inserts.length = 0;
    const result = await context.run(proof, 'manual');
    assert.equal(result.body.outcome, 'set_saved', proof);
    const rows = (await database.query(`SELECT p.id FROM problems p WHERE p.user_id=$1`, [proof])).rows;
    assert.equal(rows.length, 4, proof);
    for (const { id } of rows) {
      const saved = (await database.query('SELECT title, is_lead FROM problem_sources WHERE problem_id=$1', [id])).rows;
      assert.deepEqual(saved.map((row) => row.title).sort(), expected.map((i) => `Article ${i}`).sort(), proof);
      assert.deepEqual(saved.filter((row) => row.is_lead).map((row) => row.title), ['Article 0'], proof);
      assert.deepEqual(inserts.filter((row) => row.problem === id).map((row) => row.title),
        expected.map((i) => `Article ${i}`), proof);
    }
    console.log(`${proof} EXERCISED: saved source membership, lead, and insertion order match.`);
  }
} finally {
  if (database) await database.end();
  await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
  await admin.end();
}
