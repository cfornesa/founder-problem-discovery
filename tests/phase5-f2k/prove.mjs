import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';

const server = await readFile(new URL('../../src/server.js', import.meta.url), 'utf8');
const schema = await readFile(new URL('../../src/db-schema.js', import.meta.url), 'utf8');
const base = execFileSync('git', ['show', 'origin/main:src/server.js'], { encoding: 'utf8' });
const helperStart = server.indexOf('function universalToolKey');
const helperEnd = server.indexOf('// The search function', helperStart);
const placeStart = server.indexOf('function sameAdministrativePlace');
const placeEnd = server.indexOf('\n\n// The search function', placeStart);
const qualityStart = server.indexOf('const qualityStopWords');
const validatorEnd = server.indexOf('\nconst problemShapeStopWords', qualityStart);
const contextBase = {
  universalTools: ['paper', 'pen', 'notebook', 'phone calls', 'SMS', 'WhatsApp', 'radio', 'email'],
  dayMs: 86400000, laneNames: ['Novel', 'Interest', 'Project'],
  optionIntents: ['career', 'learning', 'fun', 'community'],
  problemIntents: ['career', 'learning', 'fun', 'community', 'Personal change'],
  optionToolRelations: ['yours_expert', 'yours_known', 'yours_to_learn', 'adjacent', 'new'],
  toolNameKey: (value) => String(value || '').toLowerCase().trim(),
  snapshotToolKey: (value) => String(value || '').toLowerCase().trim(),
  factLabel: (index) => String.fromCharCode(65 + index),
  cleanLines: (value) => Array.isArray(value) ? value : [],
  validProblemShape: () => true, validFirstMove: () => true, validDirection: () => true,
  callForUser: async () => ({ value: { supported: true }, costUsd: 0 }),
};
function makeValidator(source = server, callForUser = contextBase.callForUser) {
  const context = { ...contextBase, callForUser };
  const helperStartForSource = source.indexOf('function universalToolKey');
  const helperEndForSource = source.indexOf('// The search function', helperStartForSource);
  const placeStartForSource = source.indexOf('function sameAdministrativePlace');
  const placeEndForSource = source.indexOf('\n\n// The search function', placeStartForSource);
  const qualityStartForSource = source.indexOf('const qualityStopWords');
  const validatorEndForSource = source.indexOf('\nconst problemShapeStopWords', qualityStartForSource);
  vm.runInNewContext(`${source.slice(helperStartForSource, helperEndForSource)}\n${source.slice(placeStartForSource, placeEndForSource)}\n${source.slice(qualityStartForSource, validatorEndForSource)}\nglobalThis.validateProblems=validateProblems; globalThis.instructions=composeGenerationGateInstructions();`, context);
  return context;
}

const article = { title: 'Clinic intake forms', publisher: 'Fixture publisher', date: new Date().toISOString(), publishedAt: new Date().toISOString(), query: 'Samoa', geography: 'Samoa', link: 'https://fixture.test/source' };
const profile = { facts: ['I serve small clinics.', 'I know the local market well.'], skills: [], projects: [], interests: [], geography: { city: 'Apia', region: 'Upolu', country: 'Samoa' } };
const held = [{ name: 'Interviewing', level: 'understands' }];
const candidate = (overrides = {}) => ({
  title: 'Clinic intake forms', whoHasIt: 'Clinic intake teams',
  statement: 'Clinic intake teams cannot reconcile repeat forms, so a shared review cuts duplicate entry.',
  direction: 'Compare repeat fields and offer a shared review.',
  firstMoveAction: 'Test three forms, record repeat fields, and state a stop rule: stop if none repeat.',
  firstMoveTarget: 'three clinic staff', firstMoveMinutes: 45, sourceIndex: 0, lane: 'Novel', geography: 'Apia, Samoa',
  factRefs: ['A', 'B'], tags: ['clinic'], intent: 'career', type: 'Digital', scale: 'work', durability: 3,
  options: [
    { role: 'strong', text: 'Offer a service to clinic staff', differenceLabel: 'fast', mechanismTag: 'service', audienceTag: 'clinics', intent: 'career', type: 'Digital', scale: 'work', tools: [{ name: 'Interviewing', relation: 'yours_known' }] },
    { role: 'unusual', text: 'Teach clinic staff to map intake forms', differenceLabel: 'simple', mechanismTag: 'teaching', audienceTag: 'clinics', intent: 'learning', type: 'In-person', scale: 'community', tools: [{ name: 'Interviewing', relation: 'yours_known' }] },
    { role: 'wild', text: 'Build a paper form guide for clinic staff', differenceLabel: 'wide', mechanismTag: 'guide', audienceTag: 'clinics', intent: 'community', type: 'Physical', scale: 'habits', tools: [{ name: 'paper', relation: 'yours_known' }] },
  ], ...overrides,
});
const geographyOptions = [{ query: 'Samoa', label: 'national' }, { query: 'global', label: 'global' }];
const run = (ctx, value, sources = [article]) => ctx.validateProblems('fixture-user', [value], sources, profile, geographyOptions, held);

