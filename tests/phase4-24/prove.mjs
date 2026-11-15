import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { performWebsiteReview } from '../../src/website-review.js';

const saved=[];
const db={async query(sql,args=[]){
  if(sql.startsWith('INSERT INTO website_reviews')){saved.push({pages:JSON.parse(args[4]),outcome:args[5]});return{rowCount:1,rows:[]};}
  if(sql.startsWith('UPDATE review_acts'))return{rowCount:1,rows:[]};
  throw Error(`Unexpected SQL: ${sql}`);
}};
async function run(url){
  let modelCalls=0, actCalls=0;
  const result=await performWebsiteReview({db,userId:'proof-user',projectId:url,websiteUrl:url,project:{title:'Fetch proof'},readDate:'2026-11-15',
    callModel:async()=>{modelCalls++;return{value:{findings:[]},replyChars:0,usage:null};},
    reserveAct:async()=>{actCalls++;return{id:'proof-act'};}});
  const record=saved.at(-1);
  return{result,record,modelCalls,actCalls};
}
const own=await run('https://founder-problem-discovery.replit.app/data-and-privacy.html');
assert.equal(own.result.pagesRead,0);
assert.equal(own.result.outcome,'no_read');
assert.equal(own.modelCalls,0);
assert.equal(own.actCalls,0);
assert.equal(own.record.pages.outcomes[0].address,'https://founder-problem-discovery.replit.app/data-and-privacy.html');
assert.equal(own.record.pages.outcomes[0].outcome,'redirect_refused');
assert.equal(own.record.pages.outcomes.at(-1).outcome,'redirect_refused');
assert.ok(own.record.pages.outcomes.at(-1).address.includes('.clerk.accounts.dev/'));
console.log('P1 PASS',JSON.stringify({pagesRead:own.result.pagesRead,outcome:own.result.outcome,classes:own.record.pages.outcomes.map(x=>x.outcome),redirectTarget:own.record.pages.outcomes.at(-1).address}));
const example=await run('https://example.com/');
assert.ok(example.result.pagesRead>=1,JSON.stringify(example.result));assert.ok(example.result.fetchCalls>=1);assert.ok(example.record.pages.outcomes.some(x=>x.outcome==='read'));
console.log('P2 PASS',JSON.stringify({pagesRead:example.result.pagesRead,fetchCalls:example.result.fetchCalls,classes:example.record.pages.outcomes.map(x=>x.outcome)}));
const invalid=await run('https://example.invalid/');
assert.equal(invalid.result.pagesRead,0);assert.equal(invalid.result.fetchCalls,0);assert.equal(invalid.record.pages.outcomes[0].outcome,'dns_failed');assert.equal(invalid.modelCalls,0);assert.equal(invalid.actCalls,0);
console.log('P3 PASS',JSON.stringify({pagesRead:invalid.result.pagesRead,fetchCalls:invalid.result.fetchCalls,classes:invalid.record.pages.outcomes.map(x=>x.outcome)}));
const client=await readFile(new URL('../../public/app.js',import.meta.url),'utf8');
assert.match(client,/for\(const item of review\.fetch_outcomes\|\|\[\]\)appendText\(card,'p',`\$\{item\.address\}: \$\{item\.outcome\}`,'quiet'\)/);
assert.ok(client.includes("`Outcome: ${review.outcome}. Pages read: ${(review.pages||[]).join(', ')||'None'}.`"));
console.log('P5 PASS: source-level proof confirms stored address and class render; existing outcome sentence is unchanged.');
