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
const schema = 'source_pairing_s1_' + crypto.randomUUID().replaceAll('-', '');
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
          if (sql.includes('INSERT INTO problem_sources')) inserts.push({ problem: params[2], title: params[3], lead: params[7] });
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

  const home = 'Houston, Texas, United States';
  const away = 'Nigeria';
  // Each row specifies the card title, who, statement, tags, two extra titles,
  // their places, and the expected source indexes in saved order.
  const cases = [
    ['Clinic intake queues', 'Reception teams', 'Forms need review.', ['triage'], 'CLINIC intake delays', 'Triage changes', home, 'Texas', [0, 2, 1]],
    ['School bus routes', 'Dispatch workers', 'Students arrive late.', ['transport'], 'Dispatch shortages', 'Satellite coverage', 'Texas', home, [0, 1]],
    ['Museum ticket sales', 'Gallery workers', 'Visitors need receipts.', ['admissions'], 'Admissions reform', 'Receipts format', home, home, [0, 2, 1]],
    ['Harbor cargo delays', 'Dock workers', 'Containers wait outside.', ['shipping'], 'Weather forecast', 'City news this week', home, home, [0]],
    ['Bakery oven repairs', 'Bakers', 'Heating takes hours.', ['equipment'], 'Election results', 'Sports fixtures', 'Texas', home, [0]],
    ['Library book returns', 'Librarians', 'Shelves fill quickly.', ['catalogue'], 'Book returns abroad', 'Concert tickets', away, home, [0]],
    ['Water meter readings', 'Utility staff', 'Meters record usage.', ['billing'], 'Meter replacement', 'Billing reforms', away, 'Texas', [0, 2]],
    ['Transit pass renewals', 'Commuters', 'Passes expire early.', ['travel'], 'Travel policy', 'Transit changes', 'Texas', away, [0, 1]],
    ['Farm soil testing', 'Growers', 'Samples need labels.', ['agriculture'], 'Soil samples', 'Agriculture survey', home, home, [0, 2, 1]],
    ['Dental booking slots', 'Dentists', 'Patients wait weeks.', ['appointments'], 'Appointments policy', 'Election news', home, away, [0, 1]],
    ['School lunch menus', 'Cooks', 'Meals need planning.', ['nutrition'], 'Nutrition study', 'Lunch changes', away, away, [0]],
    ['Factory shift rosters', 'Managers', 'Schedules change daily.', ['staffing'], 'Staffing updates', 'Shift planning', home, home, [0, 2, 1]],
  ];
  articles = [];
  candidates = cases.map(([title, whoHasIt, statement, tags, extra1, extra2, place1, place2], i) => {
    const base = articles.length;
    for (const [articleTitle, geography] of [['Satellite launch schedule', away], [extra1, place1], [extra2, place2]]) {
      articles.push({ title: articleTitle, publisher: 'Fixture News', date: '2026-12-20',
        publishedAt: '2026-12-20T12:00:00.000Z', geography, link: `https://example.test/article-${articles.length}` });
    }
    return { title, whoHasIt, statement, tags, direction: 'Map repeated fields.', deliverable: 'A tested map',
      firstMove: { action: 'Ask', target: 'three staff', minutes: 30 }, geography: home,
      pairing: { lead: base, sources: [base + 2, base, base + 1] }, factRefs: ['A'],
      type: 'Digital', scale: 'work', durability: 3,
      options: ['strong', 'unusual', 'wild'].map((role) => ({ role, text: `${role} form test` })),
    };
  });
  await database.query('INSERT INTO profiles(user_id, profile_json) VALUES ($1,$2)', ['fixture', profile]);
  const result = await context.run('fixture', 'manual');
  assert.equal(result.body.outcome, 'set_saved');
  const rows = (await database.query('SELECT id, title FROM problems WHERE user_id=$1', ['fixture'])).rows;
  assert.equal(rows.length, cases.length);
  for (const [i, [title, , , , , , , , expected]] of cases.entries()) {
    const row = rows.find((problem) => problem.title === title);
    assert.ok(row, title);
    const saved = (await database.query('SELECT title, link, is_lead FROM problem_sources WHERE problem_id=$1', [row.id])).rows;
    const ordered = expected.map((index) => articles[i * 3 + index]);
    assert.deepEqual(saved.map((item) => item.link).sort(), ordered.map((item) => item.link).sort(), title);
    assert.deepEqual(saved.filter((item) => item.is_lead).map((item) => item.link), [ordered[0].link], title);
    assert.deepEqual(inserts.filter((item) => item.problem === row.id).map(({ title, lead }) => ({ title, lead })),
      ordered.map((article, index) => ({ title: article.title, lead: index === 0 })), title);
  }
  console.log('P1 PASS: on-topic extras with matching places were saved as non-leads.');
  console.log('P2 PASS: same-place, off-topic extras were dropped; cards saved with leads alone.');
  console.log('P3 PASS: on-topic extras with different places were dropped.');
  console.log('P4 PASS: unrelated lead titles were saved as leads.');
  assert.deepEqual(JSON.parse(JSON.stringify(result.body.counts)), {
    searchesAttempted: 3, searchesFailed: 0, articles: 36, places: 3, candidates: 12, valid: 12, dropCounts: {},
  });
  assert.equal(result.body.report.count, 12);
  assert.equal(result.body.report.attempts[0].dropped, 0);
  assert.equal(inserts.length, cases.reduce((sum, row) => sum + row[8].length, 0));
  console.log('P5 PASS: all 12 cards, exact source rows and order, and run counts match.');
} finally {
  if (database) await database.end();
  await admin.end();
}
