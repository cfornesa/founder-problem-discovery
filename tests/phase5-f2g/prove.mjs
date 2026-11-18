import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';

const server = await readFile(new URL('../../src/server.js', import.meta.url), 'utf8');
const base = execFileSync('git', ['show', 'HEAD:src/server.js'], { encoding: 'utf8' });
const helperStart = server.indexOf('function universalToolKey');
const helperEnd = server.indexOf('// The search function', helperStart);
const placeStart = server.indexOf('function sameAdministrativePlace');
const placeEnd = server.indexOf('\n\n// The search function', placeStart);
const common = {
  universalTools: ['paper', 'pen', 'notebook', 'phone calls', 'SMS', 'WhatsApp', 'radio', 'email'],
  dayMs: 86400000, laneNames: ['Novel', 'Interest', 'Project'], optionIntents: ['career', 'learning', 'fun', 'community'],
  problemIntents: ['career', 'learning', 'fun', 'community', 'Personal change'],
  optionToolRelations: ['yours_expert', 'yours_known', 'yours_to_learn', 'adjacent', 'new'],
  toolNameKey: (value) => String(value || '').toLowerCase().trim(), factLabel: (index) => String.fromCharCode(65 + index),
  cleanLines: (value) => Array.isArray(value) ? value : [], validProblemShape: () => true, validFirstMove: () => true,
  validDirection: () => true, callForUser: async () => ({ value: { supported: true }, costUsd: 0 }),
};
function validator(source, extra = {}) {
  const context = { ...common, ...extra };
  const sourceHelperStart = source.indexOf('function universalToolKey');
  const sourceHelperEnd = source.indexOf('// The search function', sourceHelperStart);
  const sourcePlaceStart = source.indexOf('function sameAdministrativePlace');
  const sourcePlaceEnd = source.indexOf('\n\n// The search function', sourcePlaceStart);
  const qualityStart = source.indexOf('const qualityStopWords');
  const validatorEnd = source.indexOf('\nconst problemShapeStopWords', qualityStart);
  vm.runInNewContext(`${source.slice(sourceHelperStart, sourceHelperEnd)}\n${source.slice(sourcePlaceStart, sourcePlaceEnd)}\n${source.slice(qualityStart, validatorEnd)}\nglobalThis.validateProblems=validateProblems; globalThis.instructions=composeGenerationGateInstructions();`, context);
  return context;
}
const current = validator(server);
const patterns = current.optionShapePatterns();
const article = { title: 'Clinic intake forms', publisher: 'Fixture', date: new Date().toISOString(), publishedAt: new Date().toISOString(), query: 'Samoa', geography: 'Samoa', link: 'https://fixture.test/source' };
const profile = { facts: ['I serve small clinics.', 'I know the local market well.'], skills: [], projects: [], interests: [], geography: { city: 'Apia', region: 'Upolu', country: 'Samoa' } };
const held = [{ name: 'Interviewing', level: 'understands' }];
const options = () => [
  { role: 'strong', text: 'Offer a service to clinic staff', differenceLabel: 'fast', mechanismTag: 'service', audienceTag: 'clinics', intent: 'career', type: 'Digital', scale: 'work', tools: [{ name: 'Interviewing', relation: 'yours_known' }] },
  { role: 'unusual', text: 'Teach clinic staff to map intake forms', differenceLabel: 'simple', mechanismTag: 'teaching', audienceTag: 'clinics', intent: 'learning', type: 'In-person', scale: 'community', tools: [{ name: 'Interviewing', relation: 'yours_known' }] },
  { role: 'wild', text: 'Build a paper form guide for clinic staff', differenceLabel: 'wide', mechanismTag: 'guide', audienceTag: 'clinics', intent: 'community', type: 'Physical', scale: 'habits', tools: [{ name: 'paper', relation: 'yours_known' }] },
];
const candidate = (overrides = {}) => ({ title: 'Clinic intake forms', whoHasIt: 'Clinic intake teams', statement: 'Clinic intake teams cannot reconcile repeat forms, so a shared review cuts duplicate entry.', direction: 'Compare repeat fields and offer a shared review.', firstMoveAction: 'Test three forms, record repeat fields, and state a stop rule: stop if none repeat.', firstMoveTarget: 'three clinic staff', firstMoveMinutes: 45, sourceIndex: 0, lane: 'Novel', geography: 'Apia, Samoa', factRefs: ['A', 'B'], tags: ['clinic'], intent: 'career', type: 'Digital', scale: 'work', durability: 3, options: options(), ...overrides });
const run = (ctx, entry, factProfile = profile) => ctx.validateProblems('fixture', [entry], [article], factProfile, [{ query: 'Samoa', label: 'national' }], held);

