import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
const server = await readFile(new URL('../../src/server.js', import.meta.url), 'utf8');
const schema = await readFile(new URL('../../src/db-schema.js', import.meta.url), 'utf8');
const fixture = JSON.parse(await readFile(new URL('../phase4-01/fixtures/cards.json', import.meta.url), 'utf8'));
const gateStart=server.indexOf('function optionShapePatterns()'),gateEnd=server.indexOf('function rawDiagnosticValue',gateStart),gateContext={};vm.runInNewContext(`${server.slice(gateStart,gateEnd)}\nglobalThis.instructions=composeGenerationGateInstructions();`,gateContext);
const qualityStart=server.indexOf('const qualityStopWords'), validatorEnd=server.indexOf('\nconst problemShapeStopWords',qualityStart);
const helperStart=server.indexOf('function universalToolKey'), helperEnd=server.indexOf('// The search function',helperStart);
const ctx={universalTools:['paper','pen','notebook','phone calls','SMS','WhatsApp','radio','email'],snapshotToolKey:n=>String(n||'').toLowerCase().replace(/\s*[—–-]\s*(expert|understands|wants to learn|want_to_learn)$/i,'').trim(),dayMs:86400000,laneNames:['Novel','Interest','Project'],optionIntents:['career','learning','fun','community'],problemIntents:['career','learning','fun','community','Personal change'],optionToolRelations:['yours_expert','yours_known','yours_to_learn','adjacent','new'],toolNameKey:n=>String(n||'').toLowerCase().trim(),factLabel:i=>String.fromCharCode(65+i),cleanLines:x=>Array.isArray(x)?x:[],optionShapeLabel:()=> 'service',optionShapePatterns:()=>[[/service/,/clinic/]],callForUser:async()=>({value:{supported:true},costUsd:0}),validDirection:()=>true,validProblemShape:()=>true,validFirstMove:()=>true};
vm.runInNewContext(`${server.slice(helperStart,helperEnd)}\n${server.slice(qualityStart,validatorEnd)}\nglobalThis.validateProblems=validateProblems;`,ctx);
const article={title:'Clinic intake',publisher:'Test',date:new Date().toISOString(),publishedAt:new Date().toISOString(),query:'Indonesia',geography:'Jakarta',link:'https://x.test'};
const profile={...fixture.profile,geography:{city:'Jakarta',region:'DKI Jakarta',country:'Indonesia'},facts:['Worked at Acme.','Based in Jakarta.']};
const options=(tool='paper',rel='yours_known')=>[
{role:'strong',text:'Offer a manual service for clinic staff',differenceLabel:'quick',mechanismTag:'service',audienceTag:'clinics',intent:'career',type:'Digital',scale:'work',tools:[{name:tool,relation:rel}]},
{role:'unusual',text:'Teach clinic staff to map intake forms',differenceLabel:'simple',mechanismTag:'teaching',audienceTag:'clinics',intent:'learning',type:'In-person',scale:'community',tools:[{name:'Interviewing',relation:'yours_known'}]},
{role:'wild',text:'Run a manual survey for clinic staff',differenceLabel:'wide',mechanismTag:'survey',audienceTag:'clinics',intent:'community',type:'Physical',scale:'habits',tools:[{name:'Interviewing',relation:'yours_known'}]}];
const cand=(geography='Jakarta',over={})=>({title:'Clinic intake forms',whoHasIt:'Clinic staff',statement:'Clinic staff cannot reconcile repeat forms, so a shared review cuts duplicate entry.',direction:'Compare intake forms.',firstMoveAction:'Test three forms and record repeat fields; stop if none repeat.',firstMoveTarget:'three clinic staff',firstMoveMinutes:45,sourceIndex:0,lane:'Novel',geography,factRefs:['A','B'],tags:['clinic'],intent:'career',type:'Digital',scale:'work',durability:3,options:options(),...over});
const held=[{name:'Interviewing',level:'understands'}];
const run=(c,tools=held,p=profile,a=article)=>ctx.validateProblems('fixture',[c],[a],p,[...Object.values(p.geography).filter(Boolean).map(query=>({query,label:'national'})),{query:'global',label:'global'}],tools);
// P1 access check: universal citations pass and an unknown, needed outside tool still fails.
const universalOptions=options('paper','yours_known').map(o=>({...o,tools:[{name:'paper and pen',relation:'yours_known'},{name:'WhatsApp messages',relation:'yours_known'}]}));
let good=await run(cand('Jakarta',{options:universalOptions})); assert.equal(good.drops.bad_option_tool_access,0);
const outside=options('Telegram bot','new'); let bad=await run(cand('Jakarta',{options:outside})); assert.equal(bad.drops.bad_option_tool_access,1); console.log('P1 PASS');
// P2 both composed prompt texts name the combined list.
const first=server.slice(server.indexOf('    const system = `For this run'),server.indexOf('\n    const userPayload',server.indexOf('    const system = `For this run')));
const promptContext={settings:{profile_share:60},placeFloor:3,universalTools:['paper','pen','notebook','phone calls','SMS','WhatsApp','radio','email'],...gateContext.instructions};vm.runInNewContext(`${first}\nglobalThis.out=system;`,promptContext);
const repair=server.slice(server.indexOf('        const shapeRepair = `'),server.indexOf('\n        const directionRepair',server.indexOf('        const shapeRepair = `')));
const repairContext={previous:{drops:{bad_problem_shape:1},qualityDrops:{}},universalTools:promptContext.universalTools,...gateContext.instructions};vm.runInNewContext(`${repair}\nglobalThis.out=shapeRepair;`,repairContext);
for(const text of [promptContext.out,repairContext.out]) assert.match(text,/recorded tools[\s\S]*paper, pen, notebook, phone calls, SMS, WhatsApp, radio, email/); console.log('P2 PASS');
// P3 equivalent Figma snapshot and citation forms match by toolNameKey.
let fig=await run(cand('Jakarta',{options:options('Figma','yours_known')}),[{name:'Figma — understands',level:'understands'},{name:'Interviewing',level:'understands'}]); assert.equal(fig.drops.bad_option_tool_access,0); console.log('P3 PASS: snapshot “Figma — understands” matches citation “Figma”.');
// P4 admin hierarchy and unrelated geographies.
const geoProfile={...profile,geography:{city:'Jakarta',region:'DKI Jakarta',country:'Indonesia'}};
const geoArticle={...article,geography:'Jakarta'};
assert.equal((await run(cand('DKI Jakarta'),held,geoProfile,geoArticle)).drops.bad_geography,0);
assert.equal((await run(cand('Indonesia'),held,geoProfile,geoArticle)).drops.bad_geography,0);
assert.equal((await run(cand('Samoa'),held,geoProfile,{...article,geography:'Fiji'})).drops.bad_geography,1);
assert.equal((await run(cand('Fiji'),held,geoProfile,{...article,geography:'Fiji'})).drops.bad_geography,1); console.log('P4 PASS');
// P5 fact evidence and failed predicate are stored for a failed fact check.
const noGate={...profile,facts:['Worked at Acme.','Based in Jakarta.']}; const failed=await run(cand('Jakarta'),held,noGate); const diag=failed.candidateDiagnostics[0];assert.equal(diag.failedFactPredicate,'must_match_market_or_service_terms');assert.deepEqual(JSON.parse(JSON.stringify(diag.factTexts)),[{letter:'A',text:'Worked at Acme.'},{letter:'B',text:'Based in Jakarta.'}]);
assert.match(schema,/fact_texts jsonb/); assert.match(schema,/failed_fact_predicate text/);console.log('P5 PASS');
// P6 inspect split, relation snapshots, and derive old combined verdict.
assert.ok(diag.optionDetails.every(o=>typeof o.toolValidity==='boolean'&&typeof o.profileSupportedShape==='boolean'&&o.shapePass===(o.toolValidity&&o.profileSupportedShape)));
assert.deepEqual(JSON.parse(JSON.stringify(fig.candidateDiagnostics[0].optionDetails[0].tools[0].matchedSnapshot)),{name:'Figma — understands',level:'understands'});assert.ok(fig.candidateDiagnostics[0].optionDetails[0].tools[0].relation==='held');console.log('P6 PASS');
// P7 established row and aggregate evidence proofs.
execFileSync(process.execPath,['tests/phase5-f2a/prove.mjs'],{stdio:'inherit'});execFileSync(process.execPath,['tests/phase5-f2a2/prove.mjs'],{stdio:'inherit'});assert.equal(diag.failedChecks.filter(Boolean).length,diag.failedChecks.length);for(const check of ['g3','shape'])assert.equal(diag.failedChecks.includes(check)?1:0,failed.qualityDrops[check]);console.log('P7 PASS: F2a, F2a-2, and new fixture row verdicts match aggregates.');
// P8 current base fixture and F2c base validator have the same acceptance and counters.
const base=execFileSync('git',['show','origin/main:src/server.js'],{encoding:'utf8'});const bstart=base.indexOf('const qualityStopWords'),bend=base.indexOf('\nconst problemShapeStopWords',bstart);const baseCtx={...ctx};vm.runInNewContext(`${base.slice(bstart,bend)}\nglobalThis.validateProblems=validateProblems;`,baseCtx);
const baseCandidate=cand('Jakarta',{options:options('Interviewing','yours_known')});const current=await run(baseCandidate);const baseline=await baseCtx.validateProblems('fixture',[baseCandidate],[article],profile,[{query:'Jakarta',label:'city'}],held);
assert.equal(current.problems.length,baseline.problems.length);for(const key of Object.keys(baseline.drops))assert.equal(current.drops[key],baseline.drops[key]);console.log('P8 PASS: validator behavior for this base candidate and its gate counters; excludes provider calls, DB writes, and run selection.');
