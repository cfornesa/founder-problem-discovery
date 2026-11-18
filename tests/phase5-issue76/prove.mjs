import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const server = await readFile(new URL('../../src/server.js', import.meta.url), 'utf8');
const schema = await readFile(new URL('../../src/db-schema.js', import.meta.url), 'utf8');
const pipeline = await readFile(new URL('../../src/run-pipeline.js', import.meta.url), 'utf8');

const judgeStart = server.indexOf('async function judgeCandidateSupport');
const judgeEnd = server.indexOf('\nasync function validateProblems', judgeStart);
assert.ok(judgeStart >= 0 && judgeEnd > judgeStart, 'judge helper exists before validation');
let callForUser;
const judgeContext = { get callForUser() { return callForUser; } };
vm.runInNewContext(`${server.slice(judgeStart, judgeEnd)}\nglobalThis.judgeCandidateSupport = judgeCandidateSupport;`, judgeContext);
const sourceSet = [{ title: 'Clinic forms', publisher: 'Fixture', date: '2026-11-18' }];

for (const [label, forcedError] of [
  ['429', Object.assign(new Error('forced provider limit'), { status: 429, httpStatus: 429, code: 'PROVIDER_HTTP_ERROR' })],
  ['timeout', Object.assign(new Error('forced provider timeout'), { name: 'TimeoutError', code: 'ETIMEDOUT' })],
]) {
  callForUser = async () => { throw forcedError; };
  const judged = await judgeContext.judgeCandidateSupport('fixture-user', 'Clinic intake teams', 'Teams cannot reconcile repeat forms.', sourceSet);
  assert.equal(judged.status, 'instrument_error', `${label}: thrown call is an instrument error`);
  assert.equal(judged.reason, '', `${label}: thrown call has no reason`);
  assert.equal(judged.supported, null, `${label}: thrown call has no verdict`);
  assert.equal(Object.hasOwn(judged.evidence.outcome, 'supported'), false, `${label}: thrown call never stores supported:false`);
  assert.doesNotMatch(JSON.stringify(judged.evidence), /forced provider|ETIMEDOUT|PROVIDER_HTTP_ERROR/, `${label}: error text and code are not in candidate evidence`);
}

callForUser = async () => ({ value: { supported: true, reason: 'The source names clinic teams and repeated intake forms.' }, costUsd: 0.0001 });
const judged = await judgeContext.judgeCandidateSupport('fixture-user', 'Clinic intake teams', 'Teams cannot reconcile repeat forms.', sourceSet);
assert.equal(judged.status, 'ok');
assert.equal(judged.supported, true);
assert.match(judged.reason, /clinic teams/i);
assert.equal(judged.evidence.outcome.supported, true);
assert.equal(judged.evidence.outcome.reason, judged.reason);
assert.match(server, /if \(!judge\.supported && judgeStatus === 'ok'\)/, 'only an actual verdict may fail the support check');
console.log('P1 PASS: forced 429 and timeout calls carry no verdict; only the named normal reply carries a verdict and reason. These assertions fail if a thrown judge call stores supported:false.');

const writerStart = server.indexOf('async function writeRunDiagnostic');
const writerEnd = server.indexOf('\nasync function runForUser', writerStart);
assert.ok(writerStart >= 0 && writerEnd > writerStart, 'diagnostic writers exist before run path');
const writerContext = { crypto: { randomUUID: () => 'fixture-candidate-id' }, console: { warn() {} } };
vm.runInNewContext(`${server.slice(writerStart, writerEnd)}\nglobalThis.writeRunDiagnostic = writeRunDiagnostic; globalThis.writeRunCandidateDiagnostics = writeRunCandidateDiagnostics;`, writerContext);
const runRows = [];
for (const record of [
  { id: 'guard-row', stage: 'candidates', failureClass: 'guard', errorCode: 'MONTHLY_AI_LIMIT', httpStatus: 429, errorClass: 'Error', callsUsed: 0, costUsd: 0, guard: 'monthly_ai_cap' },
  { id: 'parse-row', stage: 'candidates', failureClass: 'instrument', errorCode: 'MODEL_CONTENT_JSON_PARSE', httpStatus: 502, errorClass: 'SyntaxError', finishReason: 'length', promptTokens: 9, completionTokens: 80, callsUsed: 1, costUsd: 0.0001 },
]) {
  await writerContext.writeRunDiagnostic({ async query(sql, values) { runRows.push({ sql, values }); } }, {
    id: record.id, userId: 'fixture-user', runExecutionId: 'fixture-run', trigger: 'manual', attempt: 1,
    articles: 10, candidates: 1, valid: 0, dropCounts: {}, outcome: 'request_failure', ...record,
  });
}
assert.equal(runRows.length, 2);
for (const { sql } of runRows) assert.match(sql, /stage, failure_class, error_code, http_status, error_class, finish_reason, prompt_tokens, completion_tokens, calls_used, cost_usd, guard/);
assert.deepEqual(JSON.parse(JSON.stringify(runRows.map(({ values }) => values.slice(-11)))), [
  ['candidates', 'guard', 'MONTHLY_AI_LIMIT', 429, 'Error', null, null, null, 0, 0, 'monthly_ai_cap'],
  ['candidates', 'instrument', 'MODEL_CONTENT_JSON_PARSE', 502, 'SyntaxError', 'length', 9, 80, 1, 0.0001, null],
]);
const candidateRows = [];
await writerContext.writeRunCandidateDiagnostics({ async query(sql, values) { candidateRows.push({ sql, values }); } }, [{
  runExecutionId: 'fixture-run', attempt: 1, candidateIndex: 0, factRefs: [], failedChecks: [], optionDetails: [],
  factTexts: [], dimensionDetails: {}, judgeStatus: 'instrument_error', judgeReason: '',
  g2Evidence: { outcome: { status: 'instrument_error' } },
}]);
assert.match(candidateRows[0].sql, /judge_status, judge_reason/);
assert.deepEqual(JSON.parse(JSON.stringify(candidateRows[0].values.slice(-4))), ['instrument_error', '', '{}', '{}']);
assert.doesNotMatch(JSON.stringify(candidateRows[0].values), /supported:false|provider reply|profile text|API.?KEY/i);
assert.match(schema, /ALTER TABLE run_diagnostics ADD COLUMN IF NOT EXISTS stage text NOT NULL DEFAULT 'candidates'/);
assert.match(schema, /ALTER TABLE run_candidate_diagnostics ADD COLUMN IF NOT EXISTS judge_status text NOT NULL DEFAULT 'not_run'/);
assert.match(schema, /ADD COLUMN IF NOT EXISTS scores jsonb NOT NULL DEFAULT '\{\}'::jsonb/);
assert.match(schema, /ADD COLUMN IF NOT EXISTS pairing jsonb NOT NULL DEFAULT '\{\}'::jsonb/);
assert.match(schema, /attempt integer NOT NULL CHECK \(attempt BETWEEN 1 AND 2\)/);
const runStart = server.indexOf('async function runForUser(');
const runEnd = server.indexOf('\nasync function runDueUsers', runStart);
const runBody = server.slice(runStart, runEnd);
assert.match(runBody, /runStagedGeneration\(/);
assert.doesNotMatch(runBody, /judgeCandidateSupport|validateProblems/);
assert.match(pipeline, /stage: 'candidates', attempt/);
assert.match(pipeline, /stage: 'options', attempt/);
assert.match(server, /failureResult\(429, 'You have used all 30 runs[\s\S]*failureClass: 'guard'/);
console.log('P2 PASS: guard, parse, and candidate writer rows carry cause fields; migration defaults preserve old rows and the attempt bound.');
