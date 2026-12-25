import assert from 'node:assert/strict';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import express from 'express';
import { ensureSchema } from '../src/db-schema.js';
import { saveProject, getProject, startProjectFromOption } from '../src/projects.js';
import { captureDecision, captureChip, captureRating, captureNotMe } from '../src/profile-loop.js';
import { rejectProjectInsight } from '../src/project-improvement.js';

assert.ok(process.env.TEST_DATABASE_URL, 'Set a fresh disposable local database URL.');
const url=new URL(process.env.TEST_DATABASE_URL);
assert.ok(['127.0.0.1','localhost','[::1]'].includes(url.hostname));
assert.match(url.pathname,/^\/a3_[a-z0-9_]+$/);
const db=new pg.Pool({connectionString:url.href,max:8});
const source=await readFile(new URL('../src/server.js',import.meta.url),'utf8');
function section(start,end) {
  const a=source.indexOf(start),b=source.indexOf(end,a+start.length);
  assert.ok(a>=0&&b>a,'Missing source markers');
  return source.slice(a,b);
}
function route(marker){return section(marker,'\napp.');}
const app=express();
app.use(express.json());
const pass=(_req,_res,next)=>next();
const user='a3-user';
const context=vm.createContext({app,pool:db,crypto,saveProject,getProject,startProjectFromOption,
  captureDecision,captureChip,captureRating,captureNotMe,rejectProjectInsight,
  notMeReasons:['too_big','no_energy','wrong_market','wrong_skill','bad_timing'],optionIntents:['career','learning','fun','community'],
  sameOrigin:pass,requireDb:pass,requireUser:(req,_res,next)=>{req.userId=req.get('x-fixture-user');next();}});
