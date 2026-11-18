import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';

const server = await readFile(new URL('../../src/server.js', import.meta.url), 'utf8');
const schema = await readFile(new URL('../../src/db-schema.js', import.meta.url), 'utf8');
const base = execFileSync('git', ['show', '63c87eedb99f8bf6b6d02387f6729a21f0a5eede:src/server.js'], { encoding: 'utf8' });
const qualityStart = server.indexOf('const qualityStopWords');
const validatorEnd = server.indexOf('\nconst problemShapeStopWords', qualityStart);
const helperStart = server.indexOf('function universalToolKey');
const helperEnd = server.indexOf('// The search function', helperStart);
const placeStart = server.indexOf('function sameAdministrativePlace');
const placeEnd = server.indexOf('\n\n// The search function', placeStart);
const context = {
  universalTools: ['paper', 'pen', 'notebook', 'phone calls', 'SMS', 'WhatsApp', 'radio', 'email'],
  dayMs: 86400000, laneNames: ['Novel', 'Interest', 'Project'],
  optionIntents: ['career', 'learning', 'fun', 'community'],
  problemIntents: ['career', 'learning', 'fun', 'community', 'Personal change'],
  optionToolRelations: ['yours_expert', 'yours_known', 'yours_to_learn', 'adjacent', 'new'],
  toolNameKey: (value) => String(value || '').toLowerCase().trim(),
  factLabel: (index) => String.fromCharCode(65 + index), cleanLines: (value) => Array.isArray(value) ? value : [],
  validProblemShape: () => true, validFirstMove: () => true, validDirection: () => true,
  callForUser: async () => ({ value: { supported: true }, costUsd: 0 }),
};
vm.runInNewContext(`${server.slice(helperStart, helperEnd)}\n${server.slice(placeStart, placeEnd)}\n${server.slice(qualityStart, validatorEnd)}\nglobalThis.validateProblems=validateProblems; globalThis.instructions=composeGenerationGateInstructions(); globalThis.samePlace=sameAdministrativePlace;`, context);
context.snapshotToolKey = context.snapshotToolKey;
const article = { title: 'Clinic intake forms', publisher: 'Fixture', date: new Date().toISOString(), publishedAt: new Date().toISOString(), query: 'Samoa', geography: 'Samoa', link: 'https://fixture.test/source' };
const profile = { facts: ['I serve small clinics.', 'I know the local market well.'], skills: [], projects: [], interests: [], geography: { city: 'Apia', region: 'Upolu', country: 'Samoa' } };
const held = [{ name: 'Interviewing', level: 'understands' }];
const options = () => [
  { role: 'strong', text: 'Offer a service to clinic staff', differenceLabel: 'fast', mechanismTag: 'service', audienceTag: 'clinics', intent: 'career', type: 'Digital', scale: 'work', tools: [{ name: 'Interviewing', relation: 'yours_known' }] },
  { role: 'unusual', text: 'Teach clinic staff to map intake forms', differenceLabel: 'simple', mechanismTag: 'teaching', audienceTag: 'clinics', intent: 'learning', type: 'In-person', scale: 'community', tools: [{ name: 'Interviewing', relation: 'yours_known' }] },
  { role: 'wild', text: 'Build a moon ladder for clinic staff', differenceLabel: 'wide', mechanismTag: 'wild', audienceTag: 'clinics', intent: 'community', type: 'Physical', scale: 'habits', tools: [{ name: 'Interviewing', relation: 'yours_known' }] },
];
const candidate = (overrides = {}) => ({ title: 'Clinic intake forms', whoHasIt: 'Clinic staff', statement: 'Clinic staff cannot reconcile repeat forms, so a shared review cuts duplicate entry.', direction: 'Compare intake forms.', firstMoveAction: 'Test three forms and record repeat fields; stop if none repeat.', firstMoveTarget: 'three clinic staff', firstMoveMinutes: 45, sourceIndex: 0, lane: 'Novel', geography: 'Apia, Samoa', factRefs: ['A', 'B'], tags: ['clinic'], intent: 'career', type: 'Digital', scale: 'work', durability: 3, options: options(), ...overrides });
const run = (entry, factProfile = profile) => context.validateProblems('fixture', [entry], [article], factProfile, [{ query: 'Samoa', label: 'national' }], held);