// P1: evidence is attached only after local gates and records both judge outcomes.
const calls = [];
const current = makeValidator(server, async (_user, _purpose, _prompt, body) => {
  calls.push(JSON.parse(body));
  return { value: calls.length === 1 ? { supported: false, reason: 'The source does not name the same people.' } : { supported: true }, costUsd: 0.00001 };
});
const rejected = await run(current, candidate());
const accepted = await run(current, candidate({ firstMoveAction: 'Call three clinic staff; record each answer and state a stop rule: stop if none repeat.' }));
const localFailure = await run(current, candidate({ firstMoveAction: 'Build a page for clinic staff' }));
const instrumentFailures = [];
for (const [label, forcedError] of [
  ['429', Object.assign(new Error('forced 429'), { status: 429, httpStatus: 429, code: 'PROVIDER_HTTP_ERROR' })],
  ['timeout', Object.assign(new Error('forced timeout'), { name: 'TimeoutError', code: 'ETIMEDOUT' })],
]) {
  const result = await run(makeValidator(server, async () => { throw forcedError; }), candidate());
  assert.equal(result.problems.length, 1, `${label}: instrument failure does not become a quality drop`);
  assert.equal(result.candidateDiagnostics[0].judgeStatus, 'instrument_error');
  assert.equal(result.candidateDiagnostics[0].judgeReason, '');
  assert.equal(result.candidateDiagnostics[0].failedChecks.includes('g2'), false);
  assert.equal(Object.hasOwn(result.candidateDiagnostics[0].g2Evidence.outcome, 'supported'), false);
  assert.doesNotMatch(JSON.stringify(result.candidateDiagnostics[0].g2Evidence), /supported:false|forced 429|forced timeout|ETIMEDOUT|PROVIDER_HTTP_ERROR/);
  instrumentFailures.push(result.candidateDiagnostics[0]);
}
assert.deepEqual(JSON.parse(JSON.stringify(rejected.candidateDiagnostics[0].g2Evidence)), {
  inputs: { whoHasIt: candidate().whoHasIt, statement: candidate().statement, sources: [{ title: article.title, publisher: article.publisher, date: article.date }] },
  outcome: { supported: false, reason: 'The source does not name the same people.' },
});
assert.deepEqual(calls[0], JSON.parse(JSON.stringify(rejected.candidateDiagnostics[0].g2Evidence.inputs)));
assert.equal(accepted.candidateDiagnostics[0].g2Evidence.outcome.supported, true);
assert.equal(accepted.drops.bad_first_move, 0);
assert.equal(accepted.candidateDiagnostics[0].judgeStatus, 'ok');
assert.equal(accepted.candidateDiagnostics[0].g2Evidence.outcome.supported, true);
assert.match(accepted.candidateDiagnostics[0].judgeReason, /source supports/i);
assert.equal(accepted.candidateDiagnostics[0].g2Evidence.outcome.reason, accepted.candidateDiagnostics[0].judgeReason);
assert.equal(localFailure.candidateDiagnostics[0].g2Evidence, undefined);
assert.equal(calls.length, 2);
const writerStart = server.indexOf('async function writeRunCandidateDiagnostics');
const writerEnd = server.indexOf('\nasync function runForUser', writerStart);
const writerContext = { crypto: { randomUUID: () => 'fixture-id' }, console: { warn() {} } };
vm.runInNewContext(`${server.slice(writerStart, writerEnd)}\nglobalThis.writeRows=writeRunCandidateDiagnostics;`, writerContext);
const inserted = [];
await writerContext.writeRows({ async query(sql, values) { inserted.push({ sql, values }); } }, [
  ...rejected.candidateDiagnostics, ...accepted.candidateDiagnostics, ...localFailure.candidateDiagnostics, ...instrumentFailures,
].map((record) => ({ ...record, runExecutionId: 'fixture-run', attempt: 1 })));
assert.equal(inserted.length, 5);
assert.deepEqual(JSON.parse(inserted[0].values[15]), JSON.parse(JSON.stringify(rejected.candidateDiagnostics[0].g2Evidence)));
assert.deepEqual(JSON.parse(inserted[1].values[15]), JSON.parse(JSON.stringify(accepted.candidateDiagnostics[0].g2Evidence)));
assert.equal(inserted[2].values[15], null);
for (const row of inserted.slice(3)) {
  assert.equal(row.values[16], 'instrument_error');
  assert.equal(row.values[17], '');
  assert.doesNotMatch(JSON.stringify(row.values), /supported:false|provider reply|API.?KEY/i);
}
assert.match(inserted[0].sql, /g2_evidence/);
writerContext.console.warn = () => {};
await assert.doesNotReject(() => writerContext.writeRows({ async query() { throw new Error('evidence write fixture failure'); } }, rejected.candidateDiagnostics));
assert.match(schema, /ALTER TABLE run_candidate_diagnostics ADD COLUMN IF NOT EXISTS g2_evidence jsonb/);
console.log('P1 PASS: forced 429 and timeout are stored as unjudged instrument errors without g2 failure verdicts; normal verdicts store reasons; local failures stay not_run.');

