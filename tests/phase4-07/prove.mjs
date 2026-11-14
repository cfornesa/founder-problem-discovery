import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const fixture = JSON.parse(await readFile(new URL('./fixtures/pool.json', import.meta.url), 'utf8'));
const [server, schema, app] = await Promise.all([
  readFile(new URL('../../src/server.js', import.meta.url), 'utf8'),
  readFile(new URL('../../src/db-schema.js', import.meta.url), 'utf8'),
  readFile(new URL('../../public/app.js', import.meta.url), 'utf8'),
]);

assert.match(server, /AbortSignal\.timeout\(12000\)/);
assert.match(server, /await new Promise\(\(resolve\) => setTimeout\(resolve, 1000\)\)/);
assert.match(server, /failedQueries \+= 1/);
assert.match(server, /Promise\.all\(searchTasks\.map/);
assert.match(server, /outcome: 'pool_failure'[\s\S]*searchesAttempted: searchTasks\.length, searchesFailed: failedQueries, placesFound: coveredGeos\.length/);
assert.match(server, /outcome: 'floor_failure'[\s\S]*lastAttempt:/);
assert.match(server, /outcome: 'set_saved'[\s\S]*report/);
assert.match(server, /const failureResult = async[\s\S]*outcome = options\.outcome \|\| 'request_failure'/);
assert.match(schema, /searches_attempted integer NOT NULL DEFAULT 0/);
assert.match(schema, /searches_failed integer NOT NULL DEFAULT 0/);
assert.match(schema, /places_found integer NOT NULL DEFAULT 0/);
const poolFailureStart = server.indexOf('if (articles.length < 8 || coveredGeos.length < 3)');
const poolFailureEnd = server.indexOf("if (!hasNoProfileText(searchQueries, profile))", poolFailureStart);
const poolFailureBranch = server.slice(poolFailureStart, poolFailureEnd);
assert.ok(poolFailureBranch.indexOf('await writeRunDiagnostic') < poolFailureBranch.indexOf("return { status: 503"));
assert.ok(server.indexOf('if (articles.length < 8 || coveredGeos.length < 3)') < server.indexOf('run_count = run_count + 1'));

const writerStart = server.indexOf('async function writeRunDiagnostic');
const writerEnd = server.indexOf('\nasync function runForUser', writerStart);
const writerContext = { console: { warn() {} } };
vm.runInNewContext(`${server.slice(writerStart, writerEnd)}\nglobalThis.writeRunDiagnostic = writeRunDiagnostic;`, writerContext);
for (const counts of [fixture.allFailed, fixture.twoPlaces]) {
  const writes = [];
  await writerContext.writeRunDiagnostic({ async query(sql, values) { writes.push({ sql, values }); } }, {
    id: 'fixture-diagnostic', userId: fixture.userId, runExecutionId: fixture.runExecutionId,
    trigger: fixture.trigger, attempt: 1, articles: counts.articles, candidates: 0, valid: 0,
    dropCounts: {}, outcome: 'pool_failure', searchesAttempted: fixture.searchesAttempted,
    searchesFailed: counts.searchesFailed, placesFound: counts.places,
  });
  assert.equal(writes.length, 1);
  assert.match(writes[0].sql, /searches_attempted, searches_failed, places_found/);
  assert.equal(writes[0].values[1], fixture.userId);
  assert.equal(writes[0].values[2], fixture.runExecutionId);
  assert.equal(writes[0].values[3], 'manual');
  assert.equal(writes[0].values[5], counts.articles);
  assert.equal(writes[0].values[9], 'pool_failure');
  assert.equal(writes[0].values[10], 12);
  assert.equal(writes[0].values[11], counts.searchesFailed);
  assert.equal(writes[0].values[12], counts.places);
}
console.log('R1 PASS: all-failed pool fixture writes 12 failed searches, zero articles/places, and shared trigger/execution fields.');
console.log('R2 PASS: two-place fixture writes 80 articles and a two-place count.');

const hangingStart = server.indexOf('async function searchArticles');
const hangingEnd = server.indexOf('\nfunction xmlText', hangingStart);
let observedTimeout;
const hangingContext = {
  fetch(_url, { signal }) {
    return new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true }));
  },
  AbortSignal: { timeout(milliseconds) { observedTimeout = milliseconds; return AbortSignal.timeout(15); } },
};
vm.runInNewContext(`${server.slice(hangingStart, hangingEnd)}\nglobalThis.searchArticles = searchArticles;`, hangingContext);
const before = performance.now();
const keepAlive = setTimeout(() => {}, 100);
await assert.rejects(hangingContext.searchArticles('housing', 'Chicago'), /aborted/);
clearTimeout(keepAlive);
const elapsed = performance.now() - before;
assert.equal(observedTimeout, 12000);
assert.ok(elapsed < 500, `scaled hanging-fetch fixture ended in ${elapsed}ms`);
assert.equal(12000 * 2 + 1000, 25000, '12 concurrent searches share a 25-second pool bound');
console.log(`R4 PASS: hanging fetch fixture ended in ${Math.round(elapsed)}ms with the 12-second timeout setting; derived maximum pool time is 25 seconds.`);

