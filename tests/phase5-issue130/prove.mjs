import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { createServer } from 'node:http';

const server = await readFile(new URL('../../src/server.js', import.meta.url), 'utf8');
function functionSource(name, nextName) {
  const start = server.indexOf(`function ${name}(`);
  const end = server.indexOf(`\nfunction ${nextName}(`, start);
  assert.ok(start >= 0 && end > start, `${name} exists`);
  return server.slice(start, end);
}

const detailSource = functionSource('searchErrorDetail', 'searchErrorDropCounts');
const dropsSource = functionSource('searchErrorDropCounts', 'rawDiagnosticValue');
const logStart = server.indexOf('function logSearchFailure(');
const logEnd = server.indexOf('\nfunction searchErrorDetail(', logStart);
assert.ok(logStart >= 0 && logEnd > logStart, 'search failure logger exists');
const logSource = server.slice(logStart, logEnd);
const writeStart = server.indexOf('async function writeRunDiagnostic(');
const writeEnd = server.indexOf('\nasync function writeRunCandidateDiagnostics(', writeStart);
assert.ok(writeStart >= 0 && writeEnd > writeStart, 'diagnostic writer exists');
const writeSource = server.slice(writeStart, writeEnd);
const taskStart = server.indexOf('    const searchTask = async ({ topic, geography }) => {');
const taskEnd = server.indexOf('\n    const articleLists =', taskStart);
assert.ok(taskStart >= 0 && taskEnd > taskStart, 'pool search task exists');
const taskSource = server.slice(taskStart, taskEnd).trim().replace(/;$/, '');

const logged = [];
const context = vm.createContext({
  console: { error: (line) => logged.push(JSON.parse(line.slice('Search failed: '.length))) },
  setTimeout: (fn) => fn(),
});
vm.runInContext(`${detailSource}\n${dropsSource}\n${logSource}\nglobalThis.searchErrorDetail=searchErrorDetail; globalThis.searchErrorDropCounts=searchErrorDropCounts; globalThis.logSearchFailure=logSearchFailure;`, context);

const longMessage = `connection refused ${'x'.repeat(400)}`;
const forcedError = Object.assign(new TypeError(longMessage), {
  cause: Object.assign(new Error('socket refused'), { code: 'ECONNREFUSED' }),
});
let failedQueries = 0;
let firstSearchError = null;
let fetchAttempts = 0;
const failingTaskContext = vm.createContext({
  logSearchFailure: context.logSearchFailure,
  searchErrorDetail: context.searchErrorDetail,
  searchArticles: async () => { fetchAttempts += 1; throw forcedError; },
  setTimeout: (fn) => fn(),
  failedQueries,
  firstSearchError,
  runExecutionId: 'proof-execution',
});
vm.runInContext(`${taskSource}\nglobalThis.searchTask=searchTask;`, failingTaskContext);
const failedArticles = await failingTaskContext.searchTask({ topic: 'clinic forms', geography: { query: 'Jakarta' } });
failedQueries = failingTaskContext.failedQueries;
firstSearchError = failingTaskContext.firstSearchError;
assert.equal(failedArticles.length, 0);
assert.equal(fetchAttempts, 2, 'one initial call and one retry remain in place');
assert.equal(failedQueries, 1, 'one query is counted as failed only after both throws');
assert.deepEqual(logged.map(({ attempt }) => attempt), ['first_try', 'retry']);
assert.equal(logged[0].errorClass, 'TypeError');
assert.equal(logged[1].name, 'TypeError');
assert.equal(logged[1].cause, 'ECONNREFUSED');
assert.equal(logged[1].message.length, 300);

const written = [];
const writerContext = vm.createContext({ console: { warn() {} }, JSON });
vm.runInContext(`${writeSource}\nglobalThis.writeRunDiagnostic=writeRunDiagnostic;`, writerContext);
const dropCounts = context.searchErrorDropCounts(context.searchErrorDetail(forcedError), failedQueries);
await writerContext.writeRunDiagnostic({ query: async (sql, params) => { written.push({ sql, params }); } }, {
  id: 'diagnostic-id', userId: 'user-id', runExecutionId: 'proof-execution', trigger: 'manual', attempt: 1,
  articles: 0, candidates: 0, valid: 0, dropCounts, outcome: 'pool_failure', searchesAttempted: 1,
  searchesFailed: failedQueries, placesFound: 0, stage: 'pool', failureClass: 'pool', errorCode: 'SOURCE_POOL_TOO_SMALL',
});
assert.equal(written.length, 1);
assert.match(written[0].sql, /drop_counts/);
const savedDrops = JSON.parse(written[0].params[8]);
assert.equal(savedDrops.search_error_name, 'TypeError');
assert.equal(savedDrops.search_error_cause, 'ECONNREFUSED');
assert.equal(savedDrops.search_error_message.length, 300);
assert.equal(savedDrops.search_error_detail_count, 1);
console.log('PASS forced pool fetch failure: detail is logged and stored in drop_counts; one failed query after two throws.');

const xml = `<rss><channel><item><title>Clinic intake teams update</title><link>https://example.test/story</link><pubDate>Fri, 20 Nov 2026 12:00:00 GMT</pubDate><source>Example News</source></item></channel></rss>`;
const localServer = createServer((_request, response) => {
  response.writeHead(200, { 'content-type': 'application/rss+xml' });
  response.end(xml);
});
await new Promise((resolve) => localServer.listen(0, '127.0.0.1', resolve));
const { port } = localServer.address();
const searchStart = server.indexOf('async function searchArticles(');
const searchEnd = server.indexOf('\nfunction xmlText(', searchStart);
const xmlStart = server.indexOf('function xmlText(');
const xmlEnd = server.indexOf('\nfunction cleanLines(', xmlStart);
assert.ok(searchStart >= 0 && searchEnd > searchStart && xmlStart >= 0 && xmlEnd > xmlStart, 'search parser helpers exist');
const searchContext = vm.createContext({
  fetch: async () => fetch(`http://127.0.0.1:${port}/rss`),
  AbortSignal,
  URL,
  Date,
  dayMs: 24 * 60 * 60 * 1000,
});
vm.runInContext(`${server.slice(searchStart, searchEnd)}\n${server.slice(xmlStart, xmlEnd)}\nglobalThis.searchArticles=searchArticles;`, searchContext);
try {
  const articles = await searchContext.searchArticles('clinic intake', 'Jakarta', new Date('2026-11-21T00:00:00Z'));
  assert.equal(articles.length, 1);
  assert.equal(articles[0].title, 'Clinic intake teams update');
  const successContext = vm.createContext({
    logSearchFailure: context.logSearchFailure,
    searchArticles: (...args) => searchContext.searchArticles(...args, new Date('2026-11-21T00:00:00Z')),
    setTimeout: (fn) => fn(), failedQueries: 0, firstSearchError: null, runExecutionId: 'success-proof',
  });
  vm.runInContext(`${taskSource}\nglobalThis.searchTask=searchTask;`, successContext);
  const successArticles = await successContext.searchTask({ topic: 'clinic intake', geography: { query: 'Jakarta' } });
  assert.equal(successArticles.length, 1);
  assert.equal(successContext.failedQueries, 0);
  assert.equal(successContext.firstSearchError, null);
  assert.equal(Object.keys(context.searchErrorDropCounts(successContext.firstSearchError, successContext.failedQueries)).length, 0);
  console.log('PASS successful local RSS fetch: one article parsed; no error detail recorded.');
} finally {
  await new Promise((resolve, reject) => localServer.close((error) => error ? reject(error) : resolve()));
}
