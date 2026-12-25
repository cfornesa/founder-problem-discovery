import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import pg from 'pg';
import { ensureSchema } from '../src/db-schema.js';
import { generateProblems, GENERATION_PROBLEM_FLOOR, publicFeedEligibility } from '../src/run-pipeline.js';
import { REQUIRED_FEED_CARDS } from '../src/feed-rule.js';
import { readPublicShowcase } from '../src/public-pages.js';
import { keptByDecisionOrRating } from '../src/kept-option.js';
import { optionIsKept } from '../src/projects.js';
import { computeQueue } from '../src/learning.js';
import { MONTHLY_REVIEW_ACT_CAP } from '../src/project-improvement.js';

const source = name => readFile(new URL('../src/' + name, import.meta.url), 'utf8');
const articles = [{title:'Source',link:'https://example.test/source'}];
const problem = i => ({
  title:'Problem '+i, whoHasIt:'Clinic staff', statement:'Forms repeat', direction:'Map forms',
  deliverable:'Form map', firstMove:{action:'Ask',target:'Staff',minutes:10},
  geography:'City', pairing:{lead:0,sources:[0]}, factRefs:['Clinic forms'], tags:['forms'],
  type:'Digital', scale:'work', durability:3,
  options:['strong','unusual','wild'].map(role=>({role,text:'Map '+role})),
});
const reply = n => ({value:{problems:Array.from({length:n},(_,i)=>problem(i))}});
let repair;
await assert.rejects(generateProblems({articles,payload:{},callModel:async(_system,user)=>{
  repair = JSON.parse(user).repair || repair; return reply(3);
},writeAttempt:async info=>{assert.equal(info.errorCode,'GENERATION_FLOOR');}}), {code:'GENERATION_FAILED'});
assert.ok(repair.includes('fewer than '+GENERATION_PROBLEM_FLOOR+' saveable problems'));
assert.equal((await generateProblems({articles,payload:{},callModel:async()=>reply(4)})).problems.length,4);
console.log('P1 PASS');

const problems = reply(4).value.problems.map(p=>({...p,firstMove:'Ask staff',pairingSources:[0],gateFacts:['Clinic forms']}));
assert.match(publicFeedEligibility(problems.slice(0,3),articles).publicFeedLine,new RegExp(REQUIRED_FEED_CARDS+' required cards'));
assert.equal(publicFeedEligibility(problems,articles).publicFeedLine,null);
const oldShowcase = process.env.PUBLIC_SHOWCASE_USER_ID;
process.env.PUBLIC_SHOWCASE_USER_ID='fixture';
const card = {title:'Title',who_has_it:'Staff',statement:'Problem',direction:'Direction',deliverable:'Map',
  first_move:'Ask',gate_facts:['Fact'],sources:articles,options:problem(0).options};
const stub = {query:async(sql,args)=>sql.includes('FROM weeks')
  ? {rows:[{id:'four',week_start:'2026-01-05'},{id:'three',week_start:'2025-12-29'}]}
  : {rows:Array.from({length:args[0]==='four'?4:3},()=>({...card}))}};
try {
  const showcase=await readPublicShowcase(stub);
  assert.equal(showcase.length,1);
  assert.equal(showcase[0].cards.length,4);
} finally {
  if(oldShowcase===undefined) delete process.env.PUBLIC_SHOWCASE_USER_ID;
  else process.env.PUBLIC_SHOWCASE_USER_ID=oldShowcase;
}
console.log('P2 PASS');

