import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import pg from 'pg';
import express from 'express';
import { ensureSchema } from '../src/db-schema.js';
import { deleteUserAssets } from '../src/profile-assets.js';

assert.ok(process.env.TEST_DATABASE_URL);
const url = new URL(process.env.TEST_DATABASE_URL);
assert.ok(['127.0.0.1','localhost','[::1]'].includes(url.hostname));
assert.match(url.pathname, /^\/x2_[a-z0-9_]+$/);
const pool = new pg.Pool({ connectionString: url.href });
const source = await readFile(new URL('../src/server.js', import.meta.url), 'utf8');
const app = express();
const context = vm.createContext({ app, pool, console, JSON, Map, Set, String, Array, Object, Intl, Math,
  maxOutputTokens: 1000, deleteUserAssets, clerkClient: { users: { deleteUser: async () => {} } },
  sameOrigin: (_q,_s,n)=>n(), requireDb: (_q,_s,n)=>n(),
  requireUser: (q,_s,n)=>{q.userId=q.get('x-user');n();},
  readGauge: async (db,user)=>({tags:(await db.query('SELECT title FROM problems WHERE user_id=$1 ORDER BY title',[user])).rows.length
    ? [{tag:'clinic',relatedTitles:(await db.query('SELECT title FROM problems WHERE user_id=$1 ORDER BY title',[user])).rows.map(r=>r.title)}] : []}),
  callForUser: async ()=>({value:{glosses:[{tag:'clinic',sentence:'In your sets, this tag covers clinic work.'}]}})
});
function extract(a,b) {
  const start=source.indexOf(a), end=source.indexOf(b,start);
  assert.ok(start>=0 && end>start);
  return source.slice(start,end);
}
let server;
try {
  assert.equal((await pool.query("SELECT count(*)::int n FROM information_schema.tables WHERE table_schema='public'")).rows[0].n,0);
  await ensureSchema(pool);
  vm.runInContext(extract('async function deleteProblemRows(', "app.delete('/api/problems/")
    +extract("app.delete('/api/weeks/", '\napp.',)
    +extract("app.delete('/api/me/data'", '\napp.')
    +extract("app.get('/api/gauge'", '\napp.',)
    +extract("app.post('/api/gauge/glosses'", '\napp.'),context);
  server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
  async function route(user,path,method='GET') {
    const r=await fetch('http://127.0.0.1:'+server.address().port+path,{method,headers:{'x-user':user}});
    assert.equal(r.status,200,await r.clone().text());
    return r.json();
  }
  const q=(sql,args=[])=>pool.query(sql,args);
  for (const user of ['a','b']) {
    await q("INSERT INTO profiles(user_id,profile_json) VALUES($1,'{}')",[user]);
    await q("INSERT INTO weeks(id,user_id,week_start,state) VALUES($1,$2,'2026-01-01','ready')",[user+'1',user]);
    await q("INSERT INTO problems(id,week_id,user_id,title,statement,gate_facts,lane,geography,lead_article) VALUES($1,$2,$3,$4,'s','{}','Novel','g','{}')",[user+'p1',user+'1',user,user+' title']);
  }
  const generate=u=>route(u,'/api/gauge/glosses','POST');
  const gauge=u=>route(u,'/api/gauge');
  assert.ok((await generate('a')).glosses.clinic);
  assert.ok((await gauge('a')).tags[0].gloss);
  assert.equal((await gauge('b')).tags[0].gloss,null);
  console.log('P1 PASS: A sees its sentence; B does not.');
  await q("INSERT INTO tag_glosses(tag,sentence) VALUES($1,'legacy')",[JSON.stringify(['b','clinic'])]);
  assert.equal((await gauge('b')).tags[0].gloss,null);
  assert.ok((await gauge('a')).tags[0].gloss);
  console.log('P2 PASS: null source is hidden.');
  await q("INSERT INTO weeks(id,user_id,week_start,state) VALUES('a2','a','2026-01-08','ready')");
  await q("INSERT INTO problems(id,week_id,user_id,title,statement,gate_facts,lane,geography,lead_article) VALUES('ap2','a2','a','second title','s','{}','Novel','g','{}')");
  for (const i of [1,2]) {
    await q("INSERT INTO options(id,user_id,problem_id,origin,position,text) VALUES($1,'a',$2,'model',1,'option')",['ao'+i,'ap'+i]);
    await q("INSERT INTO projects(id,user_id,origin,option_id,problem_id,title) VALUES($1,'a','platform',$2,$3,'project')",['aj'+i,'ao'+i,'ap'+i]);
    await q("INSERT INTO signal_ledger(id,user_id,signal_class,signal_key,source_kind,source_id) VALUES($1,'a','direct','key','rating',$2)",['as'+i,'ap'+i]);
    await q("INSERT INTO profile_proposals(id,user_id,action,profile_part,reason_text,signal_ids,status) VALUES($1,'a','add','facts','reason',$2,'proposed')",['ax'+i,JSON.stringify(['as'+i])]);
  }
  await q("INSERT INTO tag_glosses(tag,sentence,source_user_id,source_week_id) VALUES('second','sentence','a','a2')");
  await route('a','/api/weeks/a1','DELETE');
  for (const table of ['projects','profile_proposals']) {
    const ids=table==='projects'?['aj1','aj2']:['ax1','ax2'];
    assert.deepEqual((await q('SELECT id FROM '+table+' WHERE id=ANY($1::text[])',[ids])).rows.map(r=>r.id),[ids[1]]);
  }
  assert.equal((await q("SELECT * FROM tag_glosses WHERE source_week_id='a1'")).rowCount,0);
  assert.equal((await q("SELECT * FROM tag_glosses WHERE source_week_id='a2'")).rowCount,1);
  console.log('P3 PASS: first set derived rows removed.');
  console.log('P5 PASS: second set artifacts retained.');
  await route('a','/api/me/data','DELETE');
  assert.equal((await q("SELECT * FROM tag_glosses WHERE source_user_id='a'")).rowCount,0);
  console.log('P4 PASS: erase removed owned sentences.');
  await generate('b');
  assert.ok((await gauge('b')).tags[0].gloss);
  await route('b','/api/weeks/b1','DELETE');
  console.log('P6 PASS: normal generation and empty-derived set deletion.');
} finally {
  if(server) await new Promise(resolve=>server.close(resolve));
  await pool.end();
}