// P1: assert the actual generated prompt examples against the real fixture validators.
const subsetProfile = { ...profile, facts: ['I serve small clinics.', 'I teach clinic teams.'] };
const profileContext = validator(server);
const supported = profileContext.supportedOptionShapePatterns(subsetProfile);
const instructions = profileContext.composeGenerationGateInstructions(supported);
const firstContext = { first: `${instructions.dimensionInstruction} ${instructions.shapeInstruction} ${instructions.factInstruction} ${instructions.firstMoveInstruction}` };
const repairStart = server.indexOf('        const shapeRepair = `');
const repairEnd = server.indexOf('\n        const firstMoveRepair', repairStart);
const repairContext = { previous: { drops: {}, qualityDrops: {} }, universalTools: common.universalTools, ...instructions, factInstruction: `${instructions.factInstruction} ${instructions.firstMoveInstruction}` };
vm.runInNewContext(`${server.slice(repairStart, repairEnd)}\nglobalThis.repair=shapeRepair;`, repairContext);
for (const prompt of [firstContext.first, repairContext.repair]) {
  assert.ok(prompt.includes(instructions.dimensionInstruction));
  assert.ok(prompt.includes('Example problem object:'));
  assert.ok(prompt.includes('Example option tools array:'));
}
const good = await run(current, candidate());
assert.equal(good.drops.bad_card_dimensions, 0);
assert.equal(good.drops.bad_option_tools, 0);
assert.equal(good.candidateDiagnostics[0].failedChecks.includes('shape'), false);
console.log('P1 PASS: first and repair prompts contain both worked examples; the example problem and tools values pass the real dimension, tool citation, and shape fixture checks.');

// P2: raw problem and tool relation forms survive; valid forms retain their current JSON values.
const scaleList = await run(current, candidate({ scale: ['work'] }));
assert.deepEqual(JSON.parse(JSON.stringify(scaleList.candidateDiagnostics[0].dimensionDetails.problem.scale)), ['work']);
const badRelationCandidate = candidate();
badRelationCandidate.options[0].tools = [{ name: 'Interviewing', relation: 'not_a_code' }];
const relationResult = await run(current, badRelationCandidate);
assert.equal(relationResult.candidateDiagnostics[0].optionDetails[0].tools[0].returnedRelation, 'not_a_code');
assert.equal(relationResult.drops.bad_option_tools, 0);
assert.equal(relationResult.problems.length, 1, 'claimed relation code does not gate');
assert.equal(good.candidateDiagnostics[0].dimensionDetails.problem.scale, 'work');
assert.equal(good.candidateDiagnostics[0].optionDetails[0].tools[0].returnedRelation, 'yours_known');
console.log('P2 PASS: list scale and off-list relation are retained in raw details; accepted values remain stored as before.');

// P3: exercise the actual search retry closure and logger in a fixture.
const searchStart = server.indexOf('    const searchTask = async ({ topic, geography }) => {');
const searchEnd = server.indexOf('\n    const articleLists', searchStart);
async function searchFixture(mode) {
  const lines = [];
  const context = {
    runExecutionId: 'fixture-execution-42',
    searchArticles: async () => { if (mode === 'success') return [{ title: 'ok' }]; const error = new TypeError('query=PRIVATE https://private.test KEY'); error.status = 503; throw error; },
    logSearchFailure: (id, attempt, error) => { const start = server.indexOf('function logSearchFailure'); const end = server.indexOf('\nfunction ', start + 10); const local = { error, console: { error: (line) => lines.push(line) } }; vm.runInNewContext(`${server.slice(start, end)}\nlogSearchFailure(${JSON.stringify(id)}, ${JSON.stringify(attempt)}, error);`, local); },
    setTimeout: (resolve) => resolve(), console: { error: (line) => lines.push(line) },
  };
  vm.runInNewContext(`let failedQueries = 0;\n${server.slice(searchStart, searchEnd)}\nglobalThis.task=searchTask; globalThis.failCount=()=>failedQueries;`, context);
  const result = await context.task({ topic: 'generic topic', geography: { query: 'generic place' } });
  return { result, lines, failures: context.failCount() };
}
const failedSearch = await searchFixture('fail');
assert.deepEqual(JSON.parse(JSON.stringify(failedSearch.result)), []); assert.equal(failedSearch.failures, 1); assert.equal(failedSearch.lines.length, 2);
for (const line of failedSearch.lines) { assert.match(line, /fixture-execution-42/); assert.match(line, /first_try|retry/); assert.match(line, /TypeError/); assert.match(line, /503/); assert.doesNotMatch(line, /generic topic|generic place|private\.test|PRIVATE|KEY/); }
const goodSearch = await searchFixture('success'); assert.equal(goodSearch.lines.length, 0); assert.equal(goodSearch.failures, 0);
console.log('P3 PASS: failed search logs both bounded attempts and remains failed; a successful search writes no error line.');

