import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { mapWithConcurrency } from '../../src/search-retry.js';
import { publicFeedEligibility } from '../../src/run-pipeline.js';

const server = await readFile(new URL('../../src/server.js', import.meta.url), 'utf8');
const pipelineSource = await readFile(new URL('../../src/run-pipeline.js', import.meta.url), 'utf8');
const appSource = await readFile(new URL('../../public/app.js', import.meta.url), 'utf8');
const cssSource = await readFile(new URL('../../public/styles.css', import.meta.url), 'utf8');
const start = server.indexOf('async function runForUser(');
const end = server.indexOf('\nasync function runDueUsers(', start);
assert.ok(start >= 0 && end > start, 'run wrapper and pipeline are present');
const body = server.slice(start, end);
const uid = (() => { let n = 0; return () => `fixture-${++n}`; })();
const profile = {
  summary: 'A profile fixture', skills: ['mapping'], workHistory: [], education: [], traits: ['curious'],
  interests: ['local services'], projects: ['A strong project profile section'], limits: [],
  facts: ['Fact A', 'Fact B', 'Fact C', 'Fact D'],
  geography: { country: 'Fixtureland', region: 'North', city: 'Sample City' },
};

function candidate(index, facts = ['A'], sourceIndexes = [0, 1]) {
  return {
    title: `Fixture problem ${index}`, whoHasIt: `People ${index}`, statement: `People ${index} face a clear issue.`,
    direction: 'Map the repeated steps and test a smaller path.', deliverable: 'A tested step map',
    firstMove: { action: 'Ask', target: `three people ${index}`, minutes: 30 }, geography: 'Sample City',
    pairing: { lead: sourceIndexes[0], sources: sourceIndexes }, factRefs: facts,
    type: 'Digital', scale: 'work', durability: 3,
    options: ['strong', 'unusual', 'wild'].map((role) => ({ role, text: `${role} option for ${index}` })),
  };
}

function fixture(replyQueue, share = 60, steering = false) {
  const savedSources = [];
  const savedWeeks = [];
  const savedProblems = [];
  const diagnostics = [];
  const calls = [];
  const refunds = [];
  let admitted = false;
  const articles = Array.from({ length: 60 }, (_, i) => ({
    title: `Fixture article ${i}`, publisher: 'Fixture News', date: '2026-11-22', publishedAt: '2026-11-22T12:00:00.000Z',
    geography: ['Sample City', 'North', 'Fixtureland'][i % 3], link: `https://example.test/article-${i}`,
  }));
  const client = {
    release() {},
    async query(sql, params = []) {
      if (sql.includes('pg_try_advisory_lock')) return { rows: [{ acquired: true }] };
      if (sql.includes('SELECT profile_json')) return { rows: [{ profile_json: structuredClone(profile) }] };
      if (sql.includes('SELECT name,level FROM user_tools')) return { rows: [{ name: 'paper', level: 'understands' }] };
      if (sql.includes('SELECT cadence_days, window_start')) return { rows: [{ cadence_days: 7, window_start: null, profile_share: share, graph_weight_enabled: steering }] };
      if (sql.includes('COALESCE(MAX(version)')) return { rows: [{ max_version: 0 }] };
      if (sql.includes('INSERT INTO weeks')) savedWeeks.push(params);
      if (sql.includes('INSERT INTO problems')) savedProblems.push(params);
      if (sql.includes('INSERT INTO problem_sources')) savedSources.push(params);
      return { rows: [], rowCount: 1 };
    },
  };
  const context = vm.createContext({
    Buffer, Date, Math, Map, Set, Object, String, Number, Array, JSON, Promise, Error, RegExp, structuredClone,
    crypto: { randomUUID: uid }, publicFeedEligibility, dayMs: 86400000, topicSeeds: ['topic one', 'topic two', 'topic three'],
    monthlyRunAllowance: 30, maxRunInputChars: 30000, pool: {
      connect: async () => client,
      query: async (sql) => sql.includes('FROM ratings r JOIN problems') ? { rows: [] } : { rows: [], rowCount: 1 },
    },
    configReady: () => true,
    geographies: () => [{ query: 'Sample City', label: 'city' }, { query: 'North', label: 'region' }, { query: 'Fixtureland', label: 'country' }],
    hasNoProfileText: () => true,
    mapWithConcurrency,
    searchArticles: async (_topic, geo) => articles.filter((article) => article.geography === geo),
    chooseArticlePool: async () => ({ articles, coveredPlaces: ['city', 'region', 'country'], passed: true, source: 'google_news', braveRequests: 0, braveFailures: 0 }),
    searchErrorDropCounts: () => ({}),
    isTestRunExempt: async () => false,
    currentMonthStart: () => '2026-11-01',
    reserveMonthlyRun: async () => true,
    addDays: (date, count) => new Date(Date.parse(`${date}T00:00:00Z`) + count * 86400000).toISOString().slice(0, 10),
    normalizeForm: (value) => String(value || '').toLowerCase().trim(),
    factLabel: (index) => String.fromCharCode(65 + index),
    generateProblems: async (options) => await import('../../src/run-pipeline.js').then(({ generateProblems }) => {
      const originalCall = options.callModel;
      return generateProblems({
        ...options,
        callModel: async (system, user, callOptions) => {
          calls.push({ payload: options.payload, articles: options.articles, system, user, callOptions });
          return originalCall(system, user, callOptions);
        },
      });
    }),
    callForUser: async (_userId, _purpose, system, user, maxTokens, { runBudget }) => {
      runBudget.callsUsed += 1;
      return { ...replyQueue.shift(), maxTokens };
    },
    writeRunDiagnostic: async (_db, record) => diagnostics.push(record),
    evaluateFollowups: async () => {}, optionCounts: async () => ({}), composeIntentLine: () => 'Fixture intent',
    refundRunAllowance: async (...args) => { refunds.push(args); return true; },
    console: { log() {}, error() {}, info() {} }, setTimeout, process: { env: {} },
  });
  context.pool = context.pool;
  context.searchArticles = context.searchArticles;
  vm.runInContext(`${body}\nglobalThis.runForUser = runForUser; globalThis.runForUserPipeline = runForUserPipeline;`, context);
  return { context, run: () => context.runForUser('fixture-user', 'manual'), calls, savedSources, savedWeeks, savedProblems, diagnostics, refunds, articles };
}

