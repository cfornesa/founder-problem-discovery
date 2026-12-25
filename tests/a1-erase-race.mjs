import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import express from 'express';
import { ensureSchema } from '../src/db-schema.js';
import { generateProblems, publicFeedEligibility } from '../src/run-pipeline.js';
import { chooseArticlePool, parseBraveNewsResults } from '../src/article-pool.js';
import { fetchWith429Retry, mapWithConcurrency } from '../src/search-retry.js';
import { evaluateFollowups } from '../src/profile-loop.js';
import { deleteUserAssets } from '../src/profile-assets.js';

assert.ok(process.env.TEST_DATABASE_URL, 'Set a fresh disposable local database URL.');
const url = new URL(process.env.TEST_DATABASE_URL);
assert.ok(['127.0.0.1','localhost','[::1]'].includes(url.hostname));
assert.match(url.pathname, /^\/a1_[a-z0-9_]+$/);
const db = new pg.Pool({ connectionString: url.href, max: 12 });
const source = await readFile(new URL('../src/server.js', import.meta.url), 'utf8');
function extract(start, end) {
  const a=source.indexOf(start), b=source.indexOf(end,a);
  assert.ok(a>=0 && b>a, 'Missing source markers');
  return source.slice(a,b);
}
const profile = {summary:'Fixture profile',skills:['mapping'],workHistory:[],education:[],traits:['curious'],
  interests:[],projects:[],limits:[],facts:['Clinic work','Form mapping'],
  geography:{country:'Fixtureland',region:'North',city:'Sample City'}};
const places=['Sample City','North','Fixtureland'];
const articles=Array.from({length:60},(_,i)=>({title:`Clinic article ${i}`,publisher:'Fixture News',
  date:'2026-11-22',publishedAt:'2026-11-22T12:00:00.000Z',geography:places[i%3],link:`https://example.test/article-${i}`}));
const candidates=Array.from({length:12},(_,i)=>({title:`Clinic forms ${i}`,whoHasIt:`Clinic staff ${i}`,
  statement:`Staff repeat form ${i} for each visit.`,direction:'Map repeated fields and test a smaller form.',
  deliverable:'A tested form map',firstMove:{action:'Ask',target:'three staff',minutes:30},
  geography:'Sample City',pairing:{lead:i,sources:[i,(i+1)%60]},factRefs:['A'],type:'Digital',scale:'work',durability:3,
  options:['strong','unusual','wild'].map(role=>({role,text:`${role} form test`}))}));