// P4: exact profile-supported shape subset is selected with the gate matcher; none falls back to all nine.
const shapedPatterns = profileContext.supportedOptionShapePatterns(subsetProfile);
assert.deepEqual(JSON.parse(JSON.stringify(shapedPatterns.map((entry) => entry[2]))), [patterns[0][2], patterns[1][2]]);
const emptyProfile = { facts: [], skills: [], projects: [], interests: [] };
assert.equal(profileContext.supportedOptionShapePatterns(emptyProfile).length, 0);
assert.equal(profileContext.composeGenerationGateInstructions([]).shapeInstruction.includes(profileContext.supportedOptionShapesText(patterns)), true);
for (const prompt of [firstContext.first, repairContext.repair]) {
  assert.ok(prompt.includes(shapedPatterns[0][2])); assert.ok(prompt.includes(shapedPatterns[1][2]));
  for (const [, , description] of patterns.slice(2)) assert.equal(prompt.includes(description), false);
}
const diagStart = server.indexOf('async function writeRunDiagnostic');
const diagEnd = server.indexOf('\nasync function writeRunCandidateDiagnostics', diagStart);
const writerContext = { crypto: { randomUUID: () => 'fixture-row' }, console: { warn() {} } };
vm.runInNewContext(`${server.slice(diagStart, diagEnd)}\nglobalThis.write=writeRunDiagnostic;`, writerContext);
const written = [];
await writerContext.write({ async query(sql, values) { written.push(values); } }, { id: 'r', userId: 'u', runExecutionId: 'x', trigger: 'manual', attempt: 1, articles: 1, candidates: 0, valid: 0, dropCounts: {}, outcome: 'invalid_json', toolSnapshot: { tools: held, supportedShapes: shapedPatterns.map(([, , description]) => description) } });
assert.deepEqual(JSON.parse(written[0][15]).supportedShapes, JSON.parse(JSON.stringify(shapedPatterns.map(([, , description]) => description))));
console.log('P4 PASS: profile facts support exactly service and teaching; empty profile names all nine; the used subset is stored per attempt.');

// P5 compare all named gate verdicts against the baseline build on identical candidates.
const baseContext = validator(base);
const gateProfile = { ...profile, facts: ['I know the market well.', 'I serve small clinics.'] };
const baseChecks = ['bad_or_missing_article', 'bad_geography', 'bad_fact_references', 'bad_problem_shape', 'bad_first_move', 'bad_option_tools', 'bad_card_dimensions'];
for (const input of [candidate(), candidate({ geography: 'Fiji' }), candidate({ factRefs: ['A', 'A'] }), candidate({ whoHasIt: 'Clinic teams', statement: 'Hospitals cannot reconcile forms, so staff wait.' }), candidate({ firstMoveMinutes: 120 })]) {
  const oldResult = await run(baseContext, input, gateProfile); const newResult = await run(current, input, gateProfile);
  for (const name of baseChecks) assert.equal((newResult.drops[name] ?? newResult.qualityDrops[name] ?? 0), (oldResult.drops[name] ?? oldResult.qualityDrops[name] ?? 0), name);
}
console.log('P5 PASS: same-input verdict counts match base for first move, problem shape, geography, citation shape, fact existence, and dimensions; changed fact and profile-shape gates are outside this comparison.');

// P6 existing proof sets and aggregate invariant.
for (const collection of [good, scaleList, relationResult]) for (const name of [...Object.keys(collection.drops), ...Object.keys(collection.qualityDrops)]) {
  const total = collection.drops[name] ?? collection.qualityDrops[name];
  assert.equal(total, collection.candidateDiagnostics.filter((row) => row.failedChecks.includes(name)).length, name);
}
for (const path of ['tests/phase5-f2a/prove.mjs', 'tests/phase5-f2a2/prove.mjs', 'tests/phase5-f2c/prove.mjs', 'tests/phase5-f2d/prove.mjs', 'tests/phase5-f2e/prove.mjs', 'tests/phase5-test-exemption/prove.mjs', 'tests/phase5-error-capture/prove.mjs']) execFileSync(process.execPath, [path], { stdio: 'inherit' });
console.log('P6 PASS: F2a, F2a-2, F2c, F2d, F2e, exemption, and error-capture proof sets pass; aggregate-equals-rows holds on all new candidate fixtures.');