const fullSet = Array.from({ length: 12 }, (_, index) => candidate(index, [String.fromCharCode(65 + index % 4)]));
const single = fixture([{ value: { problems: fullSet }, costUsd: 0.001, usage: { prompt_tokens: 100, completion_tokens: 200 }, completionTokens: 200, finishReason: 'stop' }]);
const oneCall = await single.run();
assert.equal(oneCall.status, 201, JSON.stringify({ body: oneCall.body, diagnostics: single.diagnostics }));
assert.equal(oneCall.body.report.count, 12);
assert.equal(oneCall.body.report.state, 'ready');
assert.equal(single.calls.length, 1);
assert.ok(single.calls[0].payload.profile.projects.length, 'projects remain in the run payload');
assert.ok(single.calls[0].system.includes('Do not build more than one problem from the same profile section'));
assert.ok(single.calls[0].system.includes('about 12'));
assert.ok(single.savedSources.length >= 24);
for (let offset = 0; offset < single.savedSources.length; offset += 2) {
  assert.equal(single.savedSources[offset][6], single.articles[0].link, 'lead source is inserted first');
  assert.equal(single.savedSources[offset][7], true, 'first paired source is marked lead');
  assert.equal(single.savedSources[offset + 1][7], false);
}
assert.ok(single.diagnostics.some((row) => row.callsUsed === 1 && row.costUsd === 0.001));
console.log('P2 PASS: one-call fixture run saved 12 cards, stored paired sources lead first, and wrote run diagnostics.');

const failed = fixture([
  { value: { problems: [candidate(1), candidate(2), candidate(3)] }, costUsd: 0.001 },
  { value: { problems: [candidate(4), candidate(5), candidate(6)] }, costUsd: 0.001 },
]);
const failedRun = await failed.run();
assert.equal(failedRun.status, 502);
assert.equal(failedRun.body.outcome, 'floor_failure');
assert.match(failedRun.body.error, /four complete problems/);
assert.equal(failed.savedWeeks.length, 0);
assert.equal(failed.savedProblems.length, 0);
assert.equal(failed.refunds.length, 1);
assert.equal(failed.calls.length, 2);
console.log('P2 PASS: fewer than four after the repair failed plainly, saved nothing, and called the refund path.');