let hold=null;
function holdModel() {
  let entered, release;
  const started=new Promise(resolve=>{entered=resolve;});
  const gate=new Promise(resolve=>{release=resolve;});
  hold={entered,gate};
  return {started,release};
}
const app=express();
const context=vm.createContext({Buffer,Date,Math,Map,Set,Object,String,Number,Array,JSON,Promise,Error,RegExp,
  crypto,pool:db,dbReady:true,generateProblems,publicFeedEligibility,chooseArticlePool,parseBraveNewsResults,
  fetchWith429Retry,mapWithConcurrency,AbortSignal,URL,dayMs:86400000,maxRunInputChars:30000,
  monthlyRunAllowance:30,monthlyRunCallLimit:100,monthlyProfileCallCap:100,monthlyCostCap:100,
  perRunCallBudget:20,perRunMoneyBudget:100,braveMonthlyCap:1000,braveUsageId:':app:brave',
  topicSeeds:['one','two','three'],configReady:()=>true,hasNoProfileText:()=>true,
  geographies:()=>places.map(query=>({query,label:query})),searchArticles:async()=>articles,
  searchErrorDropCounts:()=>({}),logSearchFailure:()=>{},searchErrorDetail:()=>({}),
  isTestRunExempt:async()=>false,addDays:(date,n)=>new Date(Date.parse(`${date}T00:00:00Z`)+n*86400000).toISOString().slice(0,10),
  normalizeForm:value=>String(value||'').toLowerCase().trim(),factLabel:i=>String.fromCharCode(65+i),
  estimateUsd:()=>0.001,actualUsd:()=>0.0005,
  async askModel() {
    if(hold) { const current=hold; hold=null; current.entered(); await current.gate; }
    return {value:{problems:structuredClone(candidates)},usage:{}};
  },
  evaluateFollowups,optionCounts:async()=>({}),composeIntentLine:()=> 'Fixture',
  app,sameOrigin:(_q,_s,n)=>n(),requireDb:(_q,_s,n)=>n(),
  requireUser:(req,_res,next)=>{req.userId=req.get('x-fixture-user');next();},
  deleteUserAssets,clerkClient:{users:{deleteUser:async()=>{}}},
  console,setTimeout,process:{env:{}},
});
let server;
try {
  const existing=await db.query("SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema='public'");
  assert.equal(existing.rows[0].n,0,'Database must be empty and never reused');
  await ensureSchema(db);
  vm.runInContext(
    extract('async function searchBraveArticles(', '\nfunction xmlText(')
    +extract('function currentMonthStart(', '\nasync function isTestRunExempt(')
    +extract('async function reserveMonthlyRun(', '\nasync function initDb(')
    +extract("app.delete('/api/me/data'", '\napp.',)
    +extract('async function writeRunDiagnostic(', '\nregisterManualRunRoutes(')
    +'\nglobalThis.run=runForUser;',context);
  server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
  const erase=async user=>{
    const r=await fetch(`http://127.0.0.1:${server.address().port}/api/me/data`,{method:'DELETE',headers:{'x-fixture-user':user}});
    assert.equal(r.status,200);
    assert.deepEqual(await r.json(),{deleted:true,message:'Your data and sign-in were removed.'});
  };
  const create=async user=>db.query('INSERT INTO profiles(user_id,profile_json) VALUES($1,$2)',[user,profile]);
  // Discover every user_id column, including tables reached through user-owned foreign keys.
  const columns=await db.query("SELECT table_name FROM information_schema.columns WHERE table_schema='public' AND column_name='user_id' ORDER BY table_name");
  const tables=columns.rows.map(r=>r.table_name);
  async function counts(user) {
    const result={};
    for(const table of tables) {
      const q=await db.query(`SELECT count(*)::int AS n FROM "${table}" WHERE user_id=$1`,[user]);
      result[table]=q.rows[0].n;
    }
    return result;
  }
  async function zero(user) {
    const result=await counts(user);
    assert.ok(Object.values(result).every(n=>n===0),JSON.stringify(result));
    return result;
  }
  console.log('User-linked tables:',tables.join(', '));
  await create('race');
  const h=holdModel(), running=context.run('race','manual');
  await h.started; await erase('race'); h.release();
  const aborted=await running;
  assert.equal(aborted.body.outcome,'pool_failure');
  console.log('P1 PASS:',JSON.stringify(await zero('race')));

  await create('first');
  assert.equal((await context.run('first','manual')).body.outcome,'set_saved');
  await erase('first'); await zero('first');
  console.log('P2 PASS: save then erase leaves zero rows.');

  await create('race');
  assert.equal((await context.run('race','manual')).body.outcome,'set_saved');
  const saved=await counts('race');
  assert.ok(saved.weeks>0 && saved.problems>=4 && saved.monthly_usage===1 && saved.run_diagnostics>0);
  // A kept problem is needed for the existing follow-up rules to offer a question.
  await db.query('UPDATE problems SET tags=$2::jsonb WHERE user_id=$1',['race',JSON.stringify(['mapping'])]);
  const problem=(await db.query("SELECT id FROM problems WHERE user_id='race' LIMIT 1")).rows[0].id;
  await db.query('INSERT INTO ratings(user_id,problem_id,interest) VALUES($1,$2,5)',['race',problem]);
  assert.equal((await context.run('race','manual')).body.outcome,'set_saved');
  const follow=await counts('race');
  assert.ok(follow.profile_followups>0);
  console.log('P3 PASS: fresh profile saved a set, usage and follow-up.');

  await create('scheduled');
  const h4=holdModel(), scheduled=context.run('scheduled','scheduled');
  await h4.started; await erase('scheduled'); h4.release();
  assert.equal((await scheduled).body.outcome,'pool_failure');
  await zero('scheduled');
  console.log('P4 PASS: scheduled settlement and refund completed without error; zero rows.');

  await create('normal');
  assert.equal((await context.run('normal','manual')).body.outcome,'set_saved');
  const normal=await counts('normal');
  const usage=(await db.query("SELECT run_count,run_calls FROM monthly_usage WHERE user_id='normal'")).rows[0];
  assert.ok(normal.weeks===1 && normal.problems>=4 && Number(usage.run_count)===1 && Number(usage.run_calls)===1);
  console.log('P5 PASS: normal set saved with one run and one model call.');
} finally {
  if(server) await new Promise(resolve=>server.close(resolve));
  await db.end();
}