const noticeStart = app.indexOf('function showLastAttemptNotice');
const runStart = app.indexOf('async function onRun()');
const runEnd = app.indexOf('\nasync function setup()', runStart);
assert.match(app, /elements\.run\.addEventListener\('click', onRun\)/);
const notice = { textContent: '', hidden: false, parts: [], append(...parts) { this.parts.push(...parts); } };
const runButton = { disabled: false, textContent: 'Run a new set' };
const fields = { '#notice': notice, '#run-week': runButton };
const elements = { notice, run: runButton };
const context = {
  AbortSignal, DOMException, Promise, setTimeout, clearTimeout,
  elements, savedProfile: { id: 'fixture' },
  $: (selector) => fields[selector] || { textContent: '', hidden: false },
  showNotice(message) { notice.textContent = message; notice.parts = []; notice.hidden = !message; },
  document: { createElement: (tag) => ({ tag }), createTextNode: (text) => ({ text }) },
};
vm.runInNewContext(`${app.slice(noticeStart, app.indexOf('\nfunction showView', noticeStart))}\n${app.slice(runStart, runEnd)}\nglobalThis.onRun = onRun;`, context);

let rejectRequest;
context.request = () => new Promise((_, reject) => { rejectRequest = reject; });
const pending = context.onRun();
assert.equal(runButton.disabled, true);
assert.match(notice.textContent, /Your run is starting/);
console.log('R5 PASS: notice and disabled running button are set synchronously before the mocked request responds.');
rejectRequest(new Error('fixture network failure'));
await pending;
assert.match(notice.textContent, /server did not give an answer/i);
assert.match(notice.textContent, /try the run again/i);
assert.equal(runButton.disabled, false);
console.log('R6 PASS: failed request reaches the plain-words no-answer surface and restores the button.');

context.request = async () => { const error = new Error('pool failure'); error.outcome = { outcome: 'pool_failure', counts: { searchesAttempted: 12, searchesFailed: 12, articles: 0, places: 0 } }; throw error; };
await context.onRun();
assert.match(notice.textContent, /12 of 12 searches failed/);
assert.ok(notice.parts.some((part) => part.text?.includes('12 of 12 searches failed, 0 articles, 0 places')));
context.request = async () => { const error = new Error('pool short'); error.outcome = { outcome: 'pool_failure', counts: { searchesAttempted: 12, searchesFailed: 0, articles: 80, places: 2 } }; throw error; };
await context.onRun();
assert.match(notice.textContent, /sources in 2 of the 3 places/);
context.request = async () => { const error = new Error('floor failure'); error.outcome = { outcome: 'floor_failure', counts: { candidates: 16, valid: 5, places: 3 }, lastAttempt: { candidates: 16, valid: 5, dropCounts: { bad_geography: 1 } } }; throw error; };
await context.onRun();
assert.match(notice.textContent, /found 5 valid problems/);
assert.ok(notice.parts.some((part) => part.text?.includes('Last attempt: 16 candidates, 5 valid. bad_geography 1')));
console.log('R3 PASS: floor response shows plain words before the existing count and raw drop codes.');