let server;
try {
  assert.equal((await db.query("SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema='public'")).rows[0].n,0,'Database must be fresh');
  await ensureSchema(db);
  vm.runInContext(
    section('function startOfWeek(', '\nfunction geographies(')
    +section('function readPlaceLabel(', '\nfunction factLabel(')
    +section('async function readWeek(', '\nasync function optionCounts(')
    +section('const chipValues =', "\napp.post('/api/problems/:id/decision'")
    +section('async function readDecision(', "\napp.post('/api/problems/:id/decision'")
    +section("app.post('/api/problems/:id/decision'", "\napp.post('/api/decisions/:id/edit'")
    +route("app.put('/api/problems/:id/rating'")
    +route("app.put('/api/problems/:id/not-me'")
    +route("app.post('/api/projects'")
    +route("app.post('/api/projects/from-option'")
    +route("app.post('/api/projects/:id/insights/:insightId/decision'"),context);
  app.use((error,_req,res,_next)=>res.status(500).json({error:error.message==='Fixture fault'?'Fixture fault':'Unexpected error'}));
  await db.query('INSERT INTO profiles(user_id,profile_json) VALUES($1,$2)',[user,{}]);
  await db.query("INSERT INTO weeks(id,user_id,week_start,state) VALUES('week',$1,'2026-01-05','ready')",[user]);
  await db.query(`INSERT INTO problems(id,week_id,user_id,title,statement,gate_facts,lane,geography,lead_article,tags)
    VALUES('problem','week',$1,'Clinic forms','Repeat forms','{}','Novel','City','{}','["clinic"]')`,[user]);
  for(const [id,position,title] of [['kept',1,'Map with Figma'],['other',2,'Other idea']])
    await db.query("INSERT INTO options(id,user_id,problem_id,role,origin,position,text) VALUES($1,$2,'problem',$3,'model',$4,$5)",[id,user,position===1?'strong':'unusual',position,title]);
  await db.query("INSERT INTO option_tools(id,user_id,option_id,tool_name,tool_key,relation,position) VALUES('tool',$1,'other','Figma','figma','new',1)",[user]);
  await db.query("INSERT INTO decisions(id,user_id,problem_id,kind,option_id) VALUES('kept-decision',$1,'problem','pick','kept')",[user]);
  await db.query("INSERT INTO user_tools(id,user_id,name,name_key,level,source) VALUES('sql',$1,'SQL','sql','expert','manual')",[user]);
  await db.query(`CREATE FUNCTION a3_fault() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN IF NEW.user_id = 'a3-user' THEN RAISE EXCEPTION 'Fixture fault'; END IF; RETURN NEW; END $$`);
  async function arm(table){assert.ok(['signal_ledger','tool_proposals'].includes(table));await db.query(`CREATE TRIGGER a3_fault BEFORE INSERT ON ${table} FOR EACH ROW EXECUTE FUNCTION a3_fault()`);}
  async function disarm(table){await db.query(`DROP TRIGGER a3_fault ON ${table}`);}
  async function rows(sql,args=[]){return (await db.query(sql,args)).rows;}
  async function count(sql,args=[]){return Number((await rows(sql,args))[0].n);}
  async function signals(kind){return count('SELECT count(*) AS n FROM signal_ledger WHERE user_id=$1 AND source_kind=$2',[user,kind]);}
  async function projects(){return count('SELECT count(*) AS n FROM projects WHERE user_id=$1',[user]);}
  server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
  async function request(method,path,body,status){
    const r=await fetch(`http://127.0.0.1:${server.address().port}/api${path}`,{
      method,headers:{'content-type':'application/json','x-fixture-user':user},body:JSON.stringify(body)});
    const result=await r.json();
    assert.equal(r.status,status,JSON.stringify(result));
    if(status===500)assert.equal(result.error,'Fixture fault');
    return result;
  }
  const production={title:'Production project',stage:'production',tools:[{name:'SQL',level:'expert'}]};
  await arm('signal_ledger');
  await request('POST','/projects',production,500);
  assert.equal(await projects(),0);
  await disarm('signal_ledger');
  const created=await request('POST','/projects',production,201);
  assert.equal(await projects(),1);
  assert.equal(await count("SELECT count(*) AS n FROM signal_ledger WHERE user_id=$1 AND source_kind='project' AND source_id=$2",[user,created.project.id]),1);
  assert.equal(await count("SELECT count(*) AS n FROM profile_proposals WHERE user_id=$1 AND profile_part='projects'",[user]),1);
  console.log('P1 PASS: failed create rolled back; retry saved project, signal and proposal.');

  await db.query('DELETE FROM projects WHERE id=$1 AND user_id=$2',[created.project.id,user]);
  // W1: Figma is in the dictionary only through the other option.
  assert.equal(await count("SELECT count(*) AS n FROM user_tools WHERE user_id=$1 AND name_key='figma'",[user]),0,'P2 held guard');
  assert.equal(await count("SELECT count(*) AS n FROM tool_proposals WHERE user_id=$1 AND name_key='figma'",[user]),0,'P2 rejected or proposed guard');
  await arm('tool_proposals');
  await request('POST','/projects/from-option',{optionId:'kept'},500);
  assert.equal(await projects(),0);
  await disarm('tool_proposals');
  const from=await request('POST','/projects/from-option',{optionId:'kept'},201);
  assert.equal(from.created,true);
  assert.equal(await projects(),1);
  assert.equal(await count("SELECT count(*) AS n FROM tool_proposals WHERE user_id=$1 AND name_key='figma' AND status='proposed' AND source_id=$2",[user,from.project.id]),1);
  const again=await request('POST','/projects/from-option',{optionId:'kept'},200);
  assert.equal(again.created,false);assert.equal(again.project.id,from.project.id);
  assert.equal(await projects(),1);
  console.log('P2 PASS (W1): tool proposal fault rolled back; retry and existing-project return verified.');

  await db.query("DELETE FROM decisions WHERE id='kept-decision' AND user_id=$1",[user]);
  const pick={kind:'pick',optionId:'kept',chips:[{value:'best_fit'}]};
  await arm('signal_ledger');
  await request('POST','/problems/problem/decision',pick,500);
  assert.equal(await count("SELECT count(*) AS n FROM decisions WHERE user_id=$1 AND problem_id='problem' AND is_current",[user]),0);
  await disarm('signal_ledger');
  const decision=await request('POST','/problems/problem/decision',pick,200);
  assert.equal(await count("SELECT count(*) AS n FROM decisions WHERE user_id=$1 AND problem_id='problem' AND is_current",[user]),1);
  assert.ok(await count("SELECT count(*) AS n FROM signal_ledger WHERE user_id=$1 AND source_id=$2",[user,decision.decision.id])>=2);
  console.log('P3 PASS: failed decision left no current row; retry saved one decision and signals.');

  await db.query("INSERT INTO ratings(user_id,problem_id,interest) VALUES($1,'problem',2)",[user]);
  await arm('signal_ledger');
  await request('PUT','/problems/problem/rating',{rating:5},500);
  assert.equal((await rows("SELECT interest FROM ratings WHERE user_id=$1",[user]))[0].interest,2);
  await disarm('signal_ledger');
  await request('PUT','/problems/problem/rating',{rating:5},200);
  assert.equal((await rows("SELECT interest FROM ratings WHERE user_id=$1",[user]))[0].interest,5);
  assert.ok(await signals('rating')>=1);
  console.log('P4 PASS: old rating survived fault; retry saved rating and signal.');

  await arm('signal_ledger');
  await request('PUT','/problems/problem/not-me',{notMe:true,reason:'too_big'},500);
  assert.equal((await rows("SELECT not_me FROM ratings WHERE user_id=$1",[user]))[0].not_me,false);
  await disarm('signal_ledger');
  await request('PUT','/problems/problem/not-me',{notMe:true,reason:'too_big'},200);
  assert.equal((await rows("SELECT not_me FROM ratings WHERE user_id=$1",[user]))[0].not_me,true);
  assert.ok(await signals('not_me')>=1);
  console.log('P5 PASS: mark rolled back; retry saved mark and signal.');

  const chipPath='/decisions/'+decision.decision.id+'/chips';
  const chip={kind:'pick_reason',value:'fastest_to_build'};
  await arm('signal_ledger');
  await request('POST',chipPath,chip,500);
  assert.equal(await count("SELECT count(*) AS n FROM decision_chips WHERE decision_id=$1 AND chip_value=$2",[decision.decision.id,chip.value]),0);
  await disarm('signal_ledger');
  const savedChip=await request('POST',chipPath,chip,200);
  assert.equal((await request('POST',chipPath,chip,200)).chip.id,savedChip.chip.id);
  assert.equal(await count("SELECT count(*) AS n FROM signal_ledger WHERE user_id=$1 AND signal_key='chip:pick_reason:fastest_to_build'",[user]),1);
  console.log('P6 PASS: chip rolled back; retry saved chip and signal; existing chip returned.');

  await db.query("INSERT INTO projects(id,user_id,origin,title,stage) VALUES('insight-project',$1,'external','Old title','production')",[user]);
  await db.query("INSERT INTO project_tools(project_id,tool_key,name,level,position) VALUES('insight-project','sql','SQL','expert',1)");
  await db.query(`INSERT INTO project_insights(id,user_id,project_id,kind,text,citations,proposed_change,state)
    VALUES('insight',$1,'insight-project','next-step','Change title','[]','{"field":"title","value":"New title"}','proposed')`,[user]);
  const replacement=await request('POST','/problems/problem/decision',pick,200);
  assert.notEqual(replacement.decision.id,decision.decision.id);
  assert.equal(await count("SELECT count(*) AS n FROM decisions WHERE user_id=$1 AND problem_id='problem' AND is_current",[user]),1);
  assert.equal((await rows("SELECT is_current FROM decisions WHERE id=$1",[decision.decision.id]))[0].is_current,false);
  const insightPath='/projects/insight-project/insights/insight/decision';
  await arm('signal_ledger');
  await request('POST',insightPath,{decision:'accept'},500);
  assert.equal((await rows("SELECT state FROM project_insights WHERE id='insight'"))[0].state,'proposed');
  assert.equal((await rows("SELECT title FROM projects WHERE id='insight-project'"))[0].title,'Old title');
  await disarm('signal_ledger');
  await request('POST',insightPath,{decision:'accept'},200);
  assert.equal((await rows("SELECT state FROM project_insights WHERE id='insight'"))[0].state,'adopted');
  assert.equal((await rows("SELECT title FROM projects WHERE id='insight-project'"))[0].title,'New title');
  assert.equal(await count("SELECT count(*) AS n FROM signal_ledger WHERE user_id=$1 AND source_kind='project' AND source_id='insight-project'",[user]),1);
  await request('POST',insightPath,{decision:'accept'},404);
  console.log('P7 PASS: project and insight rolled back together; retry adopted once.');
} finally {
  if(server)await new Promise(resolve=>server.close(resolve));
  await db.end();
}
