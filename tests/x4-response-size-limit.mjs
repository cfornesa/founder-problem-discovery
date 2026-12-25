import assert from 'node:assert/strict';
import http from 'node:http';
import { performance } from 'node:perf_hooks';
import { readWebsitePages, WEBSITE_REVIEW_MAX_MB } from '../src/website-review.js';

const cap = WEBSITE_REVIEW_MAX_MB * 1024 * 1024;
assert.equal(WEBSITE_REVIEW_MAX_MB, 1);
const records = new Map();
const small = '<html><main>Normal page text.</main></html>';
const server = http.createServer((req, res) => {
  const path = req.url;
  const start = path === '/first'
    ? '<main>First page text.</main><a href="/second">Second</a>'
    : path === '/second' ? '<main>Second page text.</main>' : '<main>Start of large page.</main>';
  if (path === '/small') {
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end(small);
    return;
  }
  const total = path === '/slow' ? 200000000 : cap * 4;
  const record = { sent: 0, closedEarly: false };
  records.set(path, record);
  res.writeHead(200, { 'content-type': 'text/html', 'content-length': total });
  res.write(start);
  record.sent += Buffer.byteLength(start);
  const timer = setInterval(() => {
    const size = Math.min(64000, total - record.sent);
    if (size) {
      res.write(Buffer.alloc(size, 32));
      record.sent += size;
    }
    if (record.sent === total) { clearInterval(timer); res.end(); }
  }, path === '/slow' ? 30 : 2);
  res.on('close', () => {
    clearInterval(timer);
    record.closedEarly = record.sent < total;
  });
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
// The production guard rejects loopback. Map a permitted test address to the
// local socket only at the HTTP transport boundary. The pinned reader runs.
const originalRequest = http.request;
http.request = function (options, ...args) {
  assert.equal(options.hostname, 'review.test');
  return originalRequest.call(this, { ...options, lookup: (_host, opts, cb) =>
    opts?.all ? cb(null, [{ address: '127.0.0.1', family: 4 }]) : cb(null, '127.0.0.1', 4) }, ...args);
};
const base = `http://review.test:${port}`;
const options = { resolveImpl: async () => ['192.0.2.1'] };
async function read(path, extra = {}) {
  return readWebsitePages(base + path, { ...options, ...extra });
}
async function closed(path) {
  for (let i = 0; i < 100 && !records.get(path)?.closedEarly; i++)
    await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(records.get(path)?.closedEarly, true, path);
}
try {
  const large = await read('/large');
  assert.equal(large.outcomes[0].outcome, 'read');
  assert.match(large.pages[0].text, /^Start of large page\./);
  await closed('/large');
  console.log('P1 PASS: partial text and early connection close');

  const pinned = await read('/small');
  const unpinned = await read('/small', { fetchImpl: async () => fetch(`http://127.0.0.1:${port}/small`) });
  assert.deepEqual(pinned, unpinned);
  assert.equal(pinned.pages[0].text, 'Normal page text.');
  console.log('P2 PASS: same result as unpinned small page');

  const start = performance.now();
  const slow = await read('/slow');
  const elapsed = performance.now() - start;
  assert.equal(slow.outcomes[0].outcome, 'read');
  assert.ok(elapsed < 6000, `Slow read took ${elapsed} ms`);
  await closed('/slow');
  console.log(`P3 PASS: capped slow read in ${Math.round(elapsed)} ms`);

  const crawl = await read('/first');
  assert.equal(crawl.pages.length, 2);
  assert.deepEqual(crawl.outcomes.map(item => item.outcome), ['read', 'read']);
  assert.match(crawl.pages[1].text, /^Second page text\./);
  await closed('/first');
  await closed('/second');
  console.log('P4 PASS: both crawl responses closed early');
} finally {
  http.request = originalRequest;
  await new Promise(resolve => server.close(resolve));
}
