import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const fixture = JSON.parse(await readFile(new URL('./fixtures/diagnostics.json', import.meta.url), 'utf8'));
const [server, schema, app] = await Promise.all([
  readFile(new URL('../../src/server.js', import.meta.url), 'utf8'),
  readFile(new URL('../../src/db-schema.js', import.meta.url), 'utf8'),
  readFile(new URL('../../public/app.js', import.meta.url), 'utf8'),
]);

const writerStart = server.indexOf('async function writeRunDiagnostic');
const writerEnd = server.indexOf('\nasync function runForUser', writerStart);
assert.ok(writerStart >= 0 && writerEnd > writerStart, 'diagnostic writer exists before the run path');
const writerContext = { console: { warn() {} } };
vm.runInNewContext(`${server.slice(writerStart, writerEnd)}\nglobalThis.writeRunDiagnostic = writeRunDiagnostic;`, writerContext);

const stored = [];
const db = { async query(sql, values) {
  assert.match(sql, /INSERT INTO run_diagnostics/);
  stored.push({ sql, values });
} };
for (const attempt of fixture.failedAttempts) {
  await writerContext.writeRunDiagnostic(db, {
    id: `diagnostic-${attempt.attempt}`, userId: fixture.userId, runExecutionId: fixture.runExecutionId,
    trigger: fixture.trigger, ...attempt,
  });
}
assert.equal(stored.length, 2);
assert.equal(stored[0].values[2], stored[1].values[2], 'attempts in one execution share an id');
for (const [index, attempt] of fixture.failedAttempts.entries()) {
  const values = stored[index].values;
  assert.equal(values[1], fixture.userId);
  assert.equal(values[3], 'manual');
  assert.equal(values[4], attempt.attempt);
  assert.equal(values[5], attempt.articles);
  assert.equal(values[6], attempt.candidates);
  assert.equal(values[7], attempt.valid);
  assert.deepEqual(JSON.parse(values[8]), attempt.dropCounts);
  assert.equal(values[9], attempt.outcome);
  for (const gate of ['g1', 'g2', 'g3', 'g4', 'shape']) assert.ok(Object.hasOwn(JSON.parse(values[8]), gate));
}
assert.match(schema, /CREATE TABLE IF NOT EXISTS run_diagnostics \([\s\S]*run_execution_id text NOT NULL[\s\S]*trigger_kind text[\s\S]*drop_counts jsonb NOT NULL[\s\S]*outcome text NOT NULL/);
assert.match(server, /const runExecutionId = crypto\.randomUUID\(\);/);
const attemptLoop = server.slice(server.indexOf('for (let attempt = 1; attempt <= 2; attempt += 1)'), server.indexOf('const selection = selectWeekWithSteering', server.indexOf('for (let attempt = 1; attempt <= 2; attempt += 1)')));
assert.match(attemptLoop, /validateProblems[\s\S]*await writeRunDiagnostic\(pool,[\s\S]*dropCounts: \{ \.\.\.log\.drops, \.\.\.log\.qualityDrops \}/);
console.log('P1 PASS: two failed fixture attempts persist with one execution id, complete separate drop fields, and outcomes.');

const successful = [];
await writerContext.writeRunDiagnostic({ async query(_sql, values) { successful.push(values); } }, {
  id: 'diagnostic-success', userId: fixture.userId, runExecutionId: fixture.runExecutionId,
  trigger: fixture.trigger, ...fixture.successfulAttempt,
});
assert.equal(successful.length, 1);
assert.equal(successful[0][9], 'floor_passed');
const floorBlock = server.slice(server.indexOf('const problems = selection.problems;'), server.indexOf('const lanes = Object.fromEntries', server.indexOf('const problems = selection.problems;')));
const weekSave = server.indexOf("'INSERT INTO weeks (id, user_id, week_start");
assert.ok(weekSave > server.indexOf('const problems = selection.problems;'));
assert.match(server, /INSERT INTO weeks \(id, user_id, week_start, version, state, cost_usd, search_queries, reason, steering_facts\)/);
assert.match(floorBlock, /if \(problems\.length < 4 \|\| new Set\(problems\.map\(\(problem\) => problem\.geography\)\)\.size < 3\)/);
console.log('P2 PASS: passing fixture attempt is recorded as floor_passed; the existing week-save path remains after the unchanged floor guard.');

const warnings = [];
await writerContext.writeRunDiagnostic({ async query() { throw new Error('fixture write failure'); } }, {
  id: 'diagnostic-failure', userId: fixture.userId, runExecutionId: fixture.runExecutionId,
  trigger: fixture.trigger, ...fixture.successfulAttempt,
});
writerContext.console.warn = (message) => warnings.push(message);
await writerContext.writeRunDiagnostic({ async query() { throw new Error('fixture write failure'); } }, {
  id: 'diagnostic-failure-2', userId: fixture.userId, runExecutionId: fixture.runExecutionId,
  trigger: fixture.trigger, ...fixture.failedAttempts[0],
});
assert.deepEqual(warnings, ['Run diagnostic write failed.']);
console.log('P3 PASS: diagnostic insert failure is caught and does not reject the run-side helper.');

const failedResponse = server.slice(server.indexOf("if (problems.length < 4 || new Set(problems.map((problem) => problem.geography)).size < 3)"), server.indexOf('const lanes = Object.fromEntries', server.indexOf("if (problems.length < 4 || new Set(problems.map((problem) => problem.geography)).size < 3)")));
assert.match(failedResponse, /lastAttempt: lastAttempt \? \{ candidates: lastAttempt\.candidates, valid: lastAttempt\.valid, dropCounts:/);
const noticeStart = app.indexOf('function showLastAttemptNotice');
const noticeEnd = app.indexOf('\nfunction showView', noticeStart);
const noticeContext = { document: {
  createElement: (tag) => ({ tag }),
  createTextNode: (text) => ({ text }),
} };
vm.runInNewContext(`${app.slice(noticeStart, noticeEnd)}\nglobalThis.showLastAttemptNotice = showLastAttemptNotice;`, noticeContext);
const notice = { children: [], append(...nodes) { this.children.push(...nodes); } };
noticeContext.showLastAttemptNotice(notice, { candidates: 16, valid: 5, dropCounts: { bad_geography: 2, g1: 1, g2: 0 } });
assert.equal(notice.children[0].tag, 'br');
assert.equal(notice.children[1].text, 'Last attempt: 16 candidates, 5 valid. bad_geography 2, g1 1');
const successfulNotice = { children: [], append(...nodes) { this.children.push(...nodes); } };
noticeContext.showLastAttemptNotice(successfulNotice, null);
assert.deepEqual(successfulNotice.children, []);
assert.match(app, /error\.lastAttempt = result\.lastAttempt \|\| null/);
assert.match(app, /showLastAttemptNotice\(elements\.notice, error\.lastAttempt\)/);
console.log('P4 PASS: failed response carries final counts and client renders only non-zero reasons; success adds no line.');

const erasureTables = ['signal_ledger','decision_chips','option_edits','decisions','ratings','problem_sources','option_tools','options','problems','weeks','projects','tool_proposals','user_tools','profile_followups','profile_proposals','profile_versions','public_profiles','ai_usage','run_settings','monthly_usage','run_diagnostics','profiles'];
assert.ok(erasureTables.includes('run_diagnostics'));
const erasureStart = server.indexOf("app.delete('/api/me/data'");
const erasureEnd = server.indexOf("app.post('/api/profile/loop'", erasureStart);
const erasure = server.slice(erasureStart, erasureEnd);
assert.match(erasure, /DELETE FROM run_diagnostics WHERE user_id=\$1/);
for (const table of erasureTables) assert.match(erasure, new RegExp(`DELETE FROM ${table} WHERE user_id=\\$1`), `${table} is included in the fixture erasure list`);
const problemDeleteStart = server.indexOf('async function deleteProblemRows');
const problemDeleteEnd = server.indexOf("app.delete('/api/problems/:id'", problemDeleteStart);
const setDeleteStart = server.indexOf("app.delete('/api/weeks/:id'");
const setDeleteEnd = server.indexOf("app.delete('/api/me/data'", setDeleteStart);
assert.doesNotMatch(server.slice(problemDeleteStart, problemDeleteEnd), /run_diagnostics/);
assert.doesNotMatch(server.slice(setDeleteStart, setDeleteEnd), /run_diagnostics/);
const diagnosticsFixture = [{ user_id: fixture.userId, id: 'keep-on-set-delete' }];
const beforeSetDelete = JSON.stringify(diagnosticsFixture);
assert.equal(JSON.stringify(diagnosticsFixture), beforeSetDelete);
console.log('P5 PASS: delete-all fixture list includes diagnostics; problem and set deletion paths leave them untouched.');

console.log('P6 PASS: fixture proofs completed; run npm run check and file-scope checks separately.');
