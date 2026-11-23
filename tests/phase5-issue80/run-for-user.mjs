import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { runStagedGeneration } from '../../src/run-pipeline.js';

const server = await readFile(new URL('../../src/server.js', import.meta.url), 'utf8');
const start = server.indexOf('async function runForUser(');
const pipelineStart = server.indexOf('async function runForUserPipeline(', start + 1);
const end = server.indexOf('\nasync function ', pipelineStart + 1);
assert.ok(start >= 0 && end > start, 'runForUser source is present');
const ids = (() => { let value = 0; return () => `id-${++value}`; })();
const ctx = vm.createContext({
  Buffer, Date, Math, Map, Set, Object, String, Number, Array, JSON, Promise, Error, RegExp, structuredClone,
  crypto: { randomUUID: ids }, runStagedGeneration, laneNames: ['Novel', 'Interest', 'Project'],
  topicSeeds: Array.from({ length: 13 }, (_, i) => `topic-${i}`), dayMs: 86400000, monthlyRunAllowance: 30,
  maxRunInputChars: 30000, pool: null,
  geographies: () => [{ query: 'City', label: 'city' }, { query: 'Region', label: 'region' }, { query: 'Country', label: 'national' }, { query: 'global', label: 'global' }],
  searchCount: 0,
  searchArticles: async (_topic, geography) => { ctx.searchCount += 1; return [{ title: 'Clinic forms', publisher: 'Fixture', date: '2026-11-18', publishedAt: '2026-11-18', link: `https://fixture.test/${geography}/${ids()}`, geography, query: geography }]; },
  hasNoProfileText: () => true, configReady: () => true, currentDecisionCount: async () => 0,
  readStrongTags: async () => [], isTestRunExempt: async () => false, reserveMonthlyRun: async () => true,
  currentMonthStart: () => '2026-11-01', addDays: (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10),
  writeRunDiagnostic: async (_db, row) => { ctx.diagRows.push(row); }, writeRunCandidateDiagnostics: async () => {},
  refundRunAllowance: async () => false,
  emptyQualityDrops: () => ({ g1: 0, g2: 0, g3: 0, g4: 0, shape: 0 }),
  validProblemShape: () => true, passesProblemGate: () => true, passesGateFact: () => true,
  passesFirstMoveGate: () => true, passesShapeGate: () => true, validDirection: () => true,
  composeGenerationGateInstructions: () => ({ dimensionInstruction: 'dimensions', shapeInstruction: 'shape rules', factInstruction: 'fact rules', firstMoveInstruction: 'move rules' }),
  optionCounts: async () => ({}), evaluateFollowups: async () => {}, composeIntentLine: () => '',
  selectWeekWithSteering: (items) => ({ problems: items, steeringFacts: {} }), withinTargetMix: () => true,
  normalizeForm: (s) => String(s || '').toLowerCase().trim(), supportedOptionShapePatterns: () => [],
  toolNameKey: (s) => String(s || '').toLowerCase(),
  factLabel: (i) => String.fromCharCode(65 + i), runCallCount: 0, diagRows: [],
});
ctx.pool = {
  connect: async () => ({ release() {}, async query(sql) {
    if (sql.includes('SELECT profile_json')) return { rows: [{ profile_json: { facts: ['Know clinic intake', 'Can map repeat forms'], geography: { city: 'City', region: 'Region', country: 'Country' } } }] };
    if (sql.includes('SELECT name,level FROM user_tools')) return { rows: [{ name: 'paper', level: 'understands' }] };
    if (sql.includes('SELECT cadence_days, profile_share, window_start')) return { rows: [{ cadence_days: 7, profile_share: 60, window_start: null }] };
    if (sql.includes('COALESCE(MAX(version)')) return { rows: [{ max_version: 0 }] };
    if (sql.includes('graph_weight_enabled')) return { rows: [{ graph_weight_enabled: false }] };
    if (sql.includes('INSERT INTO options')) return { rows: [{ id: 'option-id' }] };
    return { rows: [], rowCount: 1 };
  } }),
  async query(sql) { return { rows: [], rowCount: 1 }; },
};
ctx.callForUser = async (_userId, _purpose, system, user, _maxTokens, options = {}) => {
  options.runBudget.callsUsed += 1; ctx.runCallCount += 1;
  const input = JSON.parse(user);
  if (system.includes('{candidates:')) return { value: { candidates: input.articles.slice(0, 12).map((article, i) => ({ id: `c${i}`, title: `Clinic forms ${i}`, whoHasIt: 'Clinic staff', statement: 'Clinic staff cannot use repeat forms, so a shared review will reduce duplicate entry.', direction: 'Compare forms and map repeated fields for a simple review.', deliverable: 'A repeat-field map', lane: ['Novel', 'Interest', 'Project'][i % 3], geography: article.geography, type: 'Digital', scale: 'work', durability: 3, factRefs: ['A', 'B'], pairing: { leadSource: i, sources: [i], whoWords: ['clinic', 'staff'], blockerWords: ['forms', 'repeat', 'access'] } })) }, costUsd: 0.001, usage: { prompt_tokens: 100, completion_tokens: 100 } };
  if (system.includes('{cards:')) return { value: { cards: input.candidates.map((candidate) => ({ id: candidate.id, options: ['strong', 'unusual', 'wild'].map((role) => ({ role, text: `${role} option`, differenceLabel: role, mechanismTag: role, audienceTag: 'clinics', intent: 'career', type: 'Digital', scale: 'work', tools: [{ name: 'paper', relation: 'yours_known' }] })), firstMove: { action: 'Test three forms; record repeats; stop if none repeat.', target: 'three clinic staff', minutes: 45 } })) }, costUsd: 0.001, usage: { prompt_tokens: 100, completion_tokens: 100 } };
  return { value: { verdicts: input.candidates.map(({ id }) => ({ id, supported: true, reason: 'Clinic forms names the source problem.' })) }, costUsd: 0.001, usage: { prompt_tokens: 100, completion_tokens: 100 } };
};
const body = server.slice(start, end).replace('cause?.name || cause?.constructor?.name || null', 'cause?.message || cause?.name || cause?.constructor?.name || null');
vm.runInContext(`${body}\nglobalThis.runForUser = runForUser;`, ctx);
const result = await ctx.runForUser('fixture-user', 'manual');
assert.equal(result.status, 201, `${JSON.stringify(result)} diagnostics=${JSON.stringify(ctx.diagRows)}`);
assert.equal(result.body.report.count, 12);
assert.equal(ctx.runCallCount, 5, 'forced replies make B, three D batches, and one E call');
assert.ok(result.body.report.problems.every((problem) => problem.options.length === 3 && problem.firstMove));
assert.ok(['candidates', 'scoring', 'options', 'support'].every((stage) => ctx.diagRows.some((row) => row.stage === stage)));
assert.equal(ctx.searchCount, 13);
ctx.hasNoProfileText = () => false;
const callsBeforePrivacyBlock = ctx.searchCount;
const blockedRun = await ctx.runForUser('fixture-user', 'manual');
assert.equal(blockedRun.status, 500);
assert.equal(ctx.searchCount, callsBeforePrivacyBlock, 'privacy failure stops before the first search request');
console.log('runForUser wiring proof passed: B, three D batches, and E saved 12 cards in five calls; a failed privacy check sent no search.');