const cut = fixture([
  { value: { problems: [] }, finishReason: 'length', completionTokens: 10000, costUsd: 0.007125 },
  { value: { problems: Array.from({ length: 8 }, (_, index) => candidate(index)) }, finishReason: 'stop', completionTokens: 800, costUsd: 0.001 },
]);
const repaired = await cut.run();
assert.equal(repaired.status, 201);
assert.equal(repaired.body.report.count, 8);
assert.equal(cut.calls.length, 2);
assert.match(cut.calls[1].system, /about 8/);
console.log('P2 PASS: output-length repair made one second call asking for eight and saved its passing reply.');

const sameReply = Array.from({ length: 5 }, (_, index) => candidate(index, ['A']));
const settingsA = fixture([{ value: { problems: sameReply }, costUsd: 0.001 }], 50, false);
const settingsB = fixture([{ value: { problems: sameReply }, costUsd: 0.001 }], 90, true);
const [runA, runB] = await Promise.all([settingsA.run(), settingsB.run()]);
assert.deepEqual(runA.body.report.problems.map((item) => item.title), runB.body.report.problems.map((item) => item.title));
assert.equal(settingsA.calls.length, 1);
assert.equal(settingsB.calls.length, 1);
assert.match(server, /SELECT cadence_days, window_start FROM run_settings/);
assert.doesNotMatch(server, /profile_share|graph_weight_enabled|share_offer/);
assert.equal((server.match(/temperature:\s*0\.2/g) || []).length, 1);
const inputRate = Number(server.match(/const mistralInputUsdPerMillion = ([0-9.]+);/)?.[1]);
const outputRate = Number(server.match(/const mistralOutputUsdPerMillion = ([0-9.]+);/)?.[1]);
const callCap = Number(server.match(/const perRunCallBudget = ([0-9.]+);/)?.[1]);
const moneyCap = Number(server.match(/const perRunMoneyBudget = ([0-9.]+);/)?.[1]);
const reservedUsd = Math.ceil(30000 / 4) * inputRate / 1_000_000 + 10000 * outputRate / 1_000_000;
assert.equal(callCap, 2);
assert.equal(moneyCap, 0.03);
assert.equal(reservedUsd, 0.007125);
assert.equal(reservedUsd * callCap, 0.01425);
console.log('P3 PASS: profile-share and steering values do not affect the fixture set; temperature 0.2 appears once.');
console.log('P3 PASS: code constants reserve $0.007125 per call and $0.01425 for two calls, 47.5% of the $0.03 run cap.');

const five = fixture([{ value: { problems: Array.from({ length: 5 }, (_, index) => candidate(index)) }, costUsd: 0.001 }]);
const fiveRun = await five.run();
assert.equal(fiveRun.body.report.count, 5);
assert.equal(fiveRun.body.report.state, 'ready');
assert.equal(Object.hasOwn(fiveRun.body.report, 'partialReason'), false);
assert.doesNotMatch(JSON.stringify(fiveRun.body.report), /partial/);
console.log('P4 PASS: a five-card set is ready and has no partial state or reason.');

const noFactsCards = Array.from({ length: 5 }, (_, index) => ({ ...candidate(index), firstMove: 'Ask staff.', gateFacts: [], pairingSources: [0] }));
const feedNone = publicFeedEligibility(noFactsCards, single.articles);
assert.equal(feedNone.publicFeedCardCount, 0);
assert.match(feedNone.publicFeedLine, /will not enter the public feed.*fact references/s);
const factCards = Array.from({ length: 5 }, (_, index) => ({ ...candidate(index), firstMove: 'Ask staff.', gateFacts: ['Fact A'], pairingSources: [0] }));
const feedEligible = publicFeedEligibility(factCards, single.articles);
assert.equal(feedEligible.publicFeedCardCount, 5);
assert.equal(feedEligible.publicFeedLine, null);
const noFactsRun = fixture([{ value: { problems: Array.from({ length: 5 }, (_, index) => candidate(index, [])) }, costUsd: 0.001 }]);
const noFactsSaved = await noFactsRun.run();
assert.equal(noFactsSaved.status, 201);
assert.match(noFactsSaved.body.report.publicFeedLine, /will not enter the public feed/);
console.log('P5 PASS: cards without fact refs save and produce the feed exclusion line; fact-backed eligible cards have no line.');