// P2: call is an accepted test word; the code gate keeps the 1–119 bound.
const gateStart = server.indexOf('const qualityStopWords');
const gateEnd = server.indexOf('\nfunction passesGateFact', gateStart);
const gateContext = {};
vm.runInNewContext(`${server.slice(gateStart, gateEnd)}\nglobalThis.passesFirstMoveGate=passesFirstMoveGate;`, gateContext);
const callAction = 'Call three clinic staff; record each answer and state a stop rule: stop if none repeat.';
assert.equal(gateContext.passesFirstMoveGate(callAction, 'three clinic staff', 119), true);
assert.equal(gateContext.passesFirstMoveGate(callAction, 'three clinic staff', 120), false);
const minuteValidator = makeValidator(server, async () => ({ value: { supported: true }, costUsd: 0 }));
assert.equal((await run(minuteValidator, candidate({ firstMoveAction: callAction, firstMoveMinutes: 119 }))).drops.bad_first_move, 0);
assert.equal((await run(minuteValidator, candidate({ firstMoveAction: callAction, firstMoveMinutes: 120 }))).drops.bad_first_move, 1);
const firstInstruction = current.instructions.firstMoveInstruction;
assert.match(firstInstruction, /integer from 1 to 119 minutes/);
const repairStart = server.indexOf('const firstMoveRepair = ');
const repair = server.slice(repairStart, server.indexOf('\n', repairStart));
assert.match(repair, /integer from 1 to 119 minutes/);
assert.ok(server.slice(server.indexOf('const system ='), server.indexOf('const userPayload =')).includes('${firstMoveInstruction}'));
console.log('P2 PASS: Call and 119 minutes pass; 120 minutes fails; composed first and repair instructions say integer from 1 to 119 minutes.');

// P3: global matches every candidate; administrative separation remains.
const samePlaceContext = {};
vm.runInNewContext(`${server.slice(placeStart, placeEnd)}\nglobalThis.samePlace=sameAdministrativePlace;`, samePlaceContext);
assert.equal(samePlaceContext.samePlace('Jakarta', 'global', profile), true);
assert.equal(samePlaceContext.samePlace('Apia, Samoa', 'Fiji', profile), false);
assert.equal(samePlaceContext.samePlace('Apia, Samoa', 'Samoa', profile), true);
const globalArticle = { ...article, query: 'global', geography: 'global' };
const globalResult = await run(makeValidator(), candidate({ geography: 'Jakarta' }), [globalArticle]);
assert.equal(globalResult.drops.bad_geography, 0);
console.log('P3 PASS: Jakarta/global passes; Apia/Fiji fails; matching Samoa passes; F2d/F2e fixtures are included in P4.');

// P4: same non-geography inputs and stubbed g2 responses keep base outcomes.
for (const response of [{ supported: true }, { supported: false }]) {
  const stub = async () => ({ value: response, costUsd: 0 });
  const baseValidator = makeValidator(base, stub);
  const currentValidator = makeValidator(server, stub);
  const baseResult = await run(baseValidator, candidate());
  const currentResult = await run(currentValidator, candidate());
  assert.deepEqual(JSON.parse(JSON.stringify(currentResult.drops)), JSON.parse(JSON.stringify(baseResult.drops)));
  assert.deepEqual(JSON.parse(JSON.stringify(currentResult.qualityDrops)), JSON.parse(JSON.stringify(baseResult.qualityDrops)));
  assert.deepEqual(JSON.parse(JSON.stringify(currentResult.problems)), JSON.parse(JSON.stringify(baseResult.problems)));
  assert.deepEqual(JSON.parse(JSON.stringify(currentResult.candidateDiagnostics.map((row) => row.failedChecks))), JSON.parse(JSON.stringify(baseResult.candidateDiagnostics.map((row) => row.failedChecks))));
  assert.equal(currentResult.checkCalls, baseResult.checkCalls);
  for (const name of [...Object.keys(currentResult.drops), ...Object.keys(currentResult.qualityDrops)]) {
    const total = currentResult.drops[name] ?? currentResult.qualityDrops[name];
    assert.equal(total, currentResult.candidateDiagnostics.filter((row) => row.failedChecks.includes(name)).length, name);
  }
}
execFileSync(process.execPath, ['tests/phase5-f2i/prove.mjs'], { stdio: 'inherit' });
console.log('P4 PASS: identical non-global fixtures and identical g2 stubs match origin/main candidate checks and aggregates; evidence is excluded from comparison. F2i and its chained suites pass.');
