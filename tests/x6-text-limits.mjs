import assert from 'node:assert/strict';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import express from 'express';
import { ensureSchema } from '../src/db-schema.js';
import { captureDecision, captureChip } from '../src/profile-loop.js';
import { validateProjectPayload } from '../src/projects.js';
import { registerManualRunRoutes } from '../src/manual-runs.js';

assert.ok(process.env.TEST_DATABASE_URL, 'Set a fresh disposable local database URL.');
const url = new URL(process.env.TEST_DATABASE_URL);
assert.ok(['127.0.0.1','localhost','[::1]'].includes(url.hostname));
assert.match(url.pathname, /^\/x6_[a-z0-9_]+$/);
const db = new pg.Pool({ connectionString: url.href });
const source = await readFile(new URL('../src/server.js', import.meta.url), 'utf8');
function section(start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, 'Missing source markers');
  return source.slice(a, b);
}
const app = express();
app.use(express.json());
const pass = (_req,_res,next) => next();
const user = (req,_res,next) => { req.userId = req.get('x-fixture-user'); next(); };
const context = vm.createContext({ app, pool: db, crypto, captureDecision, captureChip,
  notMeReasons: ['too_big','no_energy','wrong_market','wrong_skill','bad_timing'], optionIntents: ['career','learning','fun','community'], sameOrigin: pass, requireDb: pass, requireUser: user });
vm.runInContext(
  section('function startOfWeek(', '\nfunction geographies(')
  + section('function readPlaceLabel(', '\nfunction factLabel(')
  + section('async function readWeek(', '\nasync function optionCounts(')
  + section('const publicQuestions =', "\napp.post('/api/projects'")
  + section('const chipValues =', "\napp.post('/api/problems/:id/decision'")
  + section('async function readDecision(', "\napp.post('/api/decisions/:id/edit'"),
  context);
let diagnostics = 0, runs = 0, seed;
registerManualRunRoutes(app, { pool: db, requireDb: pass, requireUser: user, sameOrigin: pass,
  writeRunDiagnostic: async () => { diagnostics++; return true; },
  runForUser: async (_user, _trigger, input) => { runs++; seed = input; } });