const factUse = Array.from({ length: 12 }, (_, index) => candidate(index, [String.fromCharCode(65 + index % 4)]));
const skew = fixture([{ value: { problems: factUse }, costUsd: 0.001 }]);
const skewRun = await skew.run();
assert.equal(skewRun.body.report.count, 12);
const factCounts = new Map();
for (const item of skewRun.body.report.problems) for (const fact of item.gateFacts) factCounts.set(fact, (factCounts.get(fact) || 0) + 1);
assert.ok(Math.max(...factCounts.values()) <= 3);
assert.ok(skew.calls[0].payload.profile.projects.length);
console.log('P6 PASS: strong-project fixture saved 12 cards; no cited profile fact appeared more than three times.');

const readStart = server.indexOf('async function readWeek(');
const readEnd = server.indexOf('\nasync function optionCounts(', readStart);
const readContext = vm.createContext({
  Map, Object, Array, JSON, Promise, notMeReasons: ['too_big', 'no_energy', 'wrong_market', 'wrong_skill', 'bad_timing'],
  readPlaceLabel: () => null, readPublicFeedLine: () => null, readQualityDropCounts: () => ({}),
  pool: { async query(sql) {
    if (sql.includes('FROM weeks WHERE')) return { rowCount: 1, rows: [{ id: 'old-partial', week_start: '2026-11-01', version: 1, state: 'partial', reason: '{"partialReason":"legacy_fixture"}' }] };
    if (sql.includes('FROM problems p LEFT JOIN ratings')) return { rowCount: 1, rows: [{ id: 'old-problem', lane: 'Interest', title: 'Old problem', options: [], decision: null }] };
    if (sql.includes('FROM options o LEFT JOIN decisions')) return { rows: [{ id: 'old-option', problem_id: 'old-problem', role: 'strong', position: 1, text: 'Old option', current_text: 'Old option' }] };
    if (sql.includes('FROM decisions d LEFT JOIN decision_chips')) return { rows: [{ id: 'old-decision', problem_id: 'old-problem', kind: 'pick', option_id: 'old-option', chip_id: null }] };
    if (sql.includes('FROM problem_sources')) return { rows: [] };
    if (sql.includes('FROM option_tools')) return { rows: [] };
    if (sql.includes('FROM ratings WHERE')) return { rows: [] };
    return { rows: [] };
  } },
});
assert.ok(readStart >= 0 && readEnd > readStart);
vm.runInContext(`${server.slice(readStart, readEnd)}\nglobalThis.readWeek = readWeek;`, readContext);
const oldRead = await readContext.readWeek('fixture-user', 'old-partial');
assert.equal(oldRead.week.state, 'partial');
assert.equal(oldRead.week.partialReason, 'legacy_fixture');
assert.equal(oldRead.week.problems[0].lane, 'Interest');