const serverSource=await source('server.js');
assert.doesNotMatch(serverSource,/all 30 runs|runsAllowed:\s*30/);
for(const [kind,selected,id,origin,rating,expected] of [
  ['pick','a','a','model',null,true],['pick','a','b','model',null,false],
  ['own','a','a','user',null,true],['own','a','a','model',null,false],
  [null,null,'a','model',5,true],[null,null,'a','model',3,false],
  ['pick','a','b','model',5,false],['pass',null,'a','model',5,false],
]) assert.equal(keptByDecisionOrRating(kind,selected,id,origin,rating),expected);
for(const name of ['graph.js','learning.js']) {
  const s=await source(name);
  assert.match(s,/import \{ keptByDecisionOrRating \} from '.\/kept-option.js'/);
  assert.match(s,/return keptByDecisionOrRating\(/);
  assert.doesNotMatch(s,/if \(problem\.(?:decision\?\.kind|decisionKind) === 'pick'\)/);
}
assert.equal(optionIsKept('own','a','a','own'),false);
assert.equal(optionIsKept('own','a','a','user'),true);
console.log('P4 PASS');
const files=await readdir(new URL('../src/',import.meta.url));
let count=0;
for(const file of files.filter(f=>f.endsWith('.js'))) {
  const s=await source(file);
  count += (s.match(/SELECT count\(\*\)::int AS used FROM review_acts WHERE user_id=\$1 AND date_trunc/g)||[]).length;
}
assert.equal(count,1);
assert.equal(((await source('learning.js')).match(/week_start DESC, version DESC, created_at DESC, id DESC/g)||[]).length,1);

assert.ok(process.env.TEST_DATABASE_URL,'Use a fresh disposable local database.');
const url=new URL(process.env.TEST_DATABASE_URL);
assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname));
assert.match(url.pathname,/^\/m4_[a-z0-9_]+$/);
const db=new pg.Pool({connectionString:url.href});
let child, provider;
try {
  assert.equal((await db.query("SELECT count(*)::int n FROM information_schema.tables WHERE table_schema='public'")).rows[0].n,0);
  await ensureSchema(db);
  const user='m4-fixture';
  await db.query("INSERT INTO weeks(id,user_id,week_start,state,created_at) VALUES ('week-a',$1,'2026-02-02','ready','2026-01-01'),('week-b',$1,'2026-01-05','ready','2026-01-02')",[user]);
  for(const week of ['week-a','week-b']) {
    await db.query(`INSERT INTO problems(id,week_id,user_id,title,who_has_it,statement,direction,deliverable,first_move,gate_facts,lane,geography,lead_article)
      VALUES($1,$2,$3,$1,'Staff','Forms repeat','Map','Map','Ask','["Fact"]','Novel','City','{}')`,[week+'-problem',week,user]);
  }
  const queue=await computeQueue(db,user);
  assert.deepEqual(queue.items.map(p=>p.id),['week-a-problem']);
  provider=createServer((_req,res)=>{
    res.setHeader('content-type','application/json');
    res.end(JSON.stringify({choices:[{message:{content:JSON.stringify({insights:[]})},finish_reason:'stop'}],usage:{prompt_tokens:10,completion_tokens:10}}));
  });
  provider.listen(0,'127.0.0.1'); await once(provider,'listening');
  const socket=createServer(); socket.listen(0,'127.0.0.1'); await once(socket,'listening');
  const port=socket.address().port; await new Promise(resolve=>socket.close(resolve));
  // Supply a fixed HTML response for the website route without external network access.
  const transportStub = `
    import http from 'node:http';
    import { Readable } from 'node:stream';
    import { EventEmitter } from 'node:events';
    const request = http.request;
    http.request = function(options, callback, ...rest) {
      if (options?.hostname !== '93.184.216.34') return request.call(this, options, callback, ...rest);
      const req = new EventEmitter();
      req.destroy = () => {};
      req.end = () => process.nextTick(() => {
        const response = Readable.from([Buffer.from('<main>Community workshop</main>')]);
        response.statusCode = 200;
        response.headers = { 'content-type': 'text/html' };
        callback(response);
        req.emit('close');
      });
      return req;
    };
  `;
  child=spawn(process.execPath,['--import','data:text/javascript,'+encodeURIComponent(transportStub),'src/server.js'],{cwd:new URL('..',import.meta.url),env:{...process.env,
    NODE_ENV:'test',DATABASE_URL:url.href,PORT:String(port),ALLOW_LOCAL_TEST_USER:'true',
    AI_BASE_URL:'http://127.0.0.1:'+provider.address().port,AI_MODEL:'fixture',MISTRAL_API_KEY:'fixture'},stdio:'pipe'});
  let output=''; child.stdout.on('data',d=>output+=d); child.stderr.on('data',d=>output+=d);
  const base='http://127.0.0.1:'+port;
  let ready=false;
  for(let i=0;i<150;i++){
    if(child.exitCode!==null) throw new Error('Server exited: '+output);
    try{ready=(await (await fetch(base+'/api/status')).json()).databaseReady;}catch{}
    if(ready) break;
    await delay(100);
  }
  assert.ok(ready,'Server ready: '+output);
  async function request(path,method='GET',body) {
    const r=await fetch(base+path,{method,headers:{'x-local-test-user':user,'content-type':'application/json',origin:base},...(body?{body:JSON.stringify(body)}:{})});
    const value=await r.json(); assert.ok(r.ok,JSON.stringify(value)); return value;
  }
  assert.equal((await request('/api/settings')).runsAllowed,30);
  console.log('P3 PASS');
  assert.equal((await request('/api/weeks/latest')).week.id,'week-b');
  console.log('P6 PASS');
  const {project}=await request('/api/projects','POST',{title:'Fixture project',description:'Map forms',websiteUrl:'http://93.184.216.34/'});
  const improved=await request('/api/projects/'+project.id+'/improve','POST',{});
  const website=await request('/api/projects/'+project.id+'/website-review','POST',{});
  assert.equal(website.pagesRead,1);
  const insights=await request('/api/projects/'+project.id+'/insights');
  assert.equal(improved.used,1); assert.equal(improved.limit,MONTHLY_REVIEW_ACT_CAP);
  for(const result of [website,insights]){
    assert.equal(result.used,2); assert.equal(result.limit,MONTHLY_REVIEW_ACT_CAP);
  }
  console.log('P5 PASS');
} finally {
  if(child && child.exitCode===null){child.kill('SIGTERM');await once(child,'exit');}
  if(provider) await new Promise(resolve=>provider.close(resolve));
  await db.end();
}
