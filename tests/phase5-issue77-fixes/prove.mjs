import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const [server, app] = await Promise.all([
  readFile(new URL('../../src/server.js', import.meta.url), 'utf8'),
  readFile(new URL('../../public/app.js', import.meta.url), 'utf8'),
]);
const budgetLine = 'This run used all its AI steps before it finished. We saved what it had. Try again later.';

async function runOutcomeBudgetWithoutReportShowsGuardLine() {
  const start = app.indexOf('async function onRun() {');
  const end = app.indexOf('\nasync function setup()', start);
  assert.ok(start >= 0 && end > start, 'client run handler exists');
  const notices = [];
  const context = vm.createContext({
    savedProfile: { summary: 'fixture profile' },
    elements: { run: { disabled: false, textContent: '' } },
    request: async () => ({ outcome: 'RUN_CALL_BUDGET', error: budgetLine }),
    showNotice: (message) => notices.push(message),
    AbortSignal: { timeout: () => ({}) },
    setTimeout: () => 1,
    clearTimeout() {},
  });
  vm.runInContext(`${app.slice(start, end)}\nglobalThis.onRun=onRun;`, context);
  await context.onRun();
  assert.deepEqual(notices, ['Your run is starting. This may take up to 3 minutes.', budgetLine]);
  assert.equal(notices.includes('Your new set is ready. Ratings save when you choose them.'), false);
  assert.equal(context.elements.run.disabled, false);
  assert.equal(context.elements.run.textContent, 'Run a new set');
  console.log('PASS runOutcomeBudgetWithoutReportShowsGuardLine: the reviewed HTTP 200 shape shows its guard line and no success line.');
}

async function savedBudgetReportShowsPartialLine() {
  const start = app.indexOf('async function onRun() {');
  const end = app.indexOf('\nasync function setup()', start);
  const notices = [];
  const report = {
    weekId: 'fixture-week', weekStart: '2026-11-16', version: 1, count: 4, problems: [],
    searchQueries: [], roleCounts: {}, intentCounts: {}, dropCounts: {},
    lanes: { Novel: 2, Interest: 1, Project: 1 }, geographies: ['Austin'], profileTextInSearchQueries: false,
  };
  let weekState = { week_start: '2026-11-16', version: 1, state: 'partial', problems: [] };
  const selectors = new Map();
  const context = vm.createContext({
    savedProfile: { summary: 'fixture profile' }, latestWeek: null, currentWeekReadOnly: false,
    elements: { run: { disabled: false, textContent: '' }, cards: { replaceChildren() {} } },
    request: async (path) => path === '/api/run' ? { outcome: 'RUN_CALL_BUDGET', error: budgetLine, report } : { week: weekState },
    showNotice: (message) => notices.push(message),
    showReport() {}, renderCard() {}, renderWeek() {}, loadWeekList: async () => {}, loadSettings: async () => {}, refreshQueue: async () => {},
    $: (selector) => { if (!selectors.has(selector)) selectors.set(selector, { textContent: '' }); return selectors.get(selector); },
    AbortSignal: { timeout: () => ({}) }, setTimeout: () => 1, clearTimeout() {},
  });
  vm.runInContext(`${app.slice(start, end)}\nglobalThis.onRun=onRun;`, context);
  await context.onRun();
  assert.ok(notices.includes('This set has 4 problems. We aimed for 12. The run reached its AI step budget before it finished. Review your saved set below.'));
  assert.equal(notices.includes('Your new set is ready. Ratings save when you choose them.'), false);
  console.log('PASS savedBudgetReportShowsPartialLine: a saved budget-limited set shows the plain partial-set line.');
}

function routeHandler(routePath, nextRoutePath) {
  const routeStart = server.indexOf(`app.post('${routePath}'`);
  const handlerStart = server.indexOf('async (req, res, next) => {', routeStart);
  const nextRouteStart = server.indexOf(`\napp.${nextRoutePath.startsWith('/api/profile/harvest') ? 'post' : 'put'}('${nextRoutePath}'`, handlerStart);
  assert.ok(routeStart >= 0 && handlerStart > routeStart && nextRouteStart > handlerStart, `${routePath} handler exists`);
  const close = server.lastIndexOf('\n});', nextRouteStart);
  assert.ok(close > handlerStart, `${routePath} handler closes before the next route`);
  return `${server.slice(handlerStart, close).trim()} }`;
}

