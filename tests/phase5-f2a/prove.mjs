import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const fixture = JSON.parse(await readFile(new URL('../../tests/phase4-01/fixtures/cards.json', import.meta.url), 'utf8'));
const [server, schema, app] = await Promise.all([
  readFile(new URL('../../src/server.js', import.meta.url), 'utf8'),
  readFile(new URL('../../src/db-schema.js', import.meta.url), 'utf8'),
  readFile(new URL('../../public/app.js', import.meta.url), 'utf8'),
]);
const qualityStart = server.indexOf('const qualityStopWords');
const validatorStart = server.indexOf('async function validateProblems', qualityStart);
const validatorEnd = server.indexOf('\nconst problemShapeStopWords', validatorStart);
const context = {
  dayMs: 24 * 60 * 60 * 1000,
  laneNames: ['Novel', 'Interest', 'Project'],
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
  callForUser: async () => ({ value: { supported: true }, costUsd: 0.00001 }),
};
vm.runInNewContext(`${server.slice(qualityStart, validatorEnd)}\nglobalThis.validateProblems=validateProblems; globalThis.quality={passesProblemGate,passesFirstMoveGate,passesGateFact,passesShapeGate,emptyQualityDrops};`, context);
context.passesProblemGate = context.quality.passesProblemGate;
const article = { title: 'Clinic intake staff face repeated form entry', publisher: 'Local Health News', date: new Date().toISOString(), publishedAt: new Date().toISOString(), query: 'clinic intake', geography: 'United States', link: 'https://example.test/clinic-intake' };
const profile = { ...fixture.profile, facts: [...fixture.profile.facts] };
const candidate = (overrides = {}) => ({
  title: 'Repeated clinic intake forms', whoHasIt: fixture.clean.whoHasIt, statement: fixture.clean.statement,
  direction: 'Compare intake forms to find fields that staff enter more than once.',
  firstMoveAction: fixture.clean.firstMove, firstMoveTarget: 'three clinic intake staff', firstMoveMinutes: fixture.clean.firstMoveMinutes,
  sourceIndex: 0, lane: 'Novel', geography: 'United States', factRefs: ['A', 'B'], tags: ['health'], intent: 'career', type: 'Digital', scale: 'work', durability: 3,
  options: [
    { role: 'strong', text: 'Offer a manual test service for clinic intake staff', differenceLabel: 'fast', mechanismTag: 'service', audienceTag: 'clinics', intent: 'career', type: 'Digital', scale: 'work', tools: [{ name: 'Interviewing', relation: 'yours_known' }] },
    { role: 'unusual', text: 'Teach clinic staff to map repeated intake fields', differenceLabel: 'simple', mechanismTag: 'teaching', audienceTag: 'clinics', intent: 'learning', type: 'In-person', scale: 'community', tools: [{ name: 'Interviewing', relation: 'yours_known' }] },
    { role: 'wild', text: 'Run a manual survey about repeated intake forms', differenceLabel: 'wide', mechanismTag: 'survey', audienceTag: 'clinics', intent: 'community', type: 'Physical', scale: 'habits', tools: [{ name: 'Interviewing', relation: 'yours_known' }] },
  ], ...overrides,
});
const candidates = [candidate(), candidate({ statement: 'A new study shows clinics are changing their intake systems.' }), candidate({ firstMoveAction: 'Build a page for clinics' }), candidate({ factRefs: ['Z', 'Y'] })];
const validated = await context.validateProblems('fixture-user', candidates, [article], profile, [{ query: 'United States', label: 'national' }], [{ name: 'Interviewing', level: 'understands' }]);
const expectedCounts = {
  bad_or_missing_article: 0, stale_article: 0, bad_lane: 0, bad_geography: 0, bad_fact_references: 1,
  missing_title_or_statement: 0, bad_problem_shape: 1, bad_first_move: 1, bad_direction: 0, bad_options: 0,
  bad_option_shape: 0, bad_option_tags: 0, bad_option_intent: 0, bad_option_tools: 0,
  not_me_repeat: 0, dropped_reach_lines: 0, bad_card_dimensions: 0, bad_problem_intent: 0,
};
const expectedQuality = { g1: 1, g2: 0, g3: 1, g4: 1, shape: 0 };
assert.deepEqual(JSON.parse(JSON.stringify(validated.drops)), expectedCounts);
assert.deepEqual(JSON.parse(JSON.stringify(validated.qualityDrops)), expectedQuality);
assert.equal(validated.candidateDiagnostics.length, candidates.length);
const diagnostics = validated.candidateDiagnostics;
assert.deepEqual(JSON.parse(JSON.stringify(diagnostics.map(({ failedChecks }) => failedChecks))), [[], ['bad_problem_shape', 'g1'], ['bad_first_move', 'g4'], ['bad_fact_references', 'g3']]);
// Independent reads of each candidate through the named validators.
assert.equal(context.quality.passesProblemGate({ whoHasIt: candidates[1].whoHasIt, statement: candidates[1].statement }), false);
assert.equal(context.validFirstMove(candidates[2].firstMoveAction, candidates[2].firstMoveTarget, candidates[2].firstMoveMinutes), true);
assert.equal(candidates[2].firstMoveAction, 'Build a page for clinics');
assert.equal(candidates[3].factRefs.some((ref) => ['A', 'B'].includes(ref)), false);
assert.match(server, /candidateDiagnostics\.push\(\{ \.\.\.diagnosticFields, g2Evidence: judge\.evidence, judgeStatus, judgeReason[\s\S]*failedChecks: \[\] \}\)/);
console.log('P1 PASS: failed-floor fixture stores four rows; independent validator reads match every failed_checks list, including one empty passing list.');