const partialStart = appSource.indexOf('function partialSetMessage(');
const partialEnd = appSource.indexOf('\nfunction ', partialStart + 1);
const partialContext = vm.createContext({});
vm.runInContext(`${appSource.slice(partialStart, partialEnd)}\nglobalThis.partialSetMessage = partialSetMessage;`, partialContext);
assert.match(partialContext.partialSetMessage(5, 'legacy_fixture'), /5 problems/);
assert.match(appSource, /if \(week\.state === 'partial'\)\s*\{\s*appendText\(elements\.setActions, 'p', partialSetMessage/);

const decisionStart = server.indexOf("app.post('/api/problems/:id/decision'");
const decisionEnd = server.indexOf("app.post('/api/decisions/:id/chips'", decisionStart);
let decisionHandler;
const decisionContext = vm.createContext({
  app: { post(path, ...args) { if (path === '/api/problems/:id/decision') decisionHandler = args.at(-1); } },
  sameOrigin() {}, requireDb() {}, requireUser() {}, crypto: { randomUUID: () => 'new-decision' },
  chipValues: { pick_reason: ['best_fit'], pass_reason: ['too_big'], failure_reason: ['wrong_problem'] },
  optionIntents: ['career', 'learning', 'fun', 'community'],
  pool: { async query(sql) {
    if (sql.includes('SELECT week_id FROM problems')) return { rowCount: 1, rows: [{ week_id: 'old-partial' }] };
    if (sql.includes('SELECT id FROM options')) return { rowCount: 1, rows: [{ id: 'old-option' }] };
    return { rowCount: 1, rows: [{ id: 'new-decision', kind: 'pick', option_id: 'old-option' }] };
  }, async connect() { return { async query() { return { rows: [] }; }, release() {} }; } },
  readWeek: async () => ({ week: { state: 'partial', problems: [{ id: 'old-problem', options: [{ id: 'old-option', role: 'strong' }] }] } }),
  captureDecision: async () => {}, readDecision: async () => ({ id: 'new-decision', kind: 'pick' }),
  nextError: null,
});
assert.ok(decisionStart >= 0 && decisionEnd > decisionStart);
vm.runInContext(server.slice(decisionStart, decisionEnd), decisionContext);
const handler = decisionHandler;
assert.equal(typeof handler, 'function');
let decisionResponse;
await handler({ userId: 'fixture-user', params: { id: 'old-problem' }, body: { kind: 'pick', optionId: 'old-option' } }, {
  status() { return this; }, json(value) { decisionResponse = value; return this; },
}, (error) => { throw error; });
assert.equal(decisionResponse.decision.id, 'new-decision');

assert.doesNotMatch(server, /const profileShare =/);
assert.equal((cssSource.match(/graph-weight/g) || []).length, 0);
assert.match(appSource, /laneValues\.length < 2/);
assert.match(appSource, /elements\.laneFilter\.value \|\| item\.lane === elements\.laneFilter\.value/);
const publicSource = await readFile(new URL('../../src/public-pages.js', import.meta.url), 'utf8');
assert.match(publicSource, /state IN \('ready','partial'\)/);
const baselinePublicSource = execFileSync('git', ['show', '01977bbf3b60016bd8420dc91812464a39c0a2b2:src/public-pages.js'], { encoding: 'utf8' });
const oldFilter = baselinePublicSource.split('\n').find((line) => line.includes('const cards = result.rows.filter('));
const adaptedFilter = publicSource.match(/    const cards = result\.rows\.filter\(\(card\) => isFeedCard\(\{[\s\S]*?\}\)\);/)?.[0];
assert.ok(oldFilter && adaptedFilter, 'public feed filter is present');
assert.equal(publicSource.replace("import { isFeedCard } from './feed-rule.js';\n\n", '').replace(adaptedFilter, oldFilter),
  baselinePublicSource, 'public feed implementation outside the shared filter is unchanged');
console.log('P8 PASS: old partial set read kept lane and state, rendered the legacy notice, accepted a decision, and kept the public page code unchanged outside the shared filter.');

// Step 7 shared feed rule proofs.
{
  const { isFeedCard } = await import('../../src/feed-rule.js');
  const { readPublicShowcase } = await import('../../src/public-pages.js');
  const valid = {
    title: 'Clinic forms', whoHasIt: 'Clinic staff', statement: 'Staff repeat forms.',
    direction: 'Map repeated fields.', deliverable: 'A form map', firstMove: 'Ask staff.',
    gateFacts: ['Clinic work'], sources: [{ title: 'Clinic report', link: 'https://example.test/report' }],
    options: ['strong', 'unusual', 'wild'].map((role) => ({ role, text: role + ' test' })),
  };

  // Expected shared verdict and the three pin verdicts in pipeline, showcase, report order.
  // The pipeline at the pin accepts some cards that cannot be saved.
  const cases = [
    ['valid', valid, true, [true, true, true]],
    ['no gate facts', { ...valid, gateFacts: [] }, false, [false, false, false]],
    ['no source title', { ...valid, sources: [{ title: '', link: valid.sources[0].link }] }, false, [false, false, false]],
    ['non-http link', { ...valid, sources: [{ title: 'Report', link: 'ftp://example.test/report' }] }, false, [true, false, false]],
    ['two options', { ...valid, options: valid.options.slice(0, 2) }, false, [false, false, false]],
    ['duplicate role', { ...valid, options: [valid.options[0], valid.options[0], valid.options[2]] }, false, [false, false, false]],
    ['blank option', { ...valid, options: [{ role: 'strong', text: '  ' }, ...valid.options.slice(1)] }, false, [true, false, false]],
    ['empty statement', { ...valid, statement: '' }, false, [true, false, false]],
    ['reordered options', { ...valid, options: [...valid.options].reverse() }, true, [false, true, true]],
  ];

  function pinVerdicts(card) {
    const webLink = (value) => {
      try { return ['http:', 'https:'].includes(new URL(value).protocol); } catch { return false; }
    };
    const fields = card.title && card.whoHasIt && card.statement && card.direction && card.deliverable && card.firstMove;
    const facts = Array.isArray(card.gateFacts) && card.gateFacts.length > 0;
    const source = Array.isArray(card.sources) && card.sources.some((item) => item.title && webLink(item.link));
    const roles = ['strong', 'unusual', 'wild'];
    const three = Array.isArray(card.options) && card.options.length === 3;
    return [
      Boolean(facts && card.sources.some((item) => item.title && item.link) && three
        && card.options.every((option, index) => option.role === roles[index] && option.text)),
      Boolean(fields && facts && source && three && card.options.every((option) => option.text?.trim())
        && roles.every((role) => card.options.some((option) => option.role === role))),
      Boolean(fields && facts && source && three
        && roles.every((role) => card.options.some((option) => option.role === role && option.text?.trim()))),
    ];
  }

  function row(card) {
    return {
      title: card.title, who_has_it: card.whoHasIt, statement: card.statement,
      direction: card.direction, deliverable: card.deliverable, first_move: card.firstMove,
      gate_facts: card.gateFacts, sources: card.sources, options: card.options,
    };
  }

  const previousUser = process.env.PUBLIC_SHOWCASE_USER_ID;
  process.env.PUBLIC_SHOWCASE_USER_ID = 'fixture';
  try {
    for (const [name, card, expected, pinVerdictsExpected] of cases) {
      assert.deepEqual(pinVerdicts(card), pinVerdictsExpected, 'pin ' + name);
      assert.equal(isFeedCard(card), expected, 'P1 ' + name);
      const problem = { ...card, pairingSources: card.sources.map((_, index) => index) };
      const result = publicFeedEligibility(Array(4).fill(problem), card.sources);
      assert.equal(result.publicFeedCardCount, expected ? 4 : 0, 'P2 ' + name);
      assert.equal(result.publicFeedLine === null, expected, 'P2 line ' + name);
      let queries = 0;
      const db = { async query() {
        queries++;
        return { rows: queries === 1 ? [{ id: 'week', week_start: '2026-01-01' }] : Array(4).fill(row(card)) };
      } };
      const showcase = await readPublicShowcase(db);
      assert.equal(Boolean(showcase), expected, 'P3 ' + name);
      if (expected) assert.equal(showcase[0].cards.length, 4, 'P3 cards ' + name);
      console.log(name, { expected, pinVerdicts: pinVerdictsExpected });
    }
  } finally {
    if (previousUser === undefined) delete process.env.PUBLIC_SHOWCASE_USER_ID;
    else process.env.PUBLIC_SHOWCASE_USER_ID = previousUser;
  }

  const read = (name) => readFile(new URL('../../src/' + name, import.meta.url), 'utf8');
  const [server, pages, pipeline] = await Promise.all(['server.js', 'public-pages.js', 'run-pipeline.js'].map(read));
  function section(source, start, end) {
    const a = source.indexOf(start), b = source.indexOf(end, a);
    assert.ok(a >= 0 && b > a, start);
    return source.slice(a, b);
  }
  const report = section(server, "app.get('/api/weeks/:id/report'", "app.get(/^");
  const showcase = section(pages, 'export async function readPublicShowcase', 'function showcaseCards');
  const eligibility = section(pipeline, 'export function publicFeedEligibility', 'const cleanText');
  for (const [part, variable] of [[report, 'item'], [showcase, 'card'], [eligibility, 'problem']]) {
    const start = part.indexOf('.filter((' + variable + ') => isFeedCard(');
    const end = part.indexOf('}))', start);
    assert.ok(start >= 0 && end > start, 'shared filter for ' + variable);
    const filter = part.slice(start, end);
    assert.doesNotMatch(filter, /[&|]|\.some\(|\.every\(|\.length/);
  }
  console.log('P1 EXERCISED, P2 EXERCISED, P3 EXERCISED, P4 PASS (source proof)');
}