async function runProfileEndpoint(routePath, nextRoutePath) {
  const handlerSource = routeHandler(routePath, nextRoutePath);
  const forcedError = Object.assign(new Error('Your account reached its monthly AI spending limit. This is our limit, not a fault in your set. Write to us if you need more.'), {
    status: 429, code: 'MONTH_MONEY_CAP', guard: 'MONTH_MONEY_CAP',
    callsUsed: 8, callCap: 8, limitType: 'monthly_ai_usage', monthlySpendCapUsd: 1.00,
  });
  const logCalls = [];
  const context = vm.createContext({
    crypto,
    maxProfileChars: 15000,
    maxOutputTokens: 10000,
    monthlyProfileCallCap: 8,
    currentMonthStart: () => '2026-11-01',
    pool: { query: async (sql, params) => {
      if (sql.startsWith('SELECT 1 FROM profiles')) return { rowCount: 1, rows: [{}] };
      if (sql.startsWith('SELECT profile_json FROM profiles')) return { rowCount: 1, rows: [{ profile_json: { summary: 'Saved profile' } }] };
      logCalls.push({ sql, params });
      return { rowCount: 1, rows: [] };
    } },
    callForUser: async () => { throw forcedError; },
    parseMultipart: () => [{ field: 'mode', value: 'replace' }, { field: 'file', name: 'fixture.txt', value: 'fixture profile text' }],
    extractProfileFiles: async () => ({ files: [{ name: 'fixture.txt', text: 'fixture profile text' }] }),
    express: { raw: () => () => {} },
  });
  vm.runInContext(`globalThis.handler=${handlerSource};`, context);
  const response = { body: null, json(value) { this.body = value; return value; } };
  const req = routePath.endsWith('/draft')
    ? { userId: 'fixture-user', body: { text: 'fixture profile text' } }
    : { userId: 'fixture-user', body: {}, get: () => 'multipart/form-data; boundary=fixture' };
  let forwardedError = null;
  await context.handler(req, response, (error) => { forwardedError = error; });
  assert.equal(forwardedError, null, `${routePath} handles the cap outcome`);
  assert.equal(response.body.outcome, 'cap_reached');
  assert.equal(response.body.callsUsed, 8);
  assert.equal(response.body.cap, 8);
  assert.equal(response.body.limitType, 'monthly_ai_usage');
  assert.equal(response.body.monthlySpendCapUsd, 1.00);
  assert.match(response.body.message, /monthly AI spending limit/);
  assert.equal(logCalls.length, 1);
  assert.equal(logCalls[0].params[2], 'cap_reached');
  assert.equal(logCalls.some(({ params }) => params[2] === 'provider_error'), false);
}

async function profileMoneyGuardReturnsCapReachedWithoutProviderError() {
  await runProfileEndpoint('/api/profile/draft', '/api/profile/harvest');
  await runProfileEndpoint('/api/profile/harvest', '/api/profile');
  console.log('PASS profileMoneyGuardReturnsCapReachedWithoutProviderError: draft and upload retain cap metadata and write no provider_error.');
}

