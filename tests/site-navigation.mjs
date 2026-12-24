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
  assert.equal(content.logoDisplay, 'name');
  assert.equal(content.logo, '');
  for (const change of [{ logoDisplay: 'invalid' }, { logo: 'data:image/bmp;base64,YQ==' }]) {
    await assert.rejects(() => saveContent(pool, { ...content, ...change }), { status: 400, message: 'Use plain text within the field limits.' });
  }
  assert.deepEqual(await readContent(pool), content);

  const owner = 'local-test-user';
  await pool.query("INSERT INTO weeks(id,user_id,week_start,state) VALUES('nav-week',$1,'2026-12-21','ready')", [owner]);
  for (let i = 0; i < 4; i++) {
    const id = `nav-problem-${i}`;
    await pool.query(`INSERT INTO problems(id,week_id,user_id,title,who_has_it,statement,gate_facts,lane,geography,lead_article,direction,deliverable,first_move)
      VALUES($1,'nav-week',$2,'Title','Founder','Problem','["skill"]','Novel','Local','{}','Direction','Deliverable','First move')`, [id, owner]);
    await pool.query(`INSERT INTO problem_sources(id,user_id,problem_id,title,type,link) VALUES($1,$2,$3,'Source','news_article','https://example.test/source')`, [`source-${i}`, owner, id]);
    for (const [position, role] of ['strong', 'unusual', 'wild'].entries()) {
      await pool.query(`INSERT INTO options(id,user_id,problem_id,role,origin,position,text) VALUES($1,$2,$3,$4,'model',$5,'Option')`, [`option-${i}-${role}`, owner, id, role, position]);
    }
  }
  server = spawn(process.execPath, ['src/server.js'], {
    env: { ...process.env, PORT: String(port), NODE_ENV: 'test', ALLOW_LOCAL_TEST_USER: 'true', PUBLIC_SHOWCASE_USER_ID: owner },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  let errors = '';
  server.stderr.on('data', chunk => { errors += chunk; });
  let response;
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) throw new Error(errors);
    try {
      response = await fetch(`${base}/api/home-content`);
      if (response.ok) break;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(response?.ok, errors);
  const home = await response.json();
  assert.equal(home.logoDisplay, 'name');
  assert.equal(home.hasLogo, 'false');
  assert.equal('logo' in home, false);
  assert.equal((await fetch(`${base}/site-logo`)).status, 404);
  for (const path of ['/', '/app', '/admin', '/showcase']) {
    const page = await fetch(base + path);
    assert.equal(page.status, 200, path);
    const html = await page.text();
    assert.match(html, /<header class="site-navigation">/);
    assert.match(html, /class="site-brand" href="\/"/);
    assert.match(html, /href="\/nav\.css(?:\?v=[a-f0-9]+)?"/);
    assert.match(html, /src="\/nav\.js(?:\?v=[a-f0-9]+)?"/);
    if (path === '/admin') {
      for (const id of ['content-logo', 'content-logo-preview', 'remove-content-logo', 'content-logo-display']) {
        assert.ok(html.includes(`id="${id}"`), id);
      }
    }
  }
  const logo = 'data:image/png;base64,YQ==';
  await saveContent(pool, { ...content, logo, logoDisplay: 'both' });
  const image = await fetch(`${base}/site-logo`);
  assert.equal(image.status, 200);
  assert.match(image.headers.get('content-type'), /^image\/png/);
  assert.equal(image.headers.get('cache-control'), 'public, max-age=300');
  assert.equal(image.headers.get('content-security-policy'), "script-src 'none'");
  assert.equal(await image.text(), 'a');
  console.log('Served navigation, logo route and validation PASS.');
} finally {
  if (server && server.exitCode === null) {
    server.kill('SIGTERM');
    await new Promise(resolve => server.once('exit', resolve));
  }
  await pool.end();
}

// Run the shared browser script with a minimal DOM and controlled responses.
const script = await readFile(new URL('../public/nav.js', import.meta.url), 'utf8');
class Element {
  constructor(tag) { this.tag = tag; this.children = []; this.attributes = {}; this.events = {}; }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  addEventListener(name, fn) { this.events[name] = fn; }
  setAttribute(name, value) { this.attributes[name] = value; }
  getAttribute(name) { return this.attributes[name]; }
}
async function harness(mode, hasLogo, signedIn) {
  const brand = new Element('a');
  const menu = new Element('ul');
  const toggle = new Element('button');
  toggle.setAttribute('aria-expanded', 'false');
  const shell = { querySelector: selector => ({ '.site-brand': brand, '.site-menu': menu, '.site-menu-toggle': toggle })[selector] };
  const events = {};
  const document = {
    addEventListener: (name, fn) => { events[name] = fn; },
    querySelector: () => shell,
    createElement: tag => new Element(tag),
    createTextNode: text => ({ textContent: text }),
  };
  let probes = 0;
  const clerk = { user: signedIn ? { id: 'user' } : null, load: async () => {}, addListener: () => {} };
  const fetch = async path => {
    if (path === '/api/site-content') { probes++; return { status: 200 }; }
    return { ok: true, json: async () => ({ logoDisplay: mode, hasLogo: String(hasLogo) }) };
  };
  vm.runInNewContext(script, { document, fetch, window: { APP_CONFIG: { clerkPublishableKey: 'stub' }, Clerk: clerk } });
  events.DOMContentLoaded();
  await new Promise(resolve => setImmediate(resolve));
  toggle.events.click();
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');
  toggle.events.click();
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(probes, signedIn ? 1 : 0);
  assert.deepEqual(menu.children.map(item => item.children[0].textContent),
    signedIn ? ['Home', 'Showcase', 'Dashboard', 'Admin', 'Sign out'] : ['Home', 'Showcase', 'Sign in']);
  if (signedIn) {
    assert.equal(menu.children.find(item => item.children[0].textContent === 'Admin').children[0].href, '/admin');
    assert.equal(menu.children.find(item => item.children[0].textContent === 'Dashboard').children[0].href, '/app');
  }
  return brand;
}
assert.equal((await harness('name', true, false)).textContent, 'My Own Making');
const logoBrand = await harness('logo', true, true);
assert.equal(logoBrand.children[0].src, '/site-logo');
assert.equal(logoBrand.children[0].alt, 'My Own Making');
assert.equal((await harness('both', true, true)).children[1].textContent, 'My Own Making');
assert.equal((await harness('logo', false, false)).textContent, 'My Own Making');
console.log('Navigation DOM and Clerk harness PASS.');
