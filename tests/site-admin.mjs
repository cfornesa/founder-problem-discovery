import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import pg from 'pg';
import { ensureSchema } from '../src/db-schema.js';
import { readContent, saveContent } from '../src/site-content.js';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const port = 43000 + Math.floor(Math.random() * 10000);
const base = `http://127.0.0.1:${port}`;
let server;
try {
  await ensureSchema(pool);
  const content = await readContent(pool);
  await saveContent(pool, { ...content, appearance: 'night' });
  server = spawn(process.execPath, ['src/server.js'], {
    env: { ...process.env, PORT: String(port), NODE_ENV: 'test', ALLOW_LOCAL_TEST_USER: 'true' },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  let errors = '';
  server.stderr.on('data', chunk => { errors += chunk; });
  let response;
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) throw new Error(errors);
    try {
      response = await fetch(`${base}/admin`);
      if (response.ok) break;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(response?.ok, errors);
  const admin = await response.text();
  assert.match(admin, /<meta name="site-appearance" content="night">/);
  assert.match(admin, /<script src="\/theme\.js\?v=[a-f0-9]+"><\/script>/);
  assert.match(admin, /<script src="\/admin\.js\?v=[a-f0-9]+" defer><\/script>/);
  assert.match(admin, /id="home-content-panel"[^>]* hidden/);
  assert.match(admin, /<label for="content-appearance">Site appearance<\/label>/);
  assert.doesNotMatch(await (await fetch(`${base}/app`)).text(), /home-content-panel/);
  const source = await readFile(new URL('../src/server.js', import.meta.url), 'utf8');
  assert.ok(source.includes("app.get('/admin', (_req, res, next) => servePage('admin.html', res, next));"));
  console.log('Admin page, stored appearance, versions, dashboard and route PASS.');
} finally {
  if (server && server.exitCode === null) {
    server.kill('SIGTERM');
    await new Promise(resolve => server.once('exit', resolve));
  }
  await pool.end();
}

const script = await readFile(new URL('../public/admin.js', import.meta.url), 'utf8');
for (const text of [
  'The logo is too large. Choose an image under about 0.25 MB.',
  'Home page text saved. Logo updated.',
  'Home page text saved. Logo removed.',
]) assert.ok(script.includes(text));
const content = {
  heroTitle: 'Title', tagline: 'Tag', introText: 'Intro', showcaseLinkText: 'Link',
  showcaseOn: 'true', appearance: 'day', logo: 'data:image/png;base64,YQ==', logoDisplay: 'both',
};
async function harness({ user = true, ok = true, key = true, loadFails = false } = {}) {
  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) elements.set(id, {
      hidden: id === '#home-content-panel', events: {}, textContent: '', children: [],
      addEventListener(name, fn) { this.events[name] = fn; },
      removeAttribute(name) { delete this[name]; },
      append(node) { this.children.push(node); },
    });
    return elements.get(id);
  }
  const calls = [];
  const clerk = {
    user: user ? { id: 'owner' } : null,
    session: { getToken: async () => 'stub-token' },
    load: async () => { if (loadFails) throw new Error('load'); },
  };
  const document = { querySelector: element, createElement: () => ({}) };
  const fetch = async (path, options) => {
    calls.push({ path, options });
    return { ok, json: async () => ok ? content : { error: 'Denied' } };
  };
  vm.runInNewContext(script, {
    document, fetch, FormData,
    window: { APP_CONFIG: key ? { clerkPublishableKey: 'stub' } : {}, Clerk: clerk },
  });
  await new Promise(resolve => setImmediate(resolve));
  return { element, calls };
}
const success = await harness();
assert.equal(success.element('#home-content-panel').hidden, false);
assert.equal(success.element('#admin-note').hidden, true);
for (const [id, value] of Object.entries({
  'content-hero-title': 'Title', 'content-tagline': 'Tag', 'content-intro': 'Intro',
  'content-showcase-link': 'Link', 'content-appearance': 'day', 'content-logo-display': 'both',
})) assert.equal(success.element('#' + id).value, value);
assert.equal(success.element('#content-showcase-on').checked, true);
assert.equal(success.element('#content-logo-preview').src, '/site-logo');
const button = {};
await success.element('#home-content-form').events.submit({
  preventDefault() {}, currentTarget: { querySelector: () => button },
});
assert.equal(success.calls[1].path, '/api/site-content');
assert.equal(success.calls[1].options.method, 'POST');
assert.equal(success.calls[1].options.headers.Authorization, 'Bearer stub-token');
assert.deepEqual(JSON.parse(success.calls[1].options.body), content);
assert.equal(success.element('#home-content-status').textContent, 'Home page text saved.');
assert.equal(button.disabled, false);
const denied = await harness({ ok: false });
assert.equal(denied.element('#home-content-panel').hidden, true);
assert.equal(denied.element('#admin-note-text').textContent, 'This page is for the site admin. Your account cannot open the site controls.');
const signedOut = await harness({ user: false });
assert.equal(signedOut.element('#admin-note-text').textContent, 'Sign in with the admin account to use this page.');
assert.equal(signedOut.element('#admin-note').children[0].href, '/app');
assert.equal(signedOut.calls.length, 0);
for (const options of [{ key: false }, { loadFails: true }]) {
  const unavailable = await harness(options);
  assert.equal(unavailable.element('#home-content-panel').hidden, true);
  assert.equal(unavailable.element('#admin-note-text').textContent, 'Sign-in is not available on this page. Open the dashboard to sign in.');
}
console.log('Admin access states, field loading and eight-field save harness PASS.');
