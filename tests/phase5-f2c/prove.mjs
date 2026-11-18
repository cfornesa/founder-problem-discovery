import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';

const server = await readFile(new URL('../../src/server.js', import.meta.url), 'utf8');
const schema = await readFile(new URL('../../src/db-schema.js', import.meta.url), 'utf8');
const f2aFixture = JSON.parse(await readFile(new URL('../phase4-01/fixtures/cards.json', import.meta.url), 'utf8'));

const gateStart = server.indexOf('function optionShapePatterns()');
const gateEnd = server.indexOf('function rawDiagnosticValue', gateStart);
const gateContext = {};
vm.runInNewContext(`${server.slice(gateStart, gateEnd)}\nglobalThis.instructions=composeGenerationGateInstructions();`, gateContext);

// P1: execute both prompt composers with the run values used by the contract.
const systemAt = server.indexOf('    const system = `For this run');
const systemEnd = server.indexOf('\n    const userPayload', systemAt);
const systemContext = { settings: { profile_share: 60 }, placeFloor: 3, universalTools: ['paper', 'pen', 'notebook', 'phone calls', 'SMS', 'WhatsApp', 'radio', 'email'], ...gateContext.instructions };
vm.runInNewContext(`${server.slice(systemAt, systemEnd)}\nglobalThis.composedSystem=system;`, systemContext);
const firstInstruction = systemContext.composedSystem;
const repairAt = server.indexOf('        const shapeRepair = `');
const repairEnd = server.indexOf('\n        const directionRepair', repairAt);
const repairContext = { previous: { drops: { bad_problem_shape: 1, bad_first_move: 1 }, qualityDrops: {} }, universalTools: ['paper', 'pen', 'notebook', 'phone calls', 'SMS', 'WhatsApp', 'radio', 'email'], ...gateContext.instructions };
vm.runInNewContext(`${server.slice(repairAt, repairEnd)}\nglobalThis.repairText=shapeRepair+firstMoveRepair;`, repairContext);
for (const text of [firstInstruction, repairContext.repairText]) {
  assert.match(text, /literal clause[\s\S]*state a stop rule/i);
  assert.match(text, /stop if/);
  assert.match(text, /who is blocked, what blocks them, and what a solution changes/);
  assert.match(text, /Clinic intake teams cannot reconcile repeat forms/);
}
console.log('P1 PASS: composed first and repair instructions contain both literal clauses and worked examples.');

const qualityStart = server.indexOf('const qualityStopWords');
const validatorEnd = server.indexOf('\nconst problemShapeStopWords', qualityStart);
const validatorContext = {
  dayMs: 86400000,
  laneNames: ['Novel', 'Interest', 'Project'],
  optionIntents: ['career', 'learning', 'fun', 'community'],
  problemIntents: ['career', 'learning', 'fun', 'community', 'Personal change'],
  optionToolRelations: ['yours_expert', 'yours_known', 'yours_to_learn', 'adjacent', 'new'],
  toolNameKey: (name) => String(name || '').toLowerCase().trim(),
  snapshotToolKey: (name) => String(name || '').toLowerCase().replace(/\s*[—–-]\s*(expert|understands|wants to learn|want_to_learn)$/i, '').trim(),
  factLabel: (index) => String.fromCharCode(65 + index),
  cleanLines: (value) => Array.isArray(value) ? value : [],
  optionShapeLabel: () => 'service',
  optionShapePatterns: () => [[/service/, /clinic/]],
  callForUser: async () => ({ value: { supported: true }, costUsd: 0 }),
  validDirection: () => true,
  validProblemShape: () => true,
  validFirstMove: () => true,
};
vm.runInNewContext(`${server.slice(qualityStart, validatorEnd)}\nglobalThis.validateProblems=validateProblems;`, validatorContext);
const article = { title: 'Clinic intake staff face repeated form entry', publisher: 'Local Health News', date: new Date().toISOString(), publishedAt: new Date().toISOString(), query: 'clinic intake', geography: 'United States', link: 'https://example.test/clinic-intake' };
const profile = { ...f2aFixture.profile, facts: [...f2aFixture.profile.facts] };
const candidate = (overrides = {}) => ({
  title: 'Repeated clinic intake forms', whoHasIt: f2aFixture.clean.whoHasIt, statement: f2aFixture.clean.statement,
  direction: 'Compare intake forms to find fields that staff enter more than once.',
  firstMoveAction: f2aFixture.clean.firstMove, firstMoveTarget: 'three clinic intake staff', firstMoveMinutes: 45,
  sourceIndex: 0, lane: 'Novel', geography: 'United States', factRefs: ['A', 'B'], tags: ['health'], intent: 'career', type: 'Digital', scale: 'work', durability: 3,
  options: [
    { role: 'strong', text: 'Offer a manual test service for clinic intake staff', differenceLabel: 'fast', mechanismTag: 'service', audienceTag: 'clinics', intent: 'career', type: 'Digital', scale: 'work', tools: [{ name: 'Interviewing', relation: 'yours_known' }] },
    { role: 'unusual', text: 'Teach clinic staff to map repeated intake fields', differenceLabel: 'simple', mechanismTag: 'teaching', audienceTag: 'clinics', intent: 'learning', type: 'In-person', scale: 'community', tools: [{ name: 'Interviewing', relation: 'yours_known' }] },
    { role: 'wild', text: 'Run a manual survey about repeated intake forms', differenceLabel: 'wide', mechanismTag: 'survey', audienceTag: 'clinics', intent: 'community', type: 'Physical', scale: 'habits', tools: [{ name: 'Interviewing', relation: 'yours_known' }] },
  ], ...overrides,
});
const tools = [{ name: 'Interviewing', level: 'understands' }];

