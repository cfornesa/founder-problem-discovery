import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const fixture = JSON.parse(await readFile(new URL('../../tests/phase4-01/fixtures/cards.json', import.meta.url), 'utf8'));
const [server, schema] = await Promise.all([
  readFile(new URL('../../src/server.js', import.meta.url), 'utf8'),
  readFile(new URL('../../src/db-schema.js', import.meta.url), 'utf8'),
]);
const qualityStart = server.indexOf('const qualityStopWords');
const validatorStart = server.indexOf('async function validateProblems', qualityStart);
const validatorEnd = server.indexOf('\nconst problemShapeStopWords', validatorStart);
const context = {
  dayMs: 86400000, laneNames: ['Novel', 'Interest', 'Project'],
  optionIntents: ['career', 'learning', 'fun', 'community'],
  problemIntents: ['career', 'learning', 'fun', 'community', 'Personal change'],
  optionToolRelations: ['yours_expert', 'yours_known', 'yours_to_learn', 'adjacent', 'new'],
  toolNameKey: (name) => String(name || '').toLowerCase().trim(),
  snapshotToolKey: (name) => String(name || '').toLowerCase().replace(/\s*[—–-]\s*(expert|understands|wants to learn|want_to_learn)$/i, '').trim(),
  factLabel: (index) => String.fromCharCode(65 + index),
  cleanLines: (value) => Array.isArray(value) ? value : [],
  validProblemShape: (who, statement) => context.passesProblemGate({ whoHasIt: who, statement }),
  validFirstMove: () => true,
  validDirection: () => true,
  callForUser: async () => ({ value: { supported: true }, costUsd: 0 }),
};
vm.runInNewContext(`${server.slice(qualityStart, validatorEnd)}\nglobalThis.validateProblems=validateProblems; globalThis.quality={passesProblemGate,passesFirstMoveGate,passesGateFact,passesShapeGate,emptyQualityDrops};`, context);
context.passesProblemGate = context.quality.passesProblemGate;
const article = { title: 'Clinic intake staff face repeated form entry', publisher: 'Local Health News', date: new Date().toISOString(), publishedAt: new Date().toISOString(), query: 'clinic intake', geography: 'United States', link: 'https://example.test/clinic-intake' };
const profile = { ...fixture.profile, facts: [...fixture.profile.facts] };
const tools = [{ name: 'Interviewing', level: 'understands' }, { name: 'Spreadsheets', level: 'expert' }];
const candidate = (overrides = {}) => ({
  title: 'Repeated clinic intake forms', whoHasIt: fixture.clean.whoHasIt, statement: fixture.clean.statement,
  direction: 'Compare intake forms to find fields that staff enter more than once.',
  firstMoveAction: fixture.clean.firstMove, firstMoveTarget: 'three clinic intake staff', firstMoveMinutes: 45,
  sourceIndex: 0, lane: 'Novel', geography: 'United States', factRefs: ['A', 'B'], tags: ['health'], intent: 'career', type: 'Digital', scale: 'work', durability: 3,
  options: [
    { role: 'strong', text: 'Offer a manual test service for clinic intake staff', differenceLabel: 'fast', mechanismTag: 'service', audienceTag: 'clinics', intent: 'career', type: 'Digital', scale: 'work', tools: [{ name: 'Interviewing', relation: 'yours_known' }] },
    { role: 'unusual', text: 'Teach clinic staff to map repeated intake fields', differenceLabel: 'simple', mechanismTag: 'teaching', audienceTag: 'clinics', intent: 'learning', type: 'In-person', scale: 'community', tools: [{ name: 'Interviewing', relation: 'yours_known' }] },
    { role: 'wild', text: 'Run a manual survey about repeated intake forms', differenceLabel: 'wide', mechanismTag: 'survey', audienceTag: 'clinics', intent: 'community', type: 'Physical', scale: 'habits', tools: [{ name: 'UnlistedTool', relation: 'new' }] },
  ], ...overrides,
});
const inputs = [candidate(), candidate({ factRefs: ['Z', 'Y'] }), candidate({ geography: 'Apia' })];
const validated = await context.validateProblems('fixture-user', inputs, [article], profile, [{ query: 'United States', label: 'national' }], tools);
const optionRows = validated.candidateDiagnostics[0].optionDetails;
assert.deepEqual(JSON.parse(JSON.stringify(optionRows[0])), { role: 'strong', tools: [{ name: 'Interviewing', relation: 'held', returnedRelation: 'yours_known', matchedSnapshot: { name: 'Interviewing', level: 'understands' } }], shapeLabel: 'service', matchedProfilePattern: 'manual, interview, survey, research, or test', toolValidity: true, profileSupportedShape: true, shapePass: true, differenceLabel: 'fast', mechanismTag: 'service', audienceTag: 'clinics', returnedType: 'Digital', returnedScale: 'work' });
assert.equal(optionRows[2].tools[0].relation, 'none');
assert.equal(optionRows[2].shapePass, true);
assert.equal(validated.problems.length, 1, 'unknown tool citation does not fail candidate access');
assert.equal(Object.hasOwn(validated.drops, 'bad_option_tool_access'), false);
assert.equal(optionRows.length, 3);
assert.match(schema, /option_details jsonb/);
console.log('P1 PASS: each option row records cited tool names, held/none relation, shape label, and per-option shape verdict.');

