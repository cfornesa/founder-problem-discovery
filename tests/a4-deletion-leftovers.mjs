import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import express from 'express';
import { ensureSchema } from '../src/db-schema.js';
import { saveProject, deleteProject, startProjectFromOption } from '../src/projects.js';
import { writeSignal, initializeProfileHistory, evaluateFollowups } from '../src/profile-loop.js';
import { proposeProfileTools, readUserTools } from '../src/tools.js';

assert.ok(process.env.TEST_DATABASE_URL);
const url = new URL(process.env.TEST_DATABASE_URL);
assert.ok(['127.0.0.1','localhost','[::1]'].includes(url.hostname));
assert.match(url.pathname,/^\/a4_[a-z0-9_]+$/);
const pool = new pg.Pool({connectionString:url.href});
const source = await readFile(new URL('../src/server.js',import.meta.url),'utf8');
const app = express();
app.use(express.json());
const pass = (_req,_res,next)=>next();
const context = vm.createContext({app,pool,saveProject,deleteProject,startProjectFromOption,
  initializeProfileHistory,evaluateFollowups,readUserTools,sameOrigin:pass,requireDb:pass,
  requireUser:(req,_res,next)=>{req.userId=req.get('x-fixture-user');next();}});
function section(start,end) {
  const a=source.indexOf(start), b=source.indexOf(end,a+start.length);
  assert.ok(a>=0&&b>a,'Missing source markers');
  return source.slice(a,b);
}
function route(marker) { return section(marker,'\napp.'); }
let server;
try {
  assert.equal((await pool.query("SELECT count(*)::int n FROM information_schema.tables WHERE table_schema='public'")).rows[0].n,0);
  await ensureSchema(pool);
  vm.runInContext(section('async function deleteProblemRows(', "app.delete('/api/me/data'")
    +route("app.post('/api/projects'")+route("app.put('/api/projects/:id'")
    +route("app.delete('/api/projects/:id'")+route("app.post('/api/projects/from-option'")
    +route("app.get('/api/tools'")+route("app.get('/api/profile/loop'"),context);
  const q=(sql,args=[])=>pool.query(sql,args);
  const count=async(sql,args)=>Number((await q(sql,args)).rows[0].n);
  for(const user of ['first','second'])
    await q("INSERT INTO profiles(user_id,profile_json) VALUES($1,'{}')",[user]);
  await proposeProfileTools(pool,'first',[{name:'Rust',level:'understands'}]);
  await writeSignal(pool,'first',{signalClass:'direct',signalKey:'fixture-followup',sourceKind:'followup',
    sourceId:'followup-id',profilePart:'facts',detail:{answer:'Followup fact'}});
  server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
  async function request(user,method,path,body,status=200) {
    const r=await fetch('http://127.0.0.1:'+server.address().port+'/api'+path,{
      method,headers:{'content-type':'application/json','x-fixture-user':user},body:JSON.stringify(body)});
    const result=await r.json();
    assert.equal(r.status,status,JSON.stringify(result));
    return result;
  }
  async function seed(user,key,date) {
    const week=key+'-week', problem=key+'-problem', option=key+'-option', other=key+'-other';
    await q("INSERT INTO weeks(id,user_id,week_start,state,created_at) VALUES($1,$2,$3,'ready',$3::date)",[week,user,date]);
    await q("INSERT INTO problems(id,week_id,user_id,title,statement,gate_facts,lane,geography,lead_article) VALUES($1,$2,$3,'Fixture','Fixture','{}','Novel','City','{}')",[problem,week,user]);
    await q("INSERT INTO options(id,user_id,problem_id,origin,position,text) VALUES($1,$2,$3,'model',1,'Build with Figma'),($4,$2,$3,'model',2,'Other')",[option,user,problem,other]);
    await q("INSERT INTO option_tools(id,user_id,option_id,tool_name,tool_key,relation,position) VALUES($1,$2,$3,'SQLite','sqlite','new',1),($4,$2,$5,'Figma','figma','new',1)",[key+'-tool1',user,option,key+'-tool2',other]);
    await q("INSERT INTO decisions(id,user_id,problem_id,kind,option_id) VALUES($1,$2,$3,'pick',$4)",[key+'-decision',user,problem,option]);
    const created=await request(user,'POST','/projects/from-option',{optionId:option},201);
    const id=created.project.id;
    await request(user,'PUT','/projects/'+id,{title:'Build with Figma',stage:'production',tools:[{name:'SQLite'}]});
    const shape={user,week,problem,id};
    await verify(shape,true);
    return shape;
  }
  async function verify({user,id},present) {
    const n=present?1:0;
    assert.equal(await count('SELECT count(*) n FROM projects WHERE user_id=$1 AND id=$2',[user,id]),n);
    assert.equal(await count("SELECT count(*) n FROM tool_proposals WHERE user_id=$1 AND source_kind='project' AND source_id=$2",[user,id]),n);
    const signals=await q("SELECT id,counted_for FROM signal_ledger WHERE user_id=$1 AND source_kind='project' AND source_id=$2",[user,id]);
    assert.equal(signals.rowCount,n);
    if(present) {
      assert.ok(signals.rows[0].counted_for);
      assert.equal(await count('SELECT count(*) n FROM profile_proposals WHERE user_id=$1 AND signal_ids ? $2',[user,signals.rows[0].id]),1);
      return signals.rows[0].id;
    }
    assert.equal(await count("SELECT count(*) n FROM profile_proposals WHERE user_id=$1 AND new_text='Built Build with Figma with SQLite.'",[user]),0);
  }
  async function cleanReads(shape) {
    const tools=await request(shape.user,'GET','/tools');
    assert.ok(!tools.proposals.some(p=>p.reason_text==='Mentioned in project: Build with Figma'));
    const loop=await request(shape.user,'GET','/profile/loop');
    assert.ok(!loop.proposals.some(p=>p.new_text==='Built Build with Figma with SQLite.'));
  }
  const other=await seed('second','other','2026-01-01');
  const otherSignal=await verify(other,true);
  async function otherRows() {
    return Promise.all([
      q('SELECT * FROM projects WHERE user_id=$1 AND id=$2',['second',other.id]),
      q("SELECT * FROM tool_proposals WHERE user_id=$1 AND source_kind='project' AND source_id=$2",['second',other.id]),
      q("SELECT * FROM signal_ledger WHERE user_id=$1 AND source_kind='project' AND source_id=$2",['second',other.id]),
      q('SELECT * FROM profile_proposals WHERE user_id=$1 AND signal_ids ? $2',['second',otherSignal])
    ]).then(results=>results.map(result=>result.rows));
  }
  const otherBefore=await otherRows();
  const first=await seed('first','first','2026-01-01');
  await request('first','DELETE','/problems/'+first.problem);
  await verify(first,false);
  await cleanReads(first);
  console.log('P1 PASS: problem deletion removed the project and all sourced rows; pending reads clean.');
  const second=await seed('first','second','2026-01-08');
  assert.equal(await count("SELECT count(*) n FROM tool_proposals WHERE user_id='first' AND source_kind='project' AND source_id=$1 AND name_key='figma' AND status='proposed'",[second.id]),1);
  console.log('P2 PASS: same tool proposed for a new project.');
  await request('first','DELETE','/weeks/'+second.week);
  await verify(second,false);
  await cleanReads(second);
  console.log('P3 PASS: set deletion removed all sourced rows; pending reads clean.');
  const third=await seed('first','third','2026-01-15');
  await request('first','DELETE','/projects/'+third.id);
  await verify(third,false);
  await cleanReads(third);
  console.log('P4 PASS: direct project deletion removed all sourced rows; pending reads clean.');
  assert.equal(await verify(other,true),otherSignal);
  assert.deepEqual(await otherRows(),otherBefore);
  console.log('P5 PASS: second user project and all three sourced rows unchanged.');
  assert.equal(await count("SELECT count(*) n FROM tool_proposals WHERE user_id='first' AND source_kind='profile_text' AND name_key='rust'",[]),1);
  assert.equal(await count("SELECT count(*) n FROM signal_ledger WHERE user_id='first' AND source_kind='followup' AND source_id='followup-id'",[]),1);
  console.log('P6 PASS: profile-text tool proposal and followup signal retained.');
} finally {
  if(server)await new Promise(resolve=>server.close(resolve));
  await pool.end();
}
