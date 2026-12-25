import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import vm from 'node:vm';
import pg from 'pg';
import { ensureSchema } from '../src/db-schema.js';

assert.ok(process.env.TEST_DATABASE_URL, 'Use a fresh disposable local database.');
const url = new URL(process.env.TEST_DATABASE_URL);
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname));
assert.match(url.pathname, /^\/x8_[a-z0-9_]+$/);
const db = new pg.Pool({ connectionString: url.href });
const source = await readFile(new URL('../src/server.js', import.meta.url), 'utf8');
const hash = body => createHash('sha256').update(body).digest('base64');
const script = html => {
  const match = html.match(/<head><script>([\s\S]*?)<\/script>/);
  assert.ok(match, 'Appearance script immediately after head');
  return match[1];
};
const start = source.indexOf('function withSiteAppearance(html) {');
const end = source.indexOf("\napp.get('/',", start);
assert.ok(start >= 0 && end > start);
const route = source.split('\n').find(line => line.startsWith("app.get('/showcase',"));
assert.ok(route);
const policyLiteral = route.match(/setHeader\('Content-Security-Policy', "([^"]+)"\)/)?.[1];
assert.ok(policyLiteral);
const hashes = [];
for (const siteAppearance of ['day', 'night', 'system']) {
  const render = vm.runInNewContext(source.slice(start, end) + '; withSiteAppearance', { siteAppearance });
  const digest = hash(script(render('<head></head>')));
  hashes.push(digest);
  const directive = policyLiteral.split('; ').find(d => d.startsWith('script-src '));
  assert.ok(directive.split(' ').includes("'sha256-" + digest + "'"));
}
console.log('P2 PASS: all three variants match the route policy.');
const expected = "default-src 'self'; script-src 'self' " +
  hashes.map(h => "'sha256-" + h + "'").join(' ') +
  " https://*.clerk.accounts.dev https://*.clerk.com; style-src 'self' 'unsafe-inline' https://*.clerk.accounts.dev https://*.clerk.com; img-src 'self' data: https://img.clerk.com; font-src 'self' https://*.clerk.accounts.dev https://*.clerk.com; connect-src 'self' https://*.clerk.accounts.dev https://*.clerk.com wss://*.clerk.accounts.dev wss://*.clerk.com; frame-src https://*.clerk.accounts.dev https://*.clerk.com https://challenges.cloudflare.com; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
assert.equal(policyLiteral, expected);
let child;
try {
  assert.equal((await db.query("SELECT count(*)::int n FROM information_schema.tables WHERE table_schema='public'")).rows[0].n, 0);
  await ensureSchema(db);
  const user = 'x8-founder';
  await db.query("INSERT INTO weeks(id,user_id,week_start,state,created_at) VALUES('x8-week',$1,'2026-11-20','ready','2026-11-20')", [user]);
  for (let i = 0; i < 4; i++) {
    const id = 'x8-p' + i;
    await db.query(`INSERT INTO problems(id,week_id,user_id,title,who_has_it,statement,direction,deliverable,first_move,gate_facts,lane,geography,lead_article,created_at)
      VALUES($1,'x8-week',$2,$1,'Clinic staff','Forms repeat','Map forms','Form map','Ask staff','["clinic work"]','Novel','City','{}',now())`, [id,user]);
    await db.query("INSERT INTO problem_sources(id,user_id,problem_id,title,type,link) VALUES($1,$2,$3,'Source','news_article','https://example.test/source')", [id+'-source',user,id]);
    for (const [j, role] of ['strong','unusual','wild'].entries())
      await db.query("INSERT INTO options(id,user_id,problem_id,role,origin,position,text) VALUES($1,$2,$3,$4,'model',$5,$4)", [id+'-'+role,user,id,role,j]);
  }
  const socket = createServer();
  socket.listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const port = socket.address().port;
  await new Promise(resolve => socket.close(resolve));
  const base = 'http://127.0.0.1:' + port;
  for (const [index, appearance] of ['day','night','system'].entries()) {
    await db.query("INSERT INTO site_content(key,value) VALUES('appearance',$1) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value", [appearance]);
    child = spawn(process.execPath, ['src/server.js'], { env: { ...process.env, NODE_ENV: 'test', DATABASE_URL: url.href, PORT: String(port), ALLOW_LOCAL_TEST_USER: 'true', PUBLIC_SHOWCASE_USER_ID: user }, stdio: 'pipe' });
    let output = '';
    child.stderr.on('data', data => { output += data; });
    child.stdout.on('data', data => { output += data; });
    let ready = false;
    for (let n = 0; n < 150; n++) {
      if (child.exitCode !== null) throw new Error('App exited: ' + output);
      try { ready = (await (await fetch(base + '/api/status')).json()).databaseReady; } catch {}
      if (ready) break;
      await delay(100);
    }
    assert.ok(ready, 'App ready');
    const response = await fetch(base + '/showcase');
    assert.equal(response.status, 200);
    const policy = response.headers.get('content-security-policy');
    const directive = policy.split('; ').find(d => d.startsWith('script-src '));
    assert.ok(!directive.includes("'unsafe-inline'"));
    const bodyHash = hash(script(await response.text()));
    assert.equal(bodyHash, hashes[index]);
    assert.ok(directive.split(' ').includes("'sha256-" + bodyHash + "'"));
    assert.equal(policy, expected);
    assert.equal((await fetch(base + '/showcase/home')).status, 200);
    const home = await fetch(base + '/');
    assert.equal(home.status, 200);
    const globalScript = home.headers.get('content-security-policy').split('; ').find(d => d.startsWith('script-src '));
    assert.equal(globalScript, "script-src 'self' 'sha256-UKau5XfXIneXHiv8J89spwpoZ2kX/jQKLsJai4DYAq4=' https://*.clerk.accounts.dev https://*.clerk.com");
    child.kill('SIGTERM');
    await once(child, 'exit');
    child = null;
  }
  console.log('P1 PASS: HTTP 200 and served script hashes for all appearances.');
  console.log('P3 PASS: full policy and unchanged home routes.');
} finally {
  if (child && child.exitCode === null) { child.kill('SIGTERM'); await once(child, 'exit'); }
  await db.end();
}
