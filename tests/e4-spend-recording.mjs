import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import express from 'express';
import pg from 'pg';
import { ensureSchema } from '../src/db-schema.js';
import { getProject } from '../src/projects.js';
import { assembleProjectInput, normalizeInsights, saveInsights, reserveReviewAct, improvementSystemPrompt, MONTHLY_REVIEW_ACT_CAP } from '../src/project-improvement.js';
import { performWebsiteReview, WEBSITE_REVIEW_PAGE_LIMIT } from '../src/website-review.js';

assert.ok(process.env.TEST_DATABASE_URL);
const url = new URL(process.env.TEST_DATABASE_URL);
assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname));
assert.match(url.pathname, /^\/e4_[a-z0-9_]+$/);
const pool = new pg.Pool({connectionString:url.href});
const source = await readFile(new URL('../src/server.js', import.meta.url),'utf8');
function slice(a,b) {
  const start=source.indexOf(a), end=source.indexOf(b,start);
  assert.ok(start>=0 && end>start);
  return source.slice(start,end);
}
let provider;
const app=express();
const pass=(_req,_res,next)=>next();
const user=(req,_res,next)=>{req.userId=req.get('x-fixture-user');next();};
const context=vm.createContext({
  pool, app, Buffer, Date, Error, console, configReady:()=>true,
  mistralInputUsdPerMillion:0.15,mistralOutputUsdPerMillion:0.60,
  monthlyProfileCallCap:8,monthlyRunCallLimit:60,monthlyCostCap:1,
  perRunCallBudget:2,perRunMoneyBudget:0.03,
  askModel:(...args)=>provider(...args),
  sameOrigin:pass,requireDb:pass,requireUser:user,generationLimit:pass,
  getProject,assembleProjectInput,normalizeInsights,saveInsights,reserveReviewAct,
  improvementSystemPrompt,MONTHLY_REVIEW_ACT_CAP,WEBSITE_REVIEW_PAGE_LIMIT,
  performWebsiteReview:opts=>performWebsiteReview({...opts,readOptions:{
    resolveImpl:async()=>['93.184.216.34'],
    fetchImpl:async()=>new Response('<main>Community workshop</main>',{headers:{'content-type':'text/html'}}),
  }}),
});
vm.runInContext(slice('function estimateUsd(', 'async function isTestRunExempt(')
  + slice('async function withRunProfile(', 'async function initDb(')
  + slice("app.post('/api/projects/:id/improve'", "app.post('/api/projects/:id/insights/")
  + slice("app.post('/api/projects/:id/website-review'", "app.delete('/api/projects/:id/website-reviews/")
  + '\nthis.call=callForUser;this.estimate=estimateUsd;this.actual=actualUsd;',context);
const server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
const base='http://127.0.0.1:'+server.address().port;
const usage={prompt_tokens:1000,completion_tokens:200};
const answer=()=>({value:{insights:[],findings:[]},usage,replyChars:20});
const read=async id=>(await pool.query('SELECT reserved_usd,actual_usd FROM monthly_usage WHERE user_id=$1',[id])).rows[0];
const num=x=>Number(x);
async function proof(id, mode) {
  await pool.query('INSERT INTO monthly_usage(user_id,month_start,reserved_usd,actual_usd) VALUES($1,$2,0.01,0.02)',[id,new Date().toISOString().slice(0,7)+'-01']);
  const estimate=context.estimate('system','user',1000);
  provider=async()=>{
    if(mode==='parse')throw Object.assign(new Error('parse'),{responseReceived:true,usage:null});
    if(mode==='throw')throw new Error('network');
    return {...answer(),usage:mode==='usage'?usage:null};
  };
  let cost;
  try {cost=(await context.call(id,'run','system','user',1000)).costUsd;assert.ok(!['parse','throw'].includes(mode));}
  catch(error){if(mode==='parse')cost=error.costUsd;else if(mode!=='throw')throw error;else assert.equal(error.costUsd,undefined);}
  const row=await read(id);
  const expected=mode==='usage'?context.actual(usage):estimate;
  assert.equal(num(row.reserved_usd),Number((0.01+(mode==='throw'?estimate:0)).toFixed(6)));
  assert.equal(num(row.actual_usd),Number((0.02+(mode==='throw'?0:expected)).toFixed(6)));
  if(mode!=='throw')assert.equal(cost,expected);
}
async function post(path) {
  const r=await fetch(base+path,{method:'POST',headers:{'x-fixture-user':'fixture'}});
  const body=await r.json();
  assert.equal(r.status,200,JSON.stringify(body));
}
try {
  await ensureSchema(pool);
  for(const [id,mode,label] of [['p1','usage','P1'],['p2','none','P2'],['p3','parse','P3'],['p4','throw','P4']]){
    await proof(id,mode);console.log(label+' PASS');
  }
  await pool.query("INSERT INTO projects(id,user_id,origin,title,description,stage,website_url) VALUES('project','fixture','external','Workshop','Community workshop','ideation','https://site.test/')");
  provider=async()=>answer();
  await post('/api/projects/project/improve');
  let acts=(await pool.query("SELECT cost_usd FROM review_acts WHERE user_id='fixture' ORDER BY created_at,id")).rows;
  assert.equal(num(acts[0].cost_usd),context.actual(usage));
  let expected;
  provider=async(system,user)=>{expected=context.estimate(system,user,1800);return {...answer(),usage:null};};
  await post('/api/projects/project/improve');
  acts=(await pool.query("SELECT cost_usd FROM review_acts WHERE user_id='fixture' ORDER BY created_at,id")).rows;
  assert.equal(acts.length,2);assert.equal(num(acts[1].cost_usd),expected);
  console.log('P5 PASS');
  provider=async()=>answer();
  await post('/api/projects/project/website-review');
  const reviews=(await pool.query("SELECT cost_usd FROM website_reviews WHERE user_id='fixture'")).rows;
  assert.equal(reviews.length,1);assert.equal(num(reviews[0].cost_usd),context.actual(usage));
  console.log('P6 PASS');
} finally {
  await new Promise(resolve=>server.close(resolve));
  await pool.end();
}