async function completedSupportEvidenceIsWrittenBeforeBudgetGuardReturns() {
  const fixture = JSON.parse(await readFile(new URL('../../tests/phase4-01/fixtures/cards.json', import.meta.url), 'utf8'));
  const start = server.indexOf('async function judgeCandidateSupport(');
  const end = server.indexOf('\nfunction candidateFailedChecks', start);
  assert.ok(start >= 0 && end > start, 'judge and validation functions exist');
  const runBudget = { callsUsed: 1, reservedUsd: 0.01 };
  const context = vm.createContext({
    dayMs: 24 * 60 * 60 * 1000,
    laneNames: ['Novel', 'Interest', 'Project'],
    optionIntents: ['career', 'learning', 'fun', 'community'],
    problemIntents: ['career', 'learning', 'fun', 'community', 'Personal change'],
    optionToolRelations: ['yours_expert', 'yours_known', 'yours_to_learn', 'adjacent', 'new'],
    toolNameKey: (name) => String(name || '').toLowerCase().trim(),
    snapshotToolKey: (name) => String(name || '').toLowerCase().replace(/\s*[—–-]\s*(expert|understands|wants to learn|want_to_learn)$/i, '').trim(),
    factLabel: (index) => String.fromCharCode(65 + index),
    cleanLines: (value) => Array.isArray(value) ? value : [],
    candidateFailedChecks: () => [],
    emptyQualityDrops: () => ({ g1: 0, g2: 0, g3: 0, g4: 0, shape: 0 }),
    validProblemShape: () => true,
    validFirstMove: () => true,
    validDirection: () => true,
    passesProblemGate: () => true,
    passesFirstMoveGate: () => true,
    passesGateFact: () => true,
    passesShapeGate: () => true,
    sameAdministrativePlace: () => true,
    optionShapeLabel: () => 'service',
    optionShapePatterns: () => [],
    stemmedProfilePatternMatches: () => false,
    supportedProfileShapeText: () => '',
    rawDiagnosticValue: (value) => value ?? null,
    isUniversalTool: () => true,
    groundedReach: () => '',
    runBudget,
    callForUser: async (_userId, _purpose, _system, _user, _maxTokens, options = {}) => {
      if (options.runBudget.callsUsed >= 5) throw Object.assign(new Error(budgetLine), { code: 'RUN_CALL_BUDGET', guard: 'RUN_CALL_BUDGET', status: 200 });
      options.runBudget.callsUsed += 1;
      return { value: { supported: true, reason: 'Forced supported fixture.' }, costUsd: 0.002 };
    },
  });
  vm.runInContext(`${server.slice(start, end)}\nglobalThis.validateProblems=validateProblems;`, context);
  const article = { title: 'Clinic intake staff face repeated form entry', publisher: 'Local Health News', date: new Date().toISOString(), publishedAt: new Date().toISOString(), query: 'clinic intake', geography: 'United States', link: 'https://example.test/clinic-intake' };
  const candidate = {
    title: 'Repeated clinic intake forms', whoHasIt: fixture.clean.whoHasIt, statement: fixture.clean.statement,
    direction: 'Compare intake forms to find fields that staff enter more than once.',
    firstMoveAction: fixture.clean.firstMove, firstMoveTarget: 'three clinic intake staff', firstMoveMinutes: fixture.clean.firstMoveMinutes,
    sourceIndex: 0, lane: 'Novel', geography: 'United States', factRefs: ['A', 'B'], tags: ['health'], intent: 'career', type: 'Digital', scale: 'work', durability: 3,
    options: [
      { role: 'strong', text: 'Offer a manual test service for clinic intake staff', differenceLabel: 'fast', mechanismTag: 'service', audienceTag: 'clinics', intent: 'career', type: 'Digital', scale: 'work', tools: [{ name: 'Interviewing', relation: 'yours_known' }] },
      { role: 'unusual', text: 'Teach clinic staff to map repeated intake fields', differenceLabel: 'simple', mechanismTag: 'teaching', audienceTag: 'clinics', intent: 'learning', type: 'In-person', scale: 'community', tools: [{ name: 'Interviewing', relation: 'yours_known' }] },
      { role: 'wild', text: 'Run a manual survey about repeated intake forms', differenceLabel: 'wide', mechanismTag: 'survey', audienceTag: 'clinics', intent: 'community', type: 'Physical', scale: 'habits', tools: [{ name: 'Interviewing', relation: 'yours_known' }] },
    ],
  };
  let thrown;
  try {
    await context.validateProblems('fixture-user', Array.from({ length: 5 }, () => ({ ...candidate })), [article], fixture.profile, [{ query: 'United States', label: 'national' }], [{ name: 'Interviewing', level: 'understands' }], runBudget);
  } catch (error) { thrown = error; }
  assert.equal(thrown?.code, 'RUN_CALL_BUDGET');
  assert.equal(runBudget.callsUsed, 5, 'one generation and four support calls used the budget');
  assert.equal(thrown.validationProgress.checkCalls, 4);
  assert.equal(thrown.validationProgress.candidateDiagnostics.length, 4);
  assert.equal(thrown.validationProgress.problems.length, 4);
  assert.equal(thrown.validationProgress.checkCostUsd, 0.008);

  const diagnosticsStart = server.indexOf('async function writeRunDiagnostic');
  const diagnosticsEnd = server.indexOf('\nasync function runForUser', diagnosticsStart);
  const failureStart = server.indexOf('  const failureResult = async (status, error, options = {}) => {', server.indexOf('async function runForUser'));
  const failureEnd = server.indexOf('\n  try {', failureStart);
  const runStart = server.indexOf('async function runForUser');
  const catchStart = server.indexOf('\n  } catch (error) {\n    if (transactionOpen)', runStart);
  const catchBodyStart = catchStart + '\n  } catch (error) {'.length;
  const finallyStart = server.indexOf('\n  } finally {', catchBodyStart);
  assert.ok(diagnosticsStart >= 0 && failureEnd > failureStart && catchStart >= 0 && finallyStart > catchBodyStart);
  const rows = { candidates: [], runs: [] };
  const progress = { searchesAttempted: 0, searchesFailed: 0, articles: 10, places: 3, candidates: 0, valid: 0, dropCounts: {}, callsUsed: 1, costUsd: 0.01 };
  const testContext = vm.createContext({
    crypto,
    console: { warn() {} },
    runExecutionId: 'fixture-run', trigger: 'manual', userId: 'fixture-user', currentStage: 'support', currentAttempt: 1,
    transactionOpen: false, client: null, runBudget, progress,
    pool: { query: async (sql, params) => { rows.runs.push({ sql, params }); return { rowCount: 1 }; } },
  });
  vm.runInContext(`${server.slice(diagnosticsStart, diagnosticsEnd)}\nglobalThis.writeRunDiagnostic=writeRunDiagnostic; globalThis.writeRunCandidateDiagnostics=writeRunCandidateDiagnostics;`, testContext);
  testContext.pool.query = async (sql, params) => {
    if (sql.includes('INSERT INTO run_candidate_diagnostics')) rows.candidates.push({ sql, params });
    else rows.runs.push({ sql, params });
    return { rowCount: 1 };
  };
  vm.runInContext(`${server.slice(failureStart, failureEnd)}\nglobalThis.failureResult=failureResult;`, testContext);
  const catchBody = server.slice(catchBodyStart, finallyStart);
  vm.runInContext(`globalThis.handleRunFailure=async function(error){${catchBody}\n};`, testContext);
  await testContext.handleRunFailure(thrown);
  assert.equal(rows.candidates.length, 4);
  assert.deepEqual(rows.candidates.map((row) => row.params[3]), [0, 1, 2, 3]);
  for (const row of rows.candidates) {
    assert.equal(row.params[16], 'ok');
    assert.equal(JSON.parse(row.params[8]).length, 0);
    assert.equal(JSON.parse(row.params[15]).outcome.supported, true);
  }
  assert.equal(rows.runs.length, 1);
  const terminal = rows.runs[0].params;
  assert.equal(terminal[6], 4, 'terminal diagnostic retains four completed candidates');
  assert.equal(terminal[7], 4, 'terminal diagnostic retains four accepted results');
  assert.equal(terminal[24], 5, 'terminal diagnostic counts one generation plus four completed calls');
  assert.equal(Number(terminal[25]), 0.018, 'terminal diagnostic retains generation cost plus all four completed checks');
  assert.equal(terminal[17], 'guard');
  assert.equal(terminal[18], 'RUN_CALL_BUDGET');
  console.log('PASS completedSupportEvidenceIsWrittenBeforeBudgetGuardReturns: four accepted rows and $0.018 total cost survive the refused sixth call.');
}

await runOutcomeBudgetWithoutReportShowsGuardLine();
await savedBudgetReportShowsPartialLine();
await profileMoneyGuardReturnsCapReachedWithoutProviderError();
await completedSupportEvidenceIsWrittenBeforeBudgetGuardReturns();