app.use((error,_req,res,_next) => { console.error(error); res.status(500).json({error:'Fixture error'}); });
let server;
try {
  assert.equal((await db.query("SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema='public'")).rows[0].n, 0, 'Database must be fresh');
  await ensureSchema(db);
  const owner = 'x6-user';
  await db.query('INSERT INTO profiles(user_id,profile_json) VALUES($1,$2)', [owner, {}]);
  await db.query("INSERT INTO weeks(id,user_id,week_start,state) VALUES('week',$1,'2026-01-05','ready')", [owner]);
  await db.query(`INSERT INTO problems(id,week_id,user_id,title,statement,gate_facts,lane,geography,lead_article,tags)
    VALUES('problem','week',$1,'Clinic forms','Repeat forms','{}','Novel','City','{}','["clinic"]')`, [owner]);
  await db.query("INSERT INTO options(id,user_id,problem_id,role,origin,position,text) VALUES('option',$1,'problem','strong','model',1,'Map forms')", [owner]);
  server = await new Promise(resolve => { const s = app.listen(0,'127.0.0.1',() => resolve(s)); });
  async function request(method, path, body, status, who = owner) {
    const r = await fetch('http://127.0.0.1:' + server.address().port + path, {
      method, headers: {'content-type':'application/json','x-fixture-user':who},
      ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const result = await r.json();
    assert.equal(r.status, status, JSON.stringify(result));
    return result;
  }
  async function count(sql) { return (await db.query(sql, [owner])).rows[0].n; }
  const reasonError = {error:'A reason note can hold at most 200 characters.'};
  const pick = freeText => ({kind:'pick',optionId:'option',chips:[{value:'best_fit',freeText}]});
  const decisionPath = '/api/problems/problem/decision';
  assert.deepEqual(await request('POST',decisionPath,pick('x'.repeat(201)),400),reasonError);
  assert.equal(await count('SELECT count(*)::int AS n FROM decisions WHERE user_id=$1'),0);
  const decision = (await request('POST',decisionPath,pick('x'.repeat(200)),200)).decision;
  assert.equal((await db.query('SELECT free_text FROM decision_chips WHERE decision_id=$1',[decision.id])).rows[0].free_text,'x'.repeat(200));
  assert.deepEqual(await request('POST',decisionPath,{kind:'none',chip:{value:'too_big',freeText:'x'.repeat(201)}},400),reasonError);
  assert.equal(await count('SELECT count(*)::int AS n FROM decisions WHERE user_id=$1'),1);
  console.log('P1 PASS');
  const chipPath = '/api/decisions/' + decision.id + '/chips';
  const chip = freeText => ({kind:'pass_reason',value:'too_big',freeText});
  assert.deepEqual(await request('POST',chipPath,chip('x'.repeat(201)),400),reasonError);
  assert.equal(await count('SELECT count(*)::int AS n FROM decision_chips WHERE user_id=$1'),1);
  await request('POST',chipPath,chip('x'.repeat(200)),200);
  assert.equal((await db.query("SELECT free_text FROM decision_chips WHERE user_id=$1 AND chip_kind='pass_reason'",[owner])).rows[0].free_text,'x'.repeat(200));
  console.log('P2 PASS');
  const repeated = pick('first');
  repeated.chips = Array.from({length:5}, (_,i) => ({value:'best_fit',freeText:i ? 'later' : 'first'}));
  const dedup = (await request('POST',decisionPath,repeated,200)).decision;
  const saved = await db.query('SELECT free_text FROM decision_chips WHERE decision_id=$1 AND chip_value=$2',[dedup.id,'best_fit']);
  assert.equal(saved.rowCount,1);
  assert.equal(saved.rows[0].free_text,'first');
  console.log('P3 PASS');
  assert.deepEqual(await request('PUT','/api/public-profile',{displayName:'x'.repeat(81)},400),
    {error:'A display name can hold at most 80 characters.'});
  assert.equal(await count('SELECT count(*)::int AS n FROM public_profiles WHERE user_id=$1'),0);
  await request('PUT','/api/public-profile',{displayName:'  '+'x'.repeat(80)+'  '},200);
  assert.equal((await request('GET','/api/public-profile',undefined,200)).displayName,'x'.repeat(80));
  console.log('P4 PASS');
  const run = (problem,plan) => ({userSeed:{problem,plan}});
  assert.deepEqual(await request('POST','/api/run',run('x'.repeat(501),''),400),{error:'A seed problem can hold at most 500 characters.'});
  assert.deepEqual(await request('POST','/api/run',run('x'.repeat(500),'x'.repeat(1001)),400),{error:'A seed plan can hold at most 1000 characters.'});
  assert.equal(diagnostics,0); assert.equal(runs,0);
  await request('POST','/api/run',run(' x'.trim().repeat(500),'x'.repeat(1000)),202);
  assert.equal(diagnostics,1); assert.equal(runs,1);
  assert.deepEqual(seed,{problem:'x'.repeat(500),plan:'x'.repeat(1000)});
  console.log('P5 PASS');
  const project = tools => validateProjectPayload({title:'Test',tools:tools.map(name => ({name}))});
  const error = message => e => e.status === 400 && e.message === message;
  assert.throws(() => project(Array.from({length:21},(_,i) => 'tool'+i)),error('A project can hold at most 20 tools.'));
  assert.throws(() => project(['x'.repeat(101)]),error('A tool name can hold at most 100 characters.'));
  assert.equal(project(['x'.repeat(100),...Array.from({length:19},(_,i) => 'tool'+i)]).tools.length,20);
  assert.equal(project(Array(25).fill('same')).tools.length,1);
  console.log('P6 PASS');
} finally {
  if (server) await new Promise(resolve => server.close(resolve));
  await db.end();
}