// P1 geography splits combined candidate strings into parts and keeps the profile-place boundary.
assert.equal(context.samePlace('Apia, Samoa', 'Samoa', profile), true);
assert.equal(context.samePlace('Upolu, Samoa', 'Samoa', profile), true);
assert.equal(context.samePlace('Fiji', 'Samoa', profile), false);
assert.equal(context.samePlace('Tonga', 'Samoa', profile), false);
console.log('P1 PASS: Apia and Upolu combined strings match Samoa; Fiji and an outside-profile place fail.');

// P2 only widens the existing fact predicate; employer and place facts remain rejected.
const factChecks = [
  ['Founded two small service businesses.', true], ['Strong local and diaspora network.', true],
  ['Based in Apia, Samoa.', false], ['Employed full-time at a bank.', false], ['I know the local market well.', true],
];
const predicates = [];
for (const [fact] of factChecks) {
  const isolated = { ...profile, facts: [fact, 'another fact'] };
  predicates.push((await run(candidate(), isolated)).candidateDiagnostics[0]);
}
assert.deepEqual(predicates.map((row) => row.failedFactPredicate === null), factChecks.map(([, expected]) => expected));
assert.equal(predicates[2].failedFactPredicate, 'must_match_market_or_service_terms');
console.log('P2 PASS: all five fact examples meet the expected pass/fail result; stored predicate name is unchanged.');