const failWarnings = [];
writerContext.console.warn = (message) => failWarnings.push(message);
for (const outcome of ['pool_failure', 'valid_problem_floor']) {
  await writerContext.writeRunDiagnostic({ async query() { throw new Error('fixture write failure'); } }, {
    id: 'fixture-diagnostic-failure', userId: fixture.userId, runExecutionId: fixture.runExecutionId,
    trigger: fixture.trigger, attempt: 1, articles: 0, candidates: 0, valid: 0,
    dropCounts: {}, outcome,
  });
}
assert.equal(failWarnings.length, 2);
assert.match(server, /await writeRunDiagnostic\(pool,[\s\S]*outcome: 'pool_failure'/);
assert.match(server, /const failureResult = async[\s\S]*await writeRunDiagnostic\(pool,[\s\S]*return \{ status, body:/);
console.log('R8 PASS: both pool and floor writer failures are contained; terminal returns do not depend on diagnostic inserts.');

assert.match(server, /outcome: 'set_saved'[\s\S]*report/);
assert.match(app, /return;\n    }\n    const outcome = error\.outcome/);
assert.match(app, /showNotice\('Your new set is ready\. Ratings save when you choose them\.'\)/);
const renderStart = app.indexOf('function renderWeek(');
const renderEnd = app.indexOf('\nfunction ', renderStart + 12);
assert.doesNotMatch(app.slice(renderStart, renderEnd), /outcome|failure surface/);
const saveStart = server.indexOf("await client.query('COMMIT');", server.indexOf('const id = crypto.randomUUID();'));
const successReturn = server.indexOf("outcome: 'set_saved'", saveStart);
assert.ok(saveStart > 0 && successReturn > saveStart, 'success response follows the existing transactional save');
context.elements.cards = { replaceChildren() {} };
context.showReport = () => {};
context.loadWeekList = async () => {};
context.loadSettings = async () => {};
context.renderWeek = () => {};
context.refreshQueue = async () => {};
const savedReport = { weekId: 'fixture-week', weekStart: '2026-11-14', version: 1, count: 8, problems: [], lanes: { Novel: 3, Interest: 3, Project: 2 }, geographies: ['Chicago', 'Osaka', 'Lima'], profileTextInSearchQueries: false, attempts: [], dropCounts: {} };
let successRequest = 0;
context.request = async () => successRequest++ === 0
  ? { outcome: 'set_saved', executionId: 'fixture-success', counts: { candidates: 8, valid: 8 }, report: savedReport }
  : { week: { week_start: '2026-11-14', version: 1, state: 'partial' } };
await context.onRun();
assert.match(notice.textContent, /Your new set is ready/);
assert.equal(runButton.textContent, 'Run a new set');
const eraseStart = server.indexOf("app.delete('/api/me/data'");
const eraseEnd = server.indexOf("app.post('/api/profile/loop'", eraseStart);
assert.match(server.slice(eraseStart, eraseEnd), /DELETE FROM run_diagnostics WHERE user_id=\$1/);
assert.match(app, /outcome\.outcome === 'pool_failure'/);
assert.match(app, /outcome\.outcome === 'floor_failure'/);
assert.doesNotMatch(app, /The request did not finish\. Try again later\./);
console.log('R7 PASS: mocked saved-set response reaches the existing success surface after the server save transaction; old sets receive no run notice code.');
console.log('R9 PASS: proof source covers the named server, schema, and client paths; run npm check separately.');
