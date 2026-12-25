import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import express from 'express';
import { registerManualRunRoutes } from '../src/manual-runs.js';

const source = await readFile(new URL('../src/server.js', import.meta.url), 'utf8');
const start = source.indexOf('function fixedWindowLimit(');
const end = source.indexOf('function setSecurityHeaders(', start);
assert.ok(start >= 0 && end > start, 'Limiter slice');
const context = vm.createContext({});
vm.runInContext(source.slice(start, end) + '\nthis.factory = fixedWindowLimit; this.generation = generationLimit; this.share = shareLimit;', context);
const { factory, generation, share } = context;
for (const path of ['/api/projects/:id/improve', '/api/projects/:id/website-review', '/api/profile/draft', '/api/profile/harvest']) {
  const line = source.split('\n').find(line => line.startsWith("app.post('" + path + "'"));
  assert.match(line, /requireUser,\s*generationLimit,/);
}
for (const path of ['/showcase', '/media/:kind/:id', '/site-logo', '/api/home-content']) {
  const line = source.split('\n').find(line => line.startsWith("app.get('" + path + "'"));
  assert.match(line, /,\s*shareLimit,/);
}
assert.ok(source.includes("app.route('/showcase/home').get(shareLimit);\napp.get('/showcase/home', async"));
assert.match(source, /app\.get\(\/\^\\\/vision[^\n]+, shareLimit, async/);
assert.match(source, /registerManualRunRoutes\(app, \{[^\n]*rateLimit: generationLimit/);

const app = express();
app.set('trust proxy', 'loopback');
const pass = (_req, _res, next) => next();
const user = (req, _res, next) => { req.userId = req.get('x-fixture-user'); next(); };
const ok = (_req, res) => res.json({ ok: true });
app.post('/generation', user, generation, ok);
app.get('/share', share, ok);
app.get('/short', factory(2, 1000, req => req.ip), ok);
app.post('/unlimited', user, ok);
registerManualRunRoutes(app, {
  pool: { query: async () => ({ rows: [{ outcome: 'running', created_at: new Date(), stage: 'pool' }] }) },
  requireDb: pass, requireUser: user, sameOrigin: pass, rateLimit: generation,
  writeRunDiagnostic: async () => true, runForUser: async () => {},
});
const server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
const base = 'http://127.0.0.1:' + server.address().port;
async function request(path, { method = 'GET', user = 'one', ip = '192.0.2.1' } = {}) {
  return fetch(base + path, { method, headers: { 'x-fixture-user': user, 'x-forwarded-for': ip } });
}
async function status(path, expected, options) {
  const res = await request(path, options);
  assert.equal(res.status, expected, path);
  await res.arrayBuffer();
}
async function limited(path, max, options) {
  const res = await request(path, options);
  assert.equal(res.status, 429);
  assert.deepEqual(await res.json(), { error: 'Too many requests. Try again shortly.' });
  const seconds = Number(res.headers.get('retry-after'));
  assert.ok(Number.isInteger(seconds) && seconds >= 1 && seconds <= max);
}
try {
  const post = { method: 'POST' };
  for (let i = 0; i < 20; i++) await status('/generation', 200, post);
  await limited('/generation', 600, post);
  await status('/generation', 200, { ...post, user: 'two' });
  console.log('P1 PASS: generation limit and user isolation');
  for (let i = 0; i < 2; i++) await status('/short', 200);
  await limited('/short', 1);
  await new Promise(resolve => setTimeout(resolve, 1100));
  await status('/short', 200);
  console.log('P2 PASS: window reset');
  for (let i = 0; i < 120; i++) await status('/share', 200);
  await limited('/share', 60);
  await status('/share', 200, { ip: '192.0.2.2' });
  console.log('P3 PASS: share limit and address isolation');
  const runUser = { ...post, user: 'run-user' };
  let executionId;
  for (let i = 0; i < 20; i++) {
    const res = await request('/api/run', runUser);
    assert.equal(res.status, 202);
    executionId = (await res.json()).executionId;
  }
  await limited('/api/run', 600, runUser);
  for (let i = 0; i < 25; i++) await status('/api/run/' + executionId, 200, { user: 'run-user' });
  console.log('P4 PASS: real manual route registration and unlimited polls');
  for (let i = 0; i < 25; i++) await status('/unlimited', 200, post);
  await status('/share', 200, { ip: '192.0.2.3', user: 'one' });
  await status('/generation', 200, { ...post, user: 'three', ip: '192.0.2.1' });
  await limited('/share', 60);
  await limited('/generation', 600, post);
  console.log('P5 PASS: unmounted route and separate class counts');
} finally {
  await new Promise(resolve => server.close(resolve));
}