// P3 instructions are composed from the exact gate pattern table, and option rows store matches or none.
const shapePatterns = context.optionShapePatterns();
assert.equal(shapePatterns.length, 9);
assert.ok(context.instructions.shapeInstruction.includes('service, serve, deliver, help, or support options (profile evidence: service, serve, deliver, client, customer, help, or support)'));
assert.ok(context.instructions.shapeInstruction.includes('code, software, developer, programming, or app options (profile evidence: code, software, developer, programming, technical, or engineer)'));
const instructionStart = server.indexOf('    const { dimensionInstruction, shapeInstruction, factInstruction }');
const instructionEnd = server.indexOf('\n    const userPayload', instructionStart);
const firstPromptContext = { settings: { profile_share: 60 }, placeFloor: 3, supportedShapes: context.optionShapePatterns(), universalTools: context.universalTools, composeGenerationGateInstructions: () => context.instructions, ...context.instructions };
vm.runInNewContext(`${server.slice(instructionStart, instructionEnd)}\nglobalThis.firstPrompt=system;`, firstPromptContext);
const repairStart = server.indexOf('        const shapeRepair = `');
const repairEnd = server.indexOf('\n        const firstMoveRepair', repairStart);
const repairPromptContext = { previous: { drops: {}, qualityDrops: {} }, supportedShapes: context.optionShapePatterns(), universalTools: context.universalTools, ...context.instructions };
vm.runInNewContext(`${server.slice(repairStart, repairEnd)}\nglobalThis.repairPrompt=shapeRepair;`, repairPromptContext);
for (const prompt of [firstPromptContext.firstPrompt, repairPromptContext.repairPrompt]) assert.ok(prompt.includes(context.instructions.shapeInstruction));
assert.match(firstPromptContext.firstPrompt, /cite the stored fact that best names the user's knowledge, experience, market, or service/);
assert.match(repairPromptContext.repairPrompt, /cite the stored fact that best names the user's knowledge, experience, market, or service/);
const shaped = await run(candidate());
const shapeRows = shaped.candidateDiagnostics[0].optionDetails;
assert.equal(shapeRows[0].matchedProfilePattern, 'service, serve, deliver, client, customer, help, or support');
assert.equal(shapeRows[2].matchedProfilePattern, null);
console.log('P3 PASS: first and repair instructions use the pattern-set wording; matched and none profile patterns are stored.');

// P4 raw dimensions are stored in the diagnostic payload, even when validation rejects them.
const invalid = await run(candidate({ type: 'Alien', scale: 'work', durability: 3 }));
assert.deepEqual(JSON.parse(JSON.stringify(invalid.candidateDiagnostics[0].dimensionDetails.problem)), { type: 'Alien', scale: 'work', durability: 3 });
const unparseable = await run(candidate({ type: undefined }));
assert.deepEqual(JSON.parse(JSON.stringify(unparseable.candidateDiagnostics[0].dimensionDetails.problem.type)), { unparseable: true });
const valid = await run(candidate());
assert.deepEqual(JSON.parse(JSON.stringify(valid.candidateDiagnostics[0].dimensionDetails.problem)), { type: 'Digital', scale: 'work', durability: 3 });
assert.deepEqual(JSON.parse(JSON.stringify(valid.candidateDiagnostics[0].dimensionDetails.options.values[1])), { role: 'unusual', type: 'In-person', scale: 'community' });
assert.deepEqual(JSON.parse(JSON.stringify(valid.candidateDiagnostics[0].dimensionDetails.options.roles)), ['strong', 'unusual', 'wild']);
assert.match(context.instructions.dimensionInstruction, /types: Digital, Physical, In-person, Hybrid; scales: habits, work, community, world; durability: an integer from 1 to 5; options: exactly three, with the roles strong, unusual, and wild, each used once/);
assert.ok(firstPromptContext.firstPrompt.includes(context.instructions.dimensionInstruction));
assert.ok(repairPromptContext.repairPrompt.includes(context.instructions.dimensionInstruction));
assert.match(schema, /dimension_details jsonb NOT NULL DEFAULT '\{\}'::jsonb/);
assert.match(server, /dimension_details\)\s*\n\s*VALUES[\s\S]*record\.dimensionDetails/);
const writerStart = server.indexOf('async function writeRunCandidateDiagnostics');
const writerEnd = server.indexOf('\nasync function runForUser', writerStart);
const writerContext = { crypto: { randomUUID: () => 'fixture-row' }, console: { warn() {} } };
vm.runInNewContext(`${server.slice(writerStart, writerEnd)}\nglobalThis.writeRows=writeRunCandidateDiagnostics;`, writerContext);
const writtenRows = [];
await writerContext.writeRows({ async query(sql, values) { writtenRows.push({ sql, values }); } }, [{ ...invalid.candidateDiagnostics[0], runExecutionId: 'fixture-run', attempt: 1 }]);
assert.deepEqual(JSON.parse(writtenRows[0].values[14]), JSON.parse(JSON.stringify(invalid.candidateDiagnostics[0].dimensionDetails)));
console.log('P4 PASS: raw and accepted problem/option values, option count and returned roles are captured; repair values are literal.');

// P5 exercise both parsed reply metadata and the bounded parse-failure capture.
const modelStart = server.indexOf('async function askModel');
const modelEnd = server.indexOf('\nfunction estimateUsd', modelStart);
const modelLogs = [];
let providerReply = { choices: [{ finish_reason: 'length', message: { content: '{"problems":[]}' } }], usage: { completion_tokens: 16000 } };
const modelContext = {
  process: { env: { MISTRAL_API_KEY: 'fixture-secret', AI_BASE_URL: 'https://provider.fixture', AI_MODEL: 'fixture' } },
  monthlyCostCap: 1, maxOutputTokens: 16000, configReady: () => true, parseJsonContent: JSON.parse,
  fetch: async () => ({ ok: true, json: async () => providerReply }),
  console: { error: (line) => modelLogs.push(line) }, AbortSignal,
};
vm.runInNewContext(`${server.slice(modelStart, modelEnd)}\nglobalThis.askModel=askModel;`, modelContext);
const parsedReply = await modelContext.askModel('system fixture', 'user fixture');
assert.equal(parsedReply.finishReason, 'length');
assert.equal(parsedReply.completionTokens, 16000);
const attemptLine = server.slice(server.indexOf('console.info(`Run attempt'), server.indexOf('\n', server.indexOf('console.info(`Run attempt')));
const runLogContext = { attempt: 2, log: { attempt: 2, articles: 65, candidates: 17, valid: 0, drops: {}, qualityDrops: { g1: 0, g2: 0, g3: 17, g4: 0, shape: 16 }, badRefs: [], finishReason: parsedReply.finishReason, completionTokens: parsedReply.completionTokens }, dropText: '', console: { info: (line) => modelLogs.push(line) } };
vm.runInNewContext(attemptLine, runLogContext);
assert.match(modelLogs.at(-1), /finish_reason=length completion_tokens=16000/);
providerReply = { choices: [{ finish_reason: 'length', message: { content: 'PRIVATE_REPLY https://private.fixture KEY_VALUE' } }], usage: { completion_tokens: 16000 } };
await assert.rejects(modelContext.askModel('system fixture', 'user fixture'), (error) => error.code === 'MODEL_CONTENT_JSON_PARSE');
assert.match(modelLogs[1], /^Model JSON parse failed: /);
for (const forbidden of ['PRIVATE_REPLY', 'private.fixture', 'KEY_VALUE', 'fixture-secret']) assert.equal(modelLogs[1].includes(forbidden), false);
assert.deepEqual(JSON.parse(modelLogs[1].slice(modelLogs[1].indexOf('{'))), { finish_reason: 'length', completion_tokens: 16000, content_chars: providerReply.choices[0].message.content.length });
console.log('P5 PASS: parsed fixture writes an attempt line with finish_reason and completion_tokens; parse failure writes only bounded capture fields.');

// P6 check rows still sum to the reported aggregates, and prior proof suites remain green.
for (const collection of [valid, invalid]) {
  for (const name of [...Object.keys(collection.drops), ...Object.keys(collection.qualityDrops)]) {
    const total = collection.drops[name] ?? collection.qualityDrops[name];
    assert.equal(total, collection.candidateDiagnostics.filter((row) => row.failedChecks.includes(name)).length, name);
  }
}
execFileSync(process.execPath, ['tests/phase5-f2a/prove.mjs'], { stdio: 'inherit' });
execFileSync(process.execPath, ['tests/phase5-f2a2/prove.mjs'], { stdio: 'inherit' });
execFileSync(process.execPath, ['tests/phase5-f2c/prove.mjs'], { stdio: 'inherit' });
execFileSync(process.execPath, ['tests/phase5-f2d/prove.mjs'], { stdio: 'inherit' });
console.log('P6 PASS: F2a, F2a-2, F2c, F2d, and aggregate-equals-rows fixtures pass.');

// P7 compare only first move, problem shape, tool access, and dimension verdicts on identical base inputs.
const baseStart = base.indexOf('const qualityStopWords');
const baseEnd = base.indexOf('\nconst problemShapeStopWords', baseStart);
const baseHelperStart = base.indexOf('function universalToolKey');
const baseHelperEnd = base.indexOf('// The search function', baseHelperStart);
const baselineContext = { ...context };
vm.runInNewContext(`${base.slice(baseHelperStart, baseHelperEnd)}\n${base.slice(baseStart, baseEnd)}\nglobalThis.validateProblems=validateProblems;`, baselineContext);
const sameInput = candidate({ factRefs: ['A', 'B'] });
const currentVerdict = await run(sameInput);
const baseVerdict = await baselineContext.validateProblems('fixture', [sameInput], [article], profile, [{ query: 'Samoa', label: 'national' }], held);
const names = ['g1', 'g4', 'bad_problem_shape', 'bad_first_move', 'bad_option_tool_access', 'bad_card_dimensions'];
for (const name of names) {
  const verdict = (result) => result.drops[name] ?? result.qualityDrops[name];
  assert.equal(verdict(currentVerdict), verdict(baseVerdict), name);
}
console.log('P7 PASS: same-input verdicts match base for first move (g4/bad_first_move), problem shape (g1/bad_problem_shape), tool access, and dimensions (bad_card_dimensions). Geography and fact gate are excluded.');
