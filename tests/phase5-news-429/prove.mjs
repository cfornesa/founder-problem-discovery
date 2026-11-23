import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fetchWith429Retry, mapWithConcurrency } from '../../src/search-retry.js';

const response = (status, retryAfter = null) => ({
  status,
  ok: status >= 200 && status < 300,
  headers: { get: (name) => name.toLowerCase() === 'retry-after' ? retryAfter : null },
});

let attempts = 0;
const waits = [];
const recovered = await fetchWith429Retry('https://fixture.test/news', {}, {
  fetchImpl: async () => (++attempts < 3 ? response(429) : response(200)),
  sleep: async (ms) => waits.push(ms),
});
assert.equal(recovered.status, 200);
assert.equal(attempts, 3);
assert.deepEqual(waits, [5000, 15000]);

let retryAfterAttempts = 0;
const retryAfterWaits = [];
await fetchWith429Retry('https://fixture.test/news', {}, {
  fetchImpl: async () => (++retryAfterAttempts === 1 ? response(429, '9') : response(200)),
  sleep: async (ms) => retryAfterWaits.push(ms),
});
assert.deepEqual(retryAfterWaits, [9000], 'Retry-After takes precedence over the default delay when longer');

let active = 0;
let peak = 0;
const results = await mapWithConcurrency(Array.from({ length: 13 }, (_, index) => index), 2, async (item) => {
  active += 1;
  peak = Math.max(peak, active);
  await new Promise((resolve) => setImmediate(resolve));
  active -= 1;
  return item * 2;
});
assert.equal(peak, 2);
assert.deepEqual(results, Array.from({ length: 13 }, (_, index) => index * 2));

let exhaustedAttempts = 0;
const exhaustedWaits = [];
const exhausted = await fetchWith429Retry('https://fixture.test/news', {}, {
  fetchImpl: async () => { exhaustedAttempts += 1; return response(429); },
  sleep: async (ms) => exhaustedWaits.push(ms),
});
assert.equal(exhausted.status, 429);
assert.equal(exhaustedAttempts, 4, 'one initial request plus three 429 retries');
assert.deepEqual(exhaustedWaits, [5000, 15000, 30000]);

const server = await readFile(new URL('../../src/server.js', import.meta.url), 'utf8');
assert.match(server, /if \(error\?\.status === 429[\s\S]*?failedQueries \+= 1;[\s\S]*?return \[\];/);
assert.match(server, /const articleLists = await mapWithConcurrency\(searchTasks, 2, searchTask\)/);
assert.match(server, /outcome: 'pool_failure'[\s\S]*?searchesFailed: failedQueries[\s\S]*?errorCode: 'SOURCE_POOL_TOO_SMALL'/);
assert.match(server, /const strongPool = failedQueries === 0 && articles\.length >= 60/);
console.log('News search 429 proofs passed: two 429s recover with backoff, Retry-After is honored, concurrency stays at two, exhausted 429s count as failures, and the existing source-pool gate remains active.');