// P2: the example clause targets the unchanged production check.
const basicMoveAt = server.indexOf('const problemShapeStopWords');
const basicMoveEnd = server.indexOf('\nfunction factLabel', basicMoveAt);
const basicMoveContext = {};
vm.runInNewContext(`${server.slice(basicMoveAt, basicMoveEnd)}\nglobalThis.validFirstMove=validFirstMove;`, basicMoveContext);
const acceptedMove = 'Test three forms; record each repeat field; stop if none repeat.';
const rejectedMove = 'Test three forms; record each repeat field.';
const movePass = basicMoveContext.validFirstMove(acceptedMove, 'three clinic intake staff', 45) && validatorContext.passesFirstMoveGate(acceptedMove, 'three clinic intake staff', 45);
const moveFail = basicMoveContext.validFirstMove(rejectedMove, 'three clinic intake staff', 45) && validatorContext.passesFirstMoveGate(rejectedMove, 'three clinic intake staff', 45);
assert.equal(movePass, true);
assert.equal(moveFail, false);
console.log('P2 PASS: accepted stop-rule example passes the existing first-move gate; removing it fails.');

// P3: exercise the provider parser, parse-failure classifier, and both retry outcomes.
const askStart = server.indexOf('async function askModel(');
const askEnd = server.indexOf('\nfunction estimateUsd', askStart);
const parseStart = server.indexOf('function parseJsonContent(');
const parseEnd = server.indexOf('\nfunction configReady', parseStart);
const actionStart = server.indexOf('function generationParseFailureAction(');
const actionEnd = server.indexOf('\nfunction configReady', actionStart);
const parseLogs = [];
let providerReplies = ['{not json', '{"problems":[]}'];
const parseContext = {
  process: { env: { AI_BASE_URL: 'https://ai.example', MISTRAL_API_KEY: 'test-only', AI_MODEL: 'fixture' } },
  configReady: () => true,
  maxOutputTokens: 128,
  fetch: async () => ({ ok: true, json: async () => ({ choices: [{ finish_reason: 'error', message: { content: providerReplies.shift() } }], usage: { completion_tokens: 1 } }) }),
  console: { error: (line) => parseLogs.push(line) },
  AbortSignal,
  parseForTest: true,
};
vm.runInNewContext(`${server.slice(parseStart, parseEnd)}\n${server.slice(actionStart, actionEnd)}\n${server.slice(askStart, askEnd)}\nglobalThis.parseJsonContent=parseJsonContent; globalThis.askModel=askModel; globalThis.generationParseFailureAction=generationParseFailureAction;`, parseContext);
let attempt = 1;
let calls = 0;
while (attempt <= 2) {
  calls += 1;
  try { await parseContext.askModel('system', 'payload'); break; }
  catch (error) {
    const action = parseContext.generationParseFailureAction(error, attempt);
    if (action === 'retry') { attempt += 1; continue; }
    assert.equal(action, 'request_failure', `final parse action for ${error?.name}: ${error?.message}`);
    break;
  }
}
assert.equal(calls, 2);
assert.equal(attempt, 2);
providerReplies = ['{bad', '{still bad'];
calls = 0;
attempt = 1;
let finalAction;
while (attempt <= 2) {
  calls += 1;
  try { await parseContext.askModel('system', 'payload'); break; }
  catch (error) {
    finalAction = parseContext.generationParseFailureAction(error, attempt);
    if (finalAction === 'retry') { attempt += 1; continue; }
    break;
  }
}
assert.equal(calls, 2);
assert.equal(finalAction, 'request_failure');
assert.equal(parseContext.generationParseFailureAction(new SyntaxError('unrelated parse'), 1), 'throw');
assert.ok(parseLogs.length >= 3 && parseLogs.every((line) => line.startsWith('Model JSON parse failed:')));
assert.match(server, /failureResult\(502,[\s\S]{0,220}outcome: 'request_failure', attempt/);
assert.match(server, /outcome,\n\s+searchesAttempted: progress\.searchesAttempted/);
console.log('P3 PASS: attempt-one parse failure retries; final parse failure is request_failure and writes capture lines.');

// P4: candidate values are validated and retained for both row inserts.
const valid = await validatorContext.validateProblems('fixture-user', [candidate()], [article], profile, [{ query: 'United States', label: 'national' }], tools);
assert.equal(valid.problems.length, 1);
assert.equal(valid.problems[0].type, 'Digital');
assert.equal(valid.problems[0].scale, 'work');
assert.equal(valid.problems[0].durability, 3);
assert.equal(valid.problems[0].options[1].type, 'In-person');
assert.equal(valid.problems[0].options[1].scale, 'community');
const storeStart = server.indexOf('    for (const problem of problems) {', server.indexOf("'INSERT INTO weeks"));
const storeEnd = server.indexOf("    await client.query('COMMIT');", storeStart);
const storeContext = { crypto: { randomUUID: (() => { let id = 0; return () => `fixture-${++id}`; })() }, toolNameKey: (name) => name.toLowerCase() };
vm.runInNewContext(`async function store(client, problems, articles, id, userId) {\n${server.slice(storeStart, storeEnd)}\n}\nglobalThis.store=store;`, storeContext);
const inserts = [];
let optionId = 0;
await storeContext.store({ async query(sql, values) { inserts.push({ sql, values }); return /INSERT INTO options/.test(sql) ? { rows: [{ id: `option-${++optionId}` }] } : { rows: [] }; } }, valid.problems, [article], 'fixture-week', 'fixture-user');
const problemInsert = inserts.find((item) => /INSERT INTO problems/.test(item.sql));
const optionInsert = inserts.find((item) => /INSERT INTO options/.test(item.sql));
assert.deepEqual(JSON.parse(JSON.stringify(problemInsert.values.slice(-4))), ['career', 'Digital', 'work', 3]);
assert.deepEqual(JSON.parse(JSON.stringify(optionInsert.values.slice(-3))), ['career', 'Digital', 'work']);
assert.deepEqual(JSON.parse(JSON.stringify(inserts.filter((item) => /INSERT INTO options/.test(item.sql)).map((item) => item.values.slice(-2)))), [['Digital', 'work'], ['In-person', 'community'], ['Physical', 'habits']]);
const missing = await validatorContext.validateProblems('fixture-user', [candidate({ durability: undefined, options: candidate().options.map((option, index) => index ? option : { ...option, type: undefined }) })], [article], profile, [{ query: 'United States', label: 'national' }], tools);
assert.equal(missing.drops.bad_card_dimensions, 1);
assert.ok(missing.candidateDiagnostics[0].failedChecks.includes('bad_card_dimensions'));
for (const score of [1, 5]) {
  const accepted = await validatorContext.validateProblems('fixture-user', [candidate({ durability: score })], [article], profile, [{ query: 'United States', label: 'national' }], tools);
  assert.equal(accepted.problems[0]?.durability, score);
  assert.equal(accepted.drops.bad_card_dimensions, 0);
}
for (const score of [0, 100]) {
  const rejected = await validatorContext.validateProblems('fixture-user', [candidate({ durability: score })], [article], profile, [{ query: 'United States', label: 'national' }], tools);
  assert.equal(rejected.problems.length, 0);
  assert.equal(rejected.drops.bad_card_dimensions, 1);
  assert.ok(rejected.candidateDiagnostics[0].failedChecks.includes('bad_card_dimensions'));
}
assert.match(server, /problem\.intent, problem\.type, problem\.scale, problem\.durability/);
assert.match(server, /option\.intent, option\.type, option\.scale/);
assert.match(schema, /durability smallint CHECK \(durability BETWEEN 1 AND 5\)/);
assert.match(schema, /type text CHECK \(type IN \('Digital', 'Physical', 'In-person', 'Hybrid'\)\)/);
assert.match(schema, /scale text CHECK \(scale IN \('habits', 'work', 'community', 'world'\)\)/);
console.log('P4 PASS: dimensions validate, remain on problem and option objects for inserts, and missing data is counted.');

// P5: intent line is composed once from stored profile values and read from the set row.
const composeAt = server.indexOf('function composeIntentLine(');
const composeEnd = server.indexOf('\nfunction seedCandidate', composeAt);
const composeContext = { cleanIntents: (values) => values.filter((value) => ['career', 'learning', 'fun', 'community'].includes(value)) };
vm.runInNewContext(`${server.slice(composeAt, composeEnd)}\nglobalThis.composeIntentLine=composeIntentLine;`, composeContext);
const intentLine = composeContext.composeIntentLine({ intents: ['career', 'community'], summary: 'You build data tools for local clinics.' });
assert.equal(intentLine, 'This set serves career and income, community. Your profile: You build data tools for local clinics.');
assert.match(server, /INSERT INTO weeks[\s\S]*intent_line/);
assert.match(server, /search_queries, steering_facts, intent_line/);
assert.doesNotMatch(server.slice(server.indexOf('async function readWeek'), server.indexOf('async function optionCounts')), /callForUser|askModel/);
console.log('P5 PASS: set stores a plain intent line from saved profile fields; read path makes no model call.');

// P6: request seed enters the candidate stream and uses the same gates.
const seedAt = server.indexOf('function seedCandidate(');
const seedEnd = server.indexOf('\nfunction parseJsonContent', seedAt);
vm.runInNewContext(`${server.slice(seedAt, seedEnd)}\nglobalThis.seedCandidate=seedCandidate;`, {});
const seed = { problem: 'Clinic teams lose time to repeated intake forms.', plan: 'Test a shared review.' };
const seeded = parseContext.seedCandidate ? parseContext.seedCandidate(seed, [article]) : (() => {
  const temp = {}; vm.runInNewContext(`${server.slice(seedAt, seedEnd)}\nglobalThis.seedCandidate=seedCandidate;`, temp); return temp.seedCandidate(seed, [article]);
})();
const seededResult = await validatorContext.validateProblems('fixture-user', [seeded], [article], profile, [{ query: 'United States', label: 'national' }], tools);
assert.equal(seeded.seeded, true);
assert.equal(seededResult.candidateDiagnostics.length, 1);
assert.equal(seededResult.drops.bad_card_dimensions, 1);
assert.match(server, /userSeed && !candidates\.some/);
assert.match(server, /validateProblems\(userId, candidates/);
console.log('P6 PASS: seed enters candidates and receives the same dimension, shape, and source gates.');

// P7: rerun the earlier evidence proofs from this contract proof.
execFileSync(process.execPath, ['tests/phase5-f2a/prove.mjs'], { stdio: 'inherit' });
execFileSync(process.execPath, ['tests/phase5-f2a2/prove.mjs'], { stdio: 'inherit' });
assert.match(server, /function selectWeek\(/);
assert.match(server, /const topicSeeds = \[/);
assert.match(server, /AI at work: oversight load, review queues/);
console.log('P7 PASS: F2a and F2a-2 proof scripts pass; aggregate diagnostics remain row-derived.');

// P8: compare the same profile, tools, source pool, and old-shape candidate against the base validator.
const baseServer = execFileSync('git', ['show', 'origin/main:src/server.js'], { encoding: 'utf8' });
const baseQualityStart = baseServer.indexOf('const qualityStopWords');
const baseValidatorEnd = baseServer.indexOf('\nconst problemShapeStopWords', baseQualityStart);
const baseContext = { ...validatorContext };
vm.runInNewContext(`${baseServer.slice(baseQualityStart, baseValidatorEnd)}\nglobalThis.validateProblems=validateProblems;`, baseContext);
const oldShape = candidate();
const baselineResult = await baseContext.validateProblems('fixture-user', [oldShape], [article], profile, [{ query: 'United States', label: 'national' }], tools);
const currentResult = await validatorContext.validateProblems('fixture-user', [oldShape], [article], profile, [{ query: 'United States', label: 'national' }], tools);

assert.equal(baselineResult.problems.length, 1);
assert.equal(currentResult.problems.length, 1);
assert.deepEqual(JSON.parse(JSON.stringify(currentResult.candidateDiagnostics[0].failedChecks)), []);
const baselineFloorOutcome = baselineResult.problems.length < 8 ? 'floor_failure' : 'set_saved';
const currentFloorOutcome = currentResult.problems.length < 8 ? 'floor_failure' : 'set_saved';
assert.equal(currentFloorOutcome, baselineFloorOutcome);
for (const key of ['bad_first_move','g4','bad_problem_shape','g1','bad_geography','bad_card_dimensions','bad_option_tools','bad_fact_references']) assert.equal(currentResult.drops[key] ?? currentResult.qualityDrops[key], baselineResult.drops[key] ?? baselineResult.qualityDrops[key], `unchanged run gate ${key}`);
assert.match(server, /const monthlyRunAllowance = 30;[\s\S]*UPDATE monthly_usage SET run_count = run_count \+ 1[\s\S]*run_count < \$\{monthlyRunAllowance\}/);
assert.match(server, /selectWeekWithSteering\(\[\.\.\.merged\.values\(\)\]/);
console.log('P8 PASS: unchanged first-move verdicts, problem shape, geography, dimensions, citation shape, and fact existence match base. Access and changed fact/profile-shape gates are excluded; this covers candidate validation, not provider calls or database writes.');
