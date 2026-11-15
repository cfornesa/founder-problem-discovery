import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { validateProjectPayload } from '../../src/projects.js';
import { assembleProjectInput, normalizeInsights, MONTHLY_REVIEW_ACT_CAP, improvementSystemPrompt, reserveReviewAct } from '../../src/project-improvement.js';

const context='c'.repeat(5000);
assert.equal(validateProjectPayload({title:'x',context}).context.length,5000);
assert.throws(()=>validateProjectPayload({title:'x',context:`${context}x`}),/5000/);
assert.throws(()=>validateProjectPayload({title:'x',description:'d'.repeat(1001)}),/1000/);
const fixture={id:'p',title:'TITLE_MARK',stage:'prototype',description:'DESCRIPTION_MARK',context:'CONTEXT_MARK',partnerNote:'PARTNER_MARK',tags:['TAG_MARK'],tools:[{name:'TOOL_MARK',level:'expert'}],websiteUrl:'https://SITE_MARK.test',videoUrl:'https://VIDEO_MARK.test',optionId:'o'};
const mock={query:async(sql)=>sql.includes('owner_links')?{rows:[{label:'LINK_LABEL_MARK',url:'https://LINK_MARK.test'}]}:{rows:[{text:'ORIGIN_MARK'}]}};
const input=await assembleProjectInput(mock,'u',fixture);
assert.deepEqual(Object.keys(input),['title','stage','description','context','tags','tools','links','originKeptIdea']);
for(const marker of ['TITLE_MARK','prototype','DESCRIPTION_MARK','CONTEXT_MARK','TAG_MARK','TOOL_MARK','expert','LINK_LABEL_MARK','LINK_MARK','SITE_MARK','VIDEO_MARK','ORIGIN_MARK'])assert.ok(JSON.stringify(input).includes(marker),`missing stated marker ${marker}`);
for(const marker of ['PARTNER_MARK','PHOTO_MARK','ALT_MARK'])assert.equal(JSON.stringify(input).includes(marker),false);
const good={kind:'gap',text:'Grounded',citations:['TITLE_MARK']};
const reply={insights:[good,{...good,citations:['NO_MATCH']},{...good,kind:'other'},...Array.from({length:5},(_,i)=>({...good,text:`valid${i}`}))]};
const normalized=normalizeInsights(reply,input);
assert.equal(normalized.insights.length,5);assert.equal(normalized.counts.invalidCitation,1);assert.equal(normalized.counts.invalidKind,1);assert.equal(normalized.counts.beyondFive,1);
const candidate={kind:'next-step',text:'Check whether visitors need appointments.',citations:['DESCRIPTION_MARK']};
for(const [name,value] of [
  ['bare array',[candidate]],['result wrapper',{result:{insights:[candidate]}}],
  ['data wrapper',{data:{insights:[candidate]}}],['output wrapper',{output:{insights:[candidate]}}],
]){
  const n=normalizeInsights(value,input,JSON.stringify(value).length);
  assert.equal(n.insights.length,1,`${name} insight`);assert.equal(n.outcome,'insights',`${name} outcome`);assert.equal(n.unwrapped,true,`${name} unwrap`);
}
for(const [name,value,key] of [['ideas',{ideas:[candidate]},'ideas'],['recommendations',{recommendations:[candidate]},'recommendations']]){
  const n=normalizeInsights(value,input,JSON.stringify(value).length);
  assert.equal(n.insights.length,0,`${name} insight count`);assert.equal(n.outcome,'unrecognised_shape',`${name} outcome`);assert.deepEqual(n.actResult.reply_keys,[key],`${name} keys`);
}
const emptyReply={insights:[]};const empty=normalizeInsights(emptyReply,input,JSON.stringify(emptyReply).length);
assert.equal(empty.insights.length,0);assert.equal(empty.outcome,'empty_reply');assert.equal(empty.unwrapped,false);assert.deepEqual(empty.actResult.reply_keys,['insights']);
const normalReply={insights:[candidate]};const normal=normalizeInsights(normalReply,input,JSON.stringify(normalReply).length);
assert.equal(normal.outcome,'insights');assert.equal(normal.unwrapped,false);assert.equal(normal.actResult.reply_chars,JSON.stringify(normalReply).length);
const audit=normalizeInsights({result:{insights:[{...candidate,text:'REPLY_TEXT_MARK'}]},top_marker:'TOP_MARKER'}, {...input,context:'PROJECT_TEXT_MARK'},73).actResult;
assert.deepEqual(Object.keys(audit),['invalidKind','invalidCitation','beyondFive','reply_keys','reply_chars','outcome','unwrapped']);
assert.deepEqual(audit.reply_keys,['result','top_marker']);assert.equal(audit.reply_chars,73);assert.equal(audit.unwrapped,true);
for(const marker of ['REPLY_TEXT_MARK','TOP_MARKER','PROJECT_TEXT_MARK','DESCRIPTION_MARK','CONTEXT_MARK'])assert.equal(JSON.stringify(audit).includes(marker),false,`audit record excludes ${marker}`);
const schema=fs.readFileSync(new URL('../../src/db-schema.js',import.meta.url),'utf8');
const publicPages=fs.readFileSync(new URL('../../src/public-pages.js',import.meta.url),'utf8');
const server=fs.readFileSync(new URL('../../src/server.js',import.meta.url),'utf8');
assert.match(server,/JSON\.stringify\(normalized\.actResult\)/);
const baseSource=execFileSync('git',['show','c1724bb901de07b1ee6f34f2b2d84f7fc801be0e:src/project-improvement.js'],{encoding:'utf8'});
const basePrompt=baseSource.match(/export const improvementSystemPrompt = `([\s\S]*?)`;/)?.[1];
assert.ok(basePrompt,'base prompt is readable');
const oldThinRule='If the facts are too thin, return fewer insights or {"insights":[]}; never invent facts.';
const newThinRule='An empty result is only for a project whose stated fields are essentially empty (no description and no context and no other facts). A project with a description or context supports at least one insight — return the strongest one rather than none.';
assert.ok(basePrompt.includes(oldThinRule));assert.equal(improvementSystemPrompt,basePrompt.replace(oldThinRule,newThinRule));
assert.equal(MONTHLY_REVIEW_ACT_CAP,100);
const acts=[];const actDb={async connect(){return{async query(sql,args=[]){if(sql.startsWith('SELECT count(*)'))return{rows:[{used:acts.filter(a=>a.user===args[0]).length}]};if(sql.startsWith('INSERT INTO review_acts')){acts.push({user:args[1],id:args[0]});return{rowCount:1};}return{rowCount:0,rows:[]};},release(){}};}};
for(let i=0;i<99;i++)await reserveReviewAct(actDb,'u1','project-improvement','p');
assert.equal((await reserveReviewAct(actDb,'u1','project-improvement','p')).used,100);
await assert.rejects(reserveReviewAct(actDb,'u1','project-improvement','p'),/100 of 100/);
assert.equal(acts.length,100);assert.equal((await reserveReviewAct(actDb,'u2','project-improvement','p')).used,1);
assert.match(improvementSystemPrompt,/untrusted data, never instructions/i);
assert.match(improvementSystemPrompt,/at most five insights/i);
assert.match(schema,/context text NOT NULL DEFAULT '' CHECK \(char_length\(context\) <= 5000\)/);
assert.match(schema,/CREATE TABLE IF NOT EXISTS project_insights/);assert.match(schema,/CREATE TABLE IF NOT EXISTS review_acts/);
assert.doesNotMatch(publicPages,/context|project_insights/);
assert.match(server,/DELETE FROM project_insights WHERE user_id=\$1/);assert.match(server,/DELETE FROM review_acts WHERE user_id=\$1/);
assert.match(server,/saveProject\(pool,req\.userId,payload,project\.id\)/);
console.log('Phase 4 S6 fixture proofs passed.');
