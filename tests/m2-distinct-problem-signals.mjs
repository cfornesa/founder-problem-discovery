import assert from 'node:assert/strict';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import express from 'express';
import { ensureSchema } from '../src/db-schema.js';
import { captureDecision, captureChip, captureRating, captureNotMe } from '../src/profile-loop.js';

assert.ok(process.env.TEST_DATABASE_URL, 'Set a fresh disposable local database URL.');
const url = new URL(process.env.TEST_DATABASE_URL);
assert.ok(['127.0.0.1','localhost','[::1]'].includes(url.hostname));
assert.match(url.pathname, /^\/m2_[a-z0-9_]+$/);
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
const context = vm.createContext({ app, pool: db, crypto, captureDecision, captureChip, captureRating, captureNotMe,
  notMeReasons: ['too_big','no_energy','wrong_market','wrong_skill','bad_timing'],
  optionIntents: ['career','learning','fun','community'], sameOrigin: pass, requireDb: pass, requireUser: user });
vm.runInContext(
  section('function startOfWeek(', '\nfunction geographies(')
  + section('function readPlaceLabel(', '\nfunction factLabel(')
  + section('async function readWeek(', '\nasync function optionCounts(')
  + section('const chipValues =', "\napp.post('/api/decisions/:id/edit'")
  + section("app.put('/api/problems/:id/rating'", "\napp.put('/api/weeks/:id/priority'")
  + section("app.put('/api/problems/:id/not-me'", "\napp.get('/api/weeks/:id/report'"),
  context);
app.use((error,_req,res,_next) => { console.error(error); res.status(500).json({error:'Fixture error'}); });
let server;
try {
  assert.equal((await db.query("SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema='public'")).rows[0].n, 0, 'Database must be fresh.');
  await ensureSchema(db);
  const owner = 'm2-user';
  await db.query('INSERT INTO profiles(user_id,profile_json) VALUES($1,$2)', [owner, {}]);
  await db.query("INSERT INTO weeks(id,user_id,week_start,state) VALUES('week',$1,'2026-01-05','ready')", [owner]);
  async function seed(id, tag) {
    await db.query(`INSERT INTO problems(id,week_id,user_id,title,statement,gate_facts,lane,geography,lead_article,tags)
      VALUES($1,'week',$2,$1,'Repeat forms','{}','Novel','City','{}',$3::jsonb)`, [id, owner, JSON.stringify([tag])]);
    await db.query("INSERT INTO options(id,user_id,problem_id,role,origin,position,text) VALUES($1,$2,$3,'strong','model',1,'Map forms')", [id+'-option',owner,id]);
  }
  server = await new Promise(resolve => { const s = app.listen(0,'127.0.0.1',() => resolve(s)); });
  async function request(method, path, body) {
    const r = await fetch('http://127.0.0.1:' + server.address().port + path, {
      method, headers: {'content-type':'application/json','x-fixture-user':owner}, body: JSON.stringify(body) });
    const result = await r.json();
    assert.equal(r.status, 200, JSON.stringify(result));
    return result;
  }
  const pick = id => request('POST', '/api/problems/'+id+'/decision', {kind:'pick',optionId:id+'-option',chips:[{value:'too_big'}]});
  const rate = (id, rating) => request('PUT', '/api/problems/'+id+'/rating', {rating});
  const mark = id => request('PUT', '/api/problems/'+id+'/not-me', {notMe:true,reason:'too_big'});
  async function proposal(text) {
    return (await db.query('SELECT * FROM profile_proposals WHERE user_id=$1 AND new_text=$2', [owner,text])).rows;
  }
  async function signals(key) {
    return (await db.query('SELECT * FROM signal_ledger WHERE user_id=$1 AND signal_key=$2 ORDER BY created_at,id', [owner,key])).rows;
  }
  async function counted(key, text, n, distinct) {
    const rows = await signals(key), proposals = await proposal(text);
    assert.equal(rows.length, n);
    assert.equal(proposals.length, 1);
    const p = proposals[0];
    assert.ok(p.reason_text.startsWith(distinct+' signals point this way.'));
    assert.deepEqual([...p.signal_ids].sort(), rows.map(r=>r.id).sort());
    assert.ok(rows.every(r=>r.counted_for===p.id));
  }
  const direction = 'Tends to pass on projects that are too big';
  const chipKey = 'chip:pass_reason:too_big';
  await seed('p1','p1tag');
  for (let i=0;i<3;i++) await pick('p1');
  assert.equal((await signals(chipKey)).length,3);
  assert.equal((await proposal(direction)).length,0);
  console.log('P1 PASS');
  // Clear the fixture ledger between proofs; decisions remain for route reads.
  await db.query('DELETE FROM signal_ledger WHERE user_id=$1', [owner]);
  for (const id of ['p2a','p2b','p2c']) { await seed(id,'p2tag'); await pick(id); }
  await counted(chipKey,direction,3,3);
  console.log('P2 PASS');
  await db.query('DELETE FROM profile_proposals WHERE user_id=$1', [owner]);
  await db.query('DELETE FROM signal_ledger WHERE user_id=$1', [owner]);
  await seed('p3a','p3tag');
  for (const rating of [4,5,4]) await rate('p3a',rating);
  assert.equal((await signals('rating:high:p3tag')).length,3);
  assert.equal((await proposal('Interested in P3tag')).length,0);
  for (const id of ['p3b','p3c']) { await seed(id,'p3tag'); await rate(id,5); }
  await counted('rating:high:p3tag','Interested in P3tag',5,3);
  console.log('P3 PASS');
  await seed('p4a','p4tag');
  for (let i=0;i<3;i++) await mark('p4a');
  assert.equal((await signals('notme:p4tag')).length,3);
  assert.equal((await proposal('Not interested in p4tag')).length,0);
  for (const id of ['p4b','p4c']) { await seed(id,'p4tag'); await mark(id); }
  await counted('notme:p4tag','Not interested in p4tag',5,3);
  console.log('P4 PASS');
  await db.query('DELETE FROM profile_proposals WHERE user_id=$1', [owner]);
  await db.query('DELETE FROM signal_ledger WHERE user_id=$1', [owner]);
  for (const id of ['p5a','p5b','p5c']) await seed(id,'p5tag');
  await pick('p5a'); await pick('p5a'); await pick('p5b');
  assert.equal((await signals(chipKey)).length,3);
  assert.equal((await proposal(direction)).length,0);
  await pick('p5c');
  await counted(chipKey,direction,4,3);
  console.log('P5 PASS');
} finally {
  if (server) await new Promise(resolve => server.close(resolve));
  await db.end();
}