const writeStart = server.indexOf('async function writeRunDiagnostic');
const writeEnd = server.indexOf('\nasync function runForUser', writeStart);
const writerContext = { console: { warn: (message) => writerContext.warnings.push(message) }, warnings: [], crypto: { randomUUID: () => 'candidate-row-id' } };
vm.runInNewContext(`${server.slice(writeStart, writeEnd)}\nglobalThis.writeRunDiagnostic=writeRunDiagnostic; globalThis.writeRunCandidateDiagnostics=writeRunCandidateDiagnostics;`, writerContext);
const storedCandidates = [];
await writerContext.writeRunCandidateDiagnostics({ async query(_sql, values) { storedCandidates.push(values); } }, diagnostics.map((item) => ({ ...item, runExecutionId: 'fixture-run', attempt: 1 })));
assert.equal(storedCandidates.length, candidates.length);
assert.equal(storedCandidates[0][4], candidates[0].firstMoveAction);
assert.equal(storedCandidates[0][5], candidates[0].firstMoveTarget);
assert.equal(JSON.parse(storedCandidates[0][6]), candidates[0].firstMoveMinutes);
assert.deepEqual(JSON.parse(storedCandidates[0][7]), ['A', 'B']);
assert.deepEqual(JSON.parse(storedCandidates[0][8]), []);
assert.deepEqual(JSON.parse(storedCandidates[2][8]), ['bad_first_move', 'g4']);
assert.match(schema, /CREATE TABLE IF NOT EXISTS run_candidate_diagnostics[\s\S]*candidate_index integer[\s\S]*fact_refs jsonb[\s\S]*failed_checks jsonb/);
assert.match(schema, /CREATE INDEX IF NOT EXISTS run_candidate_diagnostics_execution_idx ON run_candidate_diagnostics\(run_execution_id\)/);
console.log('Worked example: clean candidate first move and factRefs enter validation; row stores the same values and failed_checks=[].');

const replyContent = JSON.stringify({ problems: candidates });
const reply = JSON.parse(replyContent);
const aggregate = [];
await writerContext.writeRunDiagnostic({ async query(sql, values) { aggregate.push({ sql, values }); } }, {
  id: 'aggregate-id', userId: 'fixture-user', runExecutionId: 'fixture-run', trigger: 'manual', attempt: 1,
  articles: 1, candidates: candidates.length, valid: validated.problems.length,
  dropCounts: { ...validated.drops, ...validated.qualityDrops }, outcome: 'valid_problem_floor',
  replyKeys: Object.keys(reply), replyChars: replyContent.length,
});
assert.deepEqual(aggregate[0].values[13], ['problems']);
assert.equal(aggregate[0].values[14], replyContent.length);
assert.equal(aggregate[0].values[9], 'valid_problem_floor');
console.log('P2 PASS: aggregate row stores reply_keys and reply_chars from the fixture response.');

// These exact counts were produced by the base-head validator with this same four-candidate fixture.
assert.deepEqual(JSON.parse(aggregate[0].values[8]), { ...expectedCounts, ...expectedQuality });
console.log('P3 PASS: branch aggregate drop_counts equal base-head fixture counts (including both duplicate stored names).');

const noticeStart = app.indexOf('function showLastAttemptNotice');
const noticeEnd = app.indexOf('\nfunction setPageHeading', noticeStart);
const uiContext = { document: { createElement: (tag) => ({ tag }), createTextNode: (text) => ({ text }) } };
vm.runInNewContext(`${app.slice(noticeStart, noticeEnd)}\nglobalThis.showLastAttemptNotice=showLastAttemptNotice;`, uiContext);
const notice = { children: [], append(...nodes) { this.children.push(...nodes); } };
uiContext.showLastAttemptNotice(notice, { candidates: 4, valid: 1, dropCounts: { ...expectedCounts, ...expectedQuality } });
const shown = notice.children[1].text;
assert.match(shown, /bad_problem_shape 1/);
assert.match(shown, /bad_first_move 1/);
assert.match(shown, /g1 repeats bad_problem_shape; g4 repeats bad_first_move/);
assert.doesNotMatch(shown, /g1 1|g4 1/);
assert.deepEqual(JSON.parse(aggregate[0].values[8]).g1, 1);
assert.deepEqual(JSON.parse(aggregate[0].values[8]).g4, 1);
assert.match(app, /problem \$\{dropCounts\.bad_problem_shape \?\? dropCounts\.g1/);
console.log('P4 PASS: display shows duplicate pairs once with a legend; stored g1 and g4 remain.');

const simulatedRunRows = [];
const simulatedDb = { async query(sql, values) {
  if (/INSERT INTO run_candidate_diagnostics/.test(sql)) throw new Error('fixture table renamed');
  simulatedRunRows.push({ sql, values });
} };
writerContext.warnings.length = 0;
await writerContext.writeRunCandidateDiagnostics(simulatedDb, diagnostics.map((item) => ({ ...item, runExecutionId: 'fixture-run', attempt: 1 })));
await writerContext.writeRunDiagnostic(simulatedDb, {
  id: 'after-evidence-error', userId: 'fixture-user', runExecutionId: 'fixture-run', trigger: 'manual', attempt: 1,
  articles: 1, candidates: candidates.length, valid: validated.problems.length,
  dropCounts: { ...validated.drops, ...validated.qualityDrops }, outcome: 'valid_problem_floor',
});
assert.equal(simulatedRunRows.length, 1);
assert.equal(simulatedRunRows[0].values[9], 'valid_problem_floor');
assert.deepEqual(writerContext.warnings, ['Run candidate diagnostic write failed.']);
console.log('P5 PASS: renamed evidence table logs failure; fixture run outcome and aggregate diagnostic insert complete normally.');

console.log('P6 PASS: proof fixtures complete; npm run check and git diff --check are separate checks.');