const geographyRow = validated.candidateDiagnostics.find((row) => row.candidateIndex === 2);
assert.deepEqual([geographyRow.candidateGeography, geographyRow.articleGeography], ['Apia', 'United States']);
assert.ok(geographyRow.failedChecks.includes('bad_geography'));
console.log('P2 PASS: bad_geography row stores both strings compared by validation.');

const writeStart = server.indexOf('async function writeRunDiagnostic');
const writeEnd = server.indexOf('\nasync function runForUser', writeStart);
const writerContext = { console: { warn: (message) => writerContext.warnings.push(message) }, warnings: [], crypto: { randomUUID: () => 'row-id' } };
vm.runInNewContext(`${server.slice(writeStart, writeEnd)}\nglobalThis.writeRunDiagnostic=writeRunDiagnostic; globalThis.writeRunCandidateDiagnostics=writeRunCandidateDiagnostics;`, writerContext);
const toolSnapshot = tools.map(({ name, level }) => ({ name, level }));
const runRows = [];
await writerContext.writeRunDiagnostic({ async query(sql, values) { runRows.push({ sql, values }); } }, {
  id: 'run-row', userId: 'fixture-user', runExecutionId: 'fixture-run', trigger: 'manual', attempt: 1,
  articles: 1, candidates: 3, valid: validated.problems.length, dropCounts: {}, outcome: 'valid_problem_floor', toolSnapshot,
});
assert.deepEqual(JSON.parse(runRows[0].values[15]), toolSnapshot);
assert.match(schema, /tool_snapshot jsonb/);
console.log('P3 PASS: attempt row stores profile tool names and levels from validation input.');

const checkNames = [...Object.keys(validated.drops), ...Object.keys(validated.qualityDrops)];
for (const name of checkNames) {
  const aggregateCount = validated.drops[name] ?? validated.qualityDrops[name];
  const rowCount = validated.candidateDiagnostics.filter((row) => row.failedChecks.includes(name)).length;
  assert.equal(aggregateCount, rowCount, `for every check name, aggregate count = row count (${name})`);
}
assert.ok(validated.candidateDiagnostics.some((row) => row.failedChecks.includes('g3')));
assert.ok(validated.candidateDiagnostics.some((row) => !row.failedChecks.includes('g3')));
console.log('P4 PASS: for every check name, aggregate count = row count, with fact-gate pass and fail candidates.');

const stored = [];
const writerInput = validated.candidateDiagnostics.map((row) => ({ ...row, runExecutionId: 'fixture-run', attempt: 1 }));
await writerContext.writeRunCandidateDiagnostics({ async query(sql, values) { stored.push(values); } }, writerInput);
assert.equal(JSON.parse(stored[2][9])[0].role, 'strong');
assert.equal(stored[2][10], 'Apia');
assert.equal(stored[2][11], 'United States');
writerContext.warnings.length = 0;
await writerContext.writeRunCandidateDiagnostics({ async query() { throw new Error('evidence store unavailable'); } }, writerInput);
assert.deepEqual(writerContext.warnings, ['Run candidate diagnostic write failed.']);
const outcomeRows = [];
await writerContext.writeRunDiagnostic({ async query(sql, values) { outcomeRows.push({ sql, values }); } }, {
  id: 'after-evidence-error', userId: 'fixture-user', runExecutionId: 'fixture-run', trigger: 'manual', attempt: 1,
  articles: 1, candidates: 3, valid: validated.problems.length, dropCounts: {}, outcome: 'valid_problem_floor', toolSnapshot,
});
assert.equal(outcomeRows[0].values[9], 'valid_problem_floor');
console.log('P5 PASS: forced evidence-write failure is contained; the fixture run keeps its normal outcome.');

assert.deepEqual(JSON.parse(JSON.stringify(validated.candidateDiagnostics.map(({ failedChecks }) => failedChecks))), [[], ['bad_fact_references', 'g3'], ['bad_geography']]);
console.log('P6 PASS: F2a fixture failed-check verdicts remain unchanged.');
