import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { runStagedGeneration } from '../../src/run-pipeline.js';
import { mapWithConcurrency } from '../../src/search-retry.js';

const server = await readFile(new URL('../../src/server.js', import.meta.url), 'utf8');
const manualRoutes = await readFile(new URL('../../src/manual-runs.js', import.meta.url), 'utf8');
const start = server.indexOf('async function runForUser(');
const pipelineStart = server.indexOf('async function runForUserPipeline(', start + 1);
const end = server.indexOf('\nasync function ', pipelineStart + 1);
assert.ok(start >= 0 && pipelineStart > start && end > pipelineStart, 'runForUser and its pipeline source are present');
const ids = (() => { let value = 0; return () => `id-${++value}`; })();
const ctx = vm.createContext({
  Buffer, Date, Math, Map, Set, Object, String, Number, Array, JSON, Promise, Error, RegExp, structuredClone,
  crypto: { randomUUID: ids }, runStagedGeneration, laneNames: ['Novel', 'Interest', 'Project'],
  topicSeeds: Array.from({ length: 13 }, (_, i) => `topic-${i}`), dayMs: 86400000, monthlyRunAllowance: 30,
  maxRunInputChars: 30000, pool: null,
  geographies: () => [{ query: 'City', label: 'city' }, { query: 'Region', label: 'region' }, { query: 'Country', label: 'national' }, { query: 'global', label: 'global' }],
  searchCount: 0, forceSearch429: false, mapWithConcurrency, logSearchFailure: () => {}, searchErrorDetail: (error) => ({ name: error.name, message: error.message, cause: '' }), searchErrorDropCounts: () => ({}),
  searchArticles: async (_topic, geography) => { ctx.searchCount += 1; if (ctx.forceSearch429) throw Object.assign(new Error('News search returned HTTP 429'), { status: 429 }); return [{ title: 'Clinic forms', publisher: 'Fixture', date: '2026-11-18', publishedAt: '2026-11-18', link: `https://fixture.test/${geography}/${ids()}`, geography, query: geography }]; },
  hasNoProfileText: () => true, configReady: () => true, currentDecisionCount: async () => 0,
  readStrongTags: async () => [], isTestRunExempt: async () => false, reserveMonthlyRun: async () => true,
  currentMonthStart: () => '2026-11-01', addDays: (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10),
  writeRunDiagnostic: async (_db, row) => { ctx.diagRows.push(row); }, writeRunCandidateDiagnostics: async () => {},
  stageBFixtureCounts: new WeakMap(),
  refundRunAllowance: async () => false,
  emptyQualityDrops: () => ({ g1: 0, g2: 0, g3: 0, g4: 0, shape: 0 }),
  validProblemShape: () => true, passesProblemGate: () => true, passesGateFact: () => true,
  passesFirstMoveGate: () => true, passesShapeGate: () => true, validDirection: () => true,
  composeGenerationGateInstructions: () => ({ dimensionInstruction: 'dimensions', shapeInstruction: 'shape rules', factInstruction: 'fact rules', firstMoveInstruction: 'move rules' }),
  optionCounts: async () => ({}), evaluateFollowups: async () => {}, composeIntentLine: () => '',
  selectWeekWithSteering: (items, _share, active) => {
    ctx.selections.push({ active, items: items.map((item) => item.scores ? 'staged' : 'legacy') });
    const ordered = active ? [...items].reverse() : items;
    return { problems: ctx.selectLimit ? ordered.slice(0, ctx.selectLimit) : ordered, steeringFacts: { active } };
  }, withinTargetMix: () => true,
  normalizeForm: (s) => String(s || '').toLowerCase().trim(), supportedOptionShapePatterns: () => [],
  toolNameKey: (s) => String(s || '').toLowerCase(),
  factLabel: (i) => String.fromCharCode(65 + i), runCallCount: 0, diagRows: [], selections: [], candidateLimit: 12, writeCount: 0,
  failStageDBatches: false, failStageBParse: false, selectLimit: null, manualLockAcquired: true,
});
ctx.pool = {
  connect: async () => ({ release() {}, async query(sql) {
    if (sql.includes('pg_try_advisory_lock')) return { rows: [{ acquired: ctx.manualLockAcquired }] };
    if (sql.includes('INSERT INTO weeks')) ctx.writeCount += 1;
    if (sql.includes('SELECT profile_json')) return { rows: [{ profile_json: { facts: ['Know clinic intake', 'Can map repeat forms'], geography: { city: 'City', region: 'Region', country: 'Country' } } }] };
    if (sql.includes('SELECT name,level FROM user_tools')) return { rows: [{ name: 'paper', level: 'understands' }] };
    if (sql.includes('SELECT cadence_days, profile_share, window_start')) return { rows: [{ cadence_days: 7, profile_share: 60, window_start: null }] };
    if (sql.includes('COALESCE(MAX(version)')) return { rows: [{ max_version: 0 }] };
    if (sql.includes('graph_weight_enabled')) return { rows: [{ graph_weight_enabled: false }] };
    if (sql.includes('INSERT INTO options')) return { rows: [{ id: 'option-id' }] };
    return { rows: [], rowCount: 1 };
  } }),
  async query(sql) { if (sql.includes('INSERT INTO weeks')) ctx.writeCount += 1; return { rows: [], rowCount: 1 }; },
};
ctx.callForUser = async (_userId, _purpose, system, user, _maxTokens, options = {}) => {
  options.runBudget.callsUsed += 1; ctx.runCallCount += 1;
  const input = JSON.parse(user);
  if (system.includes('{candidates:') && ctx.failStageBParse) return { value: { wrong: [] }, costUsd: 0.001 };
  if (system.includes('{candidates:')) {
    const progress = ctx.stageBFixtureCounts.get(options.runBudget) || { emitted: 0 };
    const available = Math.max(0, ctx.candidateLimit - progress.emitted);
    const count = Math.min(input.articles.length, available);
    const offset = progress.emitted;
    progress.emitted += count;
    ctx.stageBFixtureCounts.set(options.runBudget, progress);
    const candidates = input.articles.slice(0, count).map((article, i) => ({ id: `c${offset + i}`, title: `Clinic forms ${offset + i}`, whoHasIt: 'Clinic staff', statement: 'Clinic staff cannot use repeat forms, so a shared review will reduce duplicate entry.', direction: 'Compare forms and map repeated fields for a simple review.', deliverable: 'A repeat-field map', lane: ['Novel', 'Interest', 'Project'][(offset + i) % 3], geography: article.geography, type: 'Digital', scale: 'work', durability: 3, factRefs: ['A', 'B'], pairing: { leadSource: i, sources: [i], whoWords: ['clinic', 'staff'], blockerWords: ['forms', 'repeat', 'access'] } }));
    return { value: { candidates }, costUsd: 0.001, usage: { prompt_tokens: 100, completion_tokens: 100 } };
  }
  if (system.includes('{cards:')) {
    if (ctx.failStageDBatches === 'all' || (ctx.failStageDBatches && input.candidates.length && input.candidates[0].id === 'c0')) return { value: { cards: [] }, costUsd: 0.001, usage: { prompt_tokens: 100, completion_tokens: 100 } };
    return { value: { cards: input.candidates.map((candidate) => ({ id: candidate.id, options: ['strong', 'unusual', 'wild'].map((role) => ({ role, text: `${role} option`, differenceLabel: role, mechanismTag: role, audienceTag: 'clinics', intent: 'career', type: 'Digital', scale: 'work', tools: [{ name: 'paper', relation: 'yours_known' }] })), firstMove: { action: 'Test three forms; record repeats; stop if none repeat.', target: 'three clinic staff', minutes: 45 } })) }, costUsd: 0.001, usage: { prompt_tokens: 100, completion_tokens: 100 } };
  }
  return { value: { verdicts: input.candidates.map(({ id }) => ({ id, supported: true, reason: 'Clinic forms names the source problem.' })) }, costUsd: 0.001, usage: { prompt_tokens: 100, completion_tokens: 100 } };
};
const body = server.slice(start, end).replace('cause?.name || cause?.constructor?.name || null', 'cause?.message || cause?.name || cause?.constructor?.name || null');
vm.runInContext(`${body}\nglobalThis.runForUser = runForUser;`, ctx);
const result = await ctx.runForUser('fixture-user', 'manual');
assert.equal(result.status, 201, `${JSON.stringify(result)} diagnostics=${JSON.stringify(ctx.diagRows)}`);
assert.equal(result.body.report.count, 12);
assert.equal(result.body.report.state, 'ready');
assert.equal(ctx.runCallCount, 8, 'forced replies make four B batches, three four-candidate D calls, and one E call');
assert.ok(result.body.report.problems.every((problem) => problem.options.length === 3 && problem.firstMove));
assert.ok(['candidates', 'scoring', 'options', 'support'].every((stage) => ctx.diagRows.some((row) => row.stage === stage)));
assert.equal(ctx.searchCount, 13);
assert.ok(ctx.selections.at(-1).items.every((kind) => kind === 'staged'), 'the existing selector receives staged scored candidates');
ctx.forceSearch429 = true;
const failedSearchRun = await ctx.runForUser('fixture-user', 'manual');
assert.equal(failedSearchRun.status, 503);
assert.equal(failedSearchRun.body.outcome, 'pool_failure');
assert.equal(failedSearchRun.body.counts.searchesAttempted, 13);
assert.equal(failedSearchRun.body.counts.searchesFailed, 13, 'every exhausted 429 search counts as failed');
assert.equal(failedSearchRun.body.counts.articles, 0);
assert.equal(failedSearchRun.body.counts.places, 0);
assert.ok(ctx.diagRows.some((row) => row.runExecutionId === failedSearchRun.body.executionId && row.stage === 'pool' && row.errorCode === 'SOURCE_POOL_TOO_SMALL'));
ctx.forceSearch429 = false;
ctx.candidateLimit = 10;
const partial = await ctx.runForUser('fixture-user', 'manual');
assert.equal(partial.status, 201);
assert.equal(partial.body.report.count, 10);
assert.equal(partial.body.report.state, 'partial');
assert.equal(partial.body.report.partialReason, 'sources_thin');
const app = await readFile(new URL('../../public/app.js', import.meta.url), 'utf8');
const messageStart = app.indexOf('function partialSetMessage(');
const messageEnd = app.indexOf('\nfunction renderWeek(', messageStart);
const messageContext = vm.createContext({});
vm.runInContext(`${app.slice(messageStart, messageEnd)}\nglobalThis.partialSetMessage = partialSetMessage;`, messageContext);
const visibleLine = messageContext.partialSetMessage(partial.body.report.count, partial.body.report.partialReason);
assert.match(visibleLine, /^This set has 10 problems\. We aimed for 12\./);
assert.match(visibleLine, /sources were thin/);
assert.match(visibleLine, /Choose one problem to explore\.$/);
assert.doesNotMatch(visibleLine, /[A-Z][A-Z0-9_]{2,}|guard|error code/);
ctx.candidateLimit = 7;
const writesBeforeSeven = ctx.writeCount;
const sevenValid = await ctx.runForUser('fixture-user', 'manual');
assert.equal(sevenValid.status, 201);
assert.equal(sevenValid.body.report.count, 7, 'seven valid problems save a set');
assert.equal(ctx.writeCount, writesBeforeSeven + 1, 'seven valid problems save one week');
ctx.candidateLimit = 4;
ctx.selectLimit = 3;
const writesBeforeBelowFloor = ctx.writeCount;
const belowFloor = await ctx.runForUser('fixture-user', 'manual');
assert.equal(belowFloor.status, 502);
assert.equal(belowFloor.body.outcome, 'floor_failure');
assert.match(belowFloor.body.error, /4 valid problems/);
assert.equal(ctx.writeCount, writesBeforeBelowFloor, 'below-floor run saves no week');
assert.ok(['candidates', 'scoring', 'options', 'support', 'select'].every((stage) => ctx.diagRows.some((row) => row.stage === stage && row.runExecutionId === belowFloor.body.executionId)), 'every stage plus selection evidence is stored');
assert.ok(ctx.diagRows.some((row) => row.outcome === 'floor_failure' && row.runExecutionId === belowFloor.body.executionId));
ctx.selectLimit = null;
const client = await readFile(new URL('../../public/app.js', import.meta.url), 'utf8');
assert.match(client, /A set needs 4/);
ctx.candidateLimit = 12;
const stagedCallsBeforeTriggers = ctx.runCallCount;
const scheduled = await ctx.runForUser('fixture-user', 'scheduled');
const manual = await ctx.runForUser('fixture-user', 'manual');
assert.equal(scheduled.body.report.count, 12);
assert.equal(manual.body.report.count, 12);
assert.equal(ctx.runCallCount - stagedCallsBeforeTriggers, 16, 'each trigger enters four B batches, three D batches, and E');
for (const trigger of ['scheduled', 'manual']) {
  assert.ok(['candidates', 'scoring', 'options', 'support'].every((stage) => ctx.diagRows.some((row) => row.trigger === trigger && row.stage === stage)), `${trigger} trigger reaches each staged stage`);
}
assert.equal((await readFile(new URL('../../src/server.js', import.meta.url), 'utf8')).match(/runForUser\(row\.user_id, 'scheduled'\)/g)?.length, 1);
assert.equal(manualRoutes.match(/runForUser\(req\.userId, 'manual', userSeed, executionId\)/g)?.length, 1);
assert.match((await readFile(new URL('../../src/server.js', import.meta.url), 'utf8')), /async function runDueUsers[\s\S]*?runForUser\(row\.user_id, 'scheduled'\)/);
assert.match(manualRoutes, /app\.post\('\/api\/run'[\s\S]*?runForUser\(req\.userId, 'manual', userSeed, executionId\)/);
ctx.hasNoProfileText = () => false;
const callsBeforePrivacyBlock = ctx.searchCount;
const blockedRun = await ctx.runForUser('fixture-user', 'manual');
assert.equal(blockedRun.status, 500);
assert.equal(ctx.searchCount, callsBeforePrivacyBlock, 'privacy failure stops before the first search request');
ctx.hasNoProfileText = () => true;
ctx.failStageBParse = true;
const savedBeforeStageBExhaustion = ctx.writeCount;
const stageBExhausted = await ctx.runForUser('fixture-user', 'manual');
assert.equal(stageBExhausted.status, 500);
assert.equal(ctx.writeCount, savedBeforeStageBExhaustion, 'Stage B exhaustion saves no set');
assert.ok(ctx.diagRows.some((row) => row.runExecutionId === stageBExhausted.body.executionId && row.errorCode === 'STAGE_B_PARSE_EXHAUSTED'));
ctx.failStageBParse = false;

ctx.failStageDBatches = true;
const savedBeforeCoverageFailure = ctx.writeCount;
const coverageRun = await ctx.runForUser('fixture-user', 'manual');
assert.equal(coverageRun.status, 201, 'one failed Stage D batch does not fail the run');
assert.equal(coverageRun.body.report.count, 8, 'passing batches save eight complete cards');
assert.equal(coverageRun.body.report.state, 'partial');
assert.ok(coverageRun.body.report.problems.every((problem) => problem.options.length === 3 && problem.firstMove));
assert.equal(coverageRun.body.counts.dropCounts.stage_d_parse, 4, 'the failed batch candidates are counted');
assert.equal(ctx.writeCount, savedBeforeCoverageFailure + 1, 'the partial set is saved');
const failedBatchRows = ctx.diagRows.filter((row) => row.runExecutionId === coverageRun.body.executionId && row.stage === 'options' && row.outcome === 'invalid_json');
assert.equal(failedBatchRows.length, 2, 'both bounded attempts are diagnosed');
assert.ok(failedBatchRows.every((row) => row.trigger === 'manual' && row.dropCounts.stage_d_parse === 4));
console.log('D1 PASS: failed coverage batch retries twice; eight passing cards save as a partial set with four stage_d_parse drops.');

ctx.failStageDBatches = 'all';
const savedBeforeExhaustion = ctx.writeCount;
const exhaustedRun = await ctx.runForUser('fixture-user', 'manual');
assert.equal(exhaustedRun.status, 500);
assert.equal(exhaustedRun.body.outcome, 'request_failure');
assert.equal(ctx.writeCount, savedBeforeExhaustion, 'no set saves when every batch fails');
assert.ok(ctx.diagRows.some((row) => row.runExecutionId === exhaustedRun.body.executionId && row.stage === 'options' && row.errorCode === 'STAGE_D_PARSE_EXHAUSTED'));
console.log('D2 PASS: every Stage D batch fails; no set saves and STAGE_D_PARSE_EXHAUSTED is recorded.');
for (const stage of ['candidates', 'scoring', 'options']) {
  assert.ok(ctx.diagRows.some((row) => row.runExecutionId === exhaustedRun.body.executionId && row.trigger === 'manual' && row.stage === stage), `manual failed run records ${stage}`);
}
assert.ok(ctx.diagRows.some((row) => row.runExecutionId === exhaustedRun.body.executionId && row.trigger === 'manual' && row.errorCode?.startsWith('STAGE_D_PARSE_')));
console.log('D3 PASS: manual run writes stage rows and a failure row with trigger_kind manual.');
ctx.manualLockAcquired = false;
const searchesBeforeConcurrentStart = ctx.searchCount;
const concurrent = await ctx.runForUser('fixture-user', 'manual');
assert.equal(concurrent.status, 409);
assert.match(concurrent.body.error, /already in progress/);
assert.equal(ctx.searchCount, searchesBeforeConcurrentStart, 'a rejected second execution starts no searches');
assert.ok(ctx.diagRows.some((row) => row.errorCode === 'MANUAL_RUN_IN_FLIGHT' && row.runExecutionId === concurrent.body.executionId));
console.log('A4 EXERCISED: database lock refusal records the second manual execution and starts no pipeline search.');
console.log('runForUser wiring proof passed: manual and scheduled triggers share the staged pipeline and diagnostics writer.');
