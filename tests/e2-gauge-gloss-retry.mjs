import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import express from 'express';
import pg from 'pg';
import { ensureSchema } from '../src/db-schema.js';
import { computeGauge } from '../src/learning.js';

assert.ok(process.env.TEST_DATABASE_URL);
const url = new URL(process.env.TEST_DATABASE_URL);
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname));
assert.match(url.pathname, /^\/e2_[a-z0-9_]+$/);
const db = new pg.Pool({ connectionString: url.href });
const source = await readFile(new URL('../src/server.js', import.meta.url), 'utf8');
function section(start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a);
  return source.slice(a, b);
}
const app = express();
const pass = (_req, _res, next) => next();
let provider, server;
const calls = [];
let reply;
try {
  assert.equal((await db.query("SELECT count(*)::int n FROM information_schema.tables WHERE table_schema='public'")).rows[0].n, 0);
  await ensureSchema(db);
  const stub = express();
  stub.use(express.json());
  stub.post('/chat/completions', (req, res) => {
    const payload = JSON.parse(req.body.messages[1].content);
    calls.push(payload.tags.map(row => row.tag));
    res.json({ choices: [{ message: { content: JSON.stringify({ glosses: reply(payload.tags) }) } }] });
  });
  provider = await new Promise(resolve => { const s = stub.listen(0, '127.0.0.1', () => resolve(s)); });
  const context = vm.createContext({
    app, pool: db, console, JSON, Map, Set, String, Array, Object, Intl, Math, Buffer, AbortSignal, Date,
    process: { env: { AI_BASE_URL: 'http://127.0.0.1:' + provider.address().port, AI_MODEL: 'fixture', MISTRAL_API_KEY: 'fixture' } },
    fetch, monthlyCostCap: 1, monthlyRunCallLimit: 60, monthlyProfileCallCap: 8,
    mistralInputUsdPerMillion: 0.15, mistralOutputUsdPerMillion: 0.6, maxOutputTokens: 10000,
    readGauge: computeGauge, sameOrigin: pass, requireDb: pass,
    requireUser: (req, _res, next) => { req.userId = req.get('x-user'); next(); },
  });
  vm.runInContext(
    section('function parseJsonContent(', 'async function isTestRunExempt(')
    + section('async function callForUser(', '\nasync function initDb(')
    + section("app.get('/api/gauge'", "\napp.get('/api/ideas'"), context);
  app.use((error, _req, res, _next) => res.status(500).json({ error: error.message }));
  server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  const q = (sql, args = []) => db.query(sql, args);
  async function seed(user, week, date, tags, title) {
    await q("INSERT INTO profiles(user_id,profile_json) VALUES($1,'{}') ON CONFLICT DO NOTHING", [user]);
    await q("INSERT INTO weeks(id,user_id,week_start,state) VALUES($1,$2,$3,'ready')", [week,user,date]);
    await q("INSERT INTO problems(id,week_id,user_id,title,statement,gate_facts,lane,geography,lead_article,tags) VALUES($1,$2,$3,$4,'s','{}','Novel','g','{}',$5)", [week+'p',week,user,title,JSON.stringify(tags)]);
    await q("INSERT INTO ratings(user_id,problem_id,interest) VALUES($1,$2,5)", [user,week+'p']);
  }
  async function route(user, method = 'POST') {
    const r = await fetch('http://127.0.0.1:' + server.address().port + (method === 'POST' ? '/api/gauge/glosses' : '/api/gauge'), { method, headers: { 'x-user': user } });
    const body = await r.json();
    assert.equal(r.status, 200, JSON.stringify(body));
    return body;
  }
  async function stored(user, tag) {
    return (await q('SELECT sentence,source_week_id FROM tag_glosses WHERE tag=$1 AND source_user_id=$2', [JSON.stringify([user,tag]),user])).rows[0];
  }
  const good = 'In your sets, this tag covers repeated work.';
  await seed('a','a1','2026-01-01',['alpha','beta'],'Clinic forms');
  reply = () => [{tag:'alpha',sentence:good},{tag:'beta',sentence:'In your sets, this tag covers Clinic forms.'}];
  let result = await route('a');
  assert.deepEqual(calls, [['alpha','beta']]);
  assert.equal(result.glosses.alpha, good);
  assert.equal(result.glosses.beta, null);
  assert.deepEqual(await stored('a','beta'), {sentence:'',source_week_id:'a1'});
  assert.equal((await route('a','GET')).tags.find(r=>r.tag==='beta').gloss, null);
  console.log('P1 PASS: mixed batch stores a gloss and a set marker.');
  result = await route('a');
  assert.equal(calls.length, 1);
  assert.equal(result.glosses.alpha, good);
  assert.equal(result.glosses.beta, null);
  console.log('P2 PASS: same set makes no call.');
  await seed('a','a2','2026-01-08',['beta'],'New forms');
  reply = () => [{tag:'beta',sentence:good}];
  result = await route('a');
  assert.deepEqual(calls[1], ['beta']);
  assert.equal(calls.length, 2);
  assert.equal(result.glosses.beta, good);
  assert.deepEqual(await stored('a','beta'), {sentence:good,source_week_id:'a2'});
  assert.equal((await route('a')).glosses.beta, good);
  assert.equal(calls.length, 2);
  console.log('P3 PASS: new set replaces the marker once.');
  await seed('length','l1','2026-01-01',['long'],'Length source');
  const prefix = 'In your sets, this tag covers ';
  const sized = n => prefix + 'x'.repeat(n - prefix.length - 1) + '.';
  reply = () => [{tag:'long',sentence:sized(220)}];
  assert.equal((await route('length')).glosses.long, null);
  assert.deepEqual(await stored('length','long'), {sentence:'',source_week_id:'l1'});
  await seed('length','l2','2026-01-08',['long'],'Length source two');
  reply = () => [{tag:'long',sentence:sized(200)}];
  assert.equal((await route('length')).glosses.long.length, 200);
  console.log('P4 PASS: 220 refused and 200 accepted.');
  await seed('retry','r1','2026-01-01',['retry'],'First source');
  reply = () => [];
  await route('retry');
  await seed('retry','r2','2026-01-08',['retry'],'Second source');
  await route('retry');
  assert.deepEqual(await stored('retry','retry'), {sentence:'',source_week_id:'r2'});
  const retryCount = calls.length;
  await route('retry');
  assert.equal(calls.length, retryCount);
  console.log('P3 additional PASS: a failed new-set attempt also stops repeat calls.');
  await seed('b','b1','2026-01-01',['alpha','beta'],'Other forms');
  assert.equal(await stored('b','beta'), undefined);
  assert.ok((await route('b','GET')).tags.every(r=>r.gloss===null));
  const before = calls.length;
  reply = tags => tags.map(({tag})=>({tag,sentence:good}));
  await route('b');
  assert.equal(calls.length, before + 1);
  assert.deepEqual(calls.at(-1), ['alpha','beta']);
  console.log('P5 PASS: second user makes its own call.');
} finally {
  if (server) await new Promise(resolve => server.close(resolve));
  if (provider) await new Promise(resolve => provider.close(resolve));
  await db.end();
}
