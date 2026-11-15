import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { WEBSITE_REVIEW_DOH_RESOLVERS, WEBSITE_REVIEW_OUTCOME_CLASSES, readWebsitePages, performWebsiteReview, listWebsiteReviews } from '../../src/website-review.js';

const publicIp='93.184.216.34';
const privateIp='172.24.0.5';
const dnsCalls=[];
function dohStub(answerByType, fail=false) {
  return async (input, options={}) => {
    const url=new URL(input);dnsCalls.push({url,options});
    if(fail)throw Error('resolver fixture failure');
    const type=url.searchParams.get('type');
    const answer=answerByType[type]||[];
    return new Response(JSON.stringify({Status:0,Answer:answer.map(data=>({type:type==='A'?1:28,data}))}),{status:200,headers:{'content-type':'application/dns-json'}});
  };
}
function siteAnswer(status=200,contentType='text/html; charset=utf-8',text='<main>Readable page.</main>',headers={}) {
  return new Response(text,{status,headers:{'content-type':contentType,...headers}});
}

// F1: use public DoH answers and pin the HTTP request. A supplied system resolver must never run.
let systemLookups=0;let requests=[];
const f1=await readWebsitePages('https://site.test/',{
  lookup:async()=>{systemLookups++;return[{address:privateIp,family:4}]},
  dohFetchImpl:dohStub({A:[publicIp],AAAA:[]}),
  fetchImpl:async(url,options)=>{requests.push({url,options});return siteAnswer();},
});
assert.equal(f1.pages.length,1);assert.equal(systemLookups,0);assert.equal(requests[0].options.pinnedAddress,publicIp);assert.equal(requests[0].options.host,'site.test');assert.equal(requests[0].options.servername,'site.test');assert.equal(requests[0].options.rejectUnauthorized,true);
assert.deepEqual(f1.outcomes,[{address:'https://site.test/',outcome:'read'}]);
assert.ok(dnsCalls.every(x=>WEBSITE_REVIEW_DOH_RESOLVERS.includes(x.url.origin+x.url.pathname)));
assert.deepEqual(dnsCalls.slice(0,2).map(x=>x.url.searchParams.get('type')).sort(),['A','AAAA']);
console.log('F1 PASS: public DoH answers used; private system resolver was not called; connection pinned to validated public IP.');

// F2: all blocked answers refuse before any connection.
requests=[];dnsCalls.length=0;
const f2=await readWebsitePages('https://blocked.test/',{dohFetchImpl:dohStub({A:[privateIp],AAAA:['fe80::1']}),fetchImpl:async(...args)=>{requests.push(args);return siteAnswer();}});
assert.equal(f2.pages.length,0);assert.equal(f2.fetchCalls,0);assert.equal(requests.length,0);assert.deepEqual(f2.outcomes,[{address:'https://blocked.test/',outcome:'guard_refused'}]);
console.log('F2 PASS: all blocked answers refused without a connection.');

// F3: mixed answers connect only to the public answer.
requests=[];dnsCalls.length=0;
const f3=await readWebsitePages('https://mixed.test/',{dohFetchImpl:dohStub({A:[privateIp,publicIp],AAAA:[]}),fetchImpl:async(url,options)=>{requests.push(options);return siteAnswer();}});
assert.equal(f3.pages.length,1);assert.deepEqual(requests.map(x=>x.pinnedAddress),[publicIp]);
console.log('F3 PASS: blocked mixed answer filtered; only public IP was used.');

// F4: blocked redirect target is recorded as redirect_refused and never contacted.
requests=[];let targetDns=[];
const f4=await readWebsitePages('https://origin.test/',{resolveImpl:async host=>{if(host==='origin.test')return[publicIp];targetDns.push(host);return[privateIp];},fetchImpl:async(url,options)=>{requests.push(url);return new Response('',{status:302,headers:{location:'https://blocked-target.test/'}});}});
assert.deepEqual(requests,['https://origin.test/']);assert.deepEqual(targetDns,['blocked-target.test']);assert.deepEqual(f4.outcomes,[{address:'https://origin.test/',outcome:'redirect_refused'},{address:'https://blocked-target.test/',outcome:'redirect_refused'}]);
console.log('F4 PASS: blocked redirect target recorded as redirect_refused; no connection made to it.');

// F5: primary and fallback both fail; no system resolver is consulted.
dnsCalls.length=0;systemLookups=0;
const f5=await readWebsitePages('https://dns-fail.test/',{lookup:async()=>{systemLookups++;return[{address:publicIp,family:4}]},dohFetchImpl:dohStub({},true),fetchImpl:async()=>{throw Error('must not connect');}});
assert.equal(f5.pages.length,0);assert.equal(f5.outcomes[0].outcome,'dns_failed');assert.equal(systemLookups,0);assert.equal(dnsCalls.length,4);assert.deepEqual([...new Set(dnsCalls.map(x=>x.url.origin))],['https://cloudflare-dns.com','https://dns.google']);
console.log('F5 PASS: both public resolvers failed; dns_failed recorded; system resolver not consulted.');

// F6: snapshot stores read, status, and content-type outcomes with the page addresses.
const dbState={reviews:[],acts:[]};const db={async query(sql,args=[]){
  if(sql.startsWith('INSERT INTO website_reviews')){dbState.reviews.push({id:args[0],user_id:args[1],project_id:args[2],read_date:args[3],pages:JSON.parse(args[4]),outcome:args[5],findings:JSON.parse(args[6]),dismissed:false});return{rowCount:1,rows:[]};}
  if(sql.startsWith('UPDATE review_acts'))return{rowCount:1,rows:[]};
  if(sql.startsWith('SELECT id,read_date,pages,outcome,findings,dismissed,created_at FROM website_reviews'))return{rows:dbState.reviews.filter(x=>x.user_id===args[0]&&x.project_id===args[1])};
  throw Error(`Unexpected SQL: ${sql}`);
}};
const mixed=await performWebsiteReview({db,userId:'u',projectId:'mixed',websiteUrl:'https://one.test/',project:{title:'Test'},readDate:'2026-11-15',readOptions:{resolveImpl:async()=>[publicIp],fetchImpl:async url=>{
  if(url==='https://one.test/')return new Response('<main>one</main><a href="/two">two</a><a href="/three">three</a>',{headers:{'content-type':'text/html'}});
  if(url.endsWith('/two'))return siteAnswer(503,'text/html','down');
  return siteAnswer(200,'application/json','{}');
}},callModel:async()=>({value:{findings:[]},replyChars:0,usage:null}),reserveAct:async()=>({id:'act-mixed'})});
const listed=await listWebsiteReviews(db,'u','mixed');assert.deepEqual(listed[0].fetch_outcomes.map(x=>x.outcome),['read','http_status','not_html']);
assert.deepEqual(listed[0].pages,['https://one.test/']);
console.log('F6 PASS: snapshot representation carries read, http_status, and not_html outcomes per address.');

// F7: request adapter receives the pinned IP, hostname SNI, and strict certificate verification settings.
requests=[];const transport=await readWebsitePages('https://tls.test/',{resolveImpl:async()=>[publicIp],fetchImpl:async(url,options)=>{requests.push({url,options});return siteAnswer();}});
assert.equal(transport.pages.length,1);assert.equal(requests[0].options.rejectUnauthorized,true);assert.equal(requests[0].options.servername,'tls.test');
const source=await readFile(new URL('../../src/website-review.js',import.meta.url),'utf8');assert.match(source,/rejectUnauthorized:true/);assert.match(source,/checkServerIdentity:\(name,cert\)=>tls\.checkServerIdentity\(hostname,cert\)/);
console.log('F7 PASS: injected connection options assert verification on; production HTTPS request sets rejectUnauthorized and hostname verification.');

// F8: a non-timeout connection or TLS error has its own class, distinct from timeout.
const transportFailure=await readWebsitePages('https://connect-fail.test/',{resolveImpl:async()=>[publicIp],fetchImpl:async()=>{const error=Error('certificate rejected');error.code='CERT_REJECTED';throw error;}});
const timeoutFailure=await readWebsitePages('https://timeout.test/',{resolveImpl:async()=>[publicIp],fetchImpl:async()=>{const error=Error('request timed out');error.code='ETIMEDOUT';throw error;}});
assert.ok(WEBSITE_REVIEW_OUTCOME_CLASSES.includes('transport_failed'));assert.equal(transportFailure.outcomes[0].outcome,'transport_failed');assert.equal(timeoutFailure.outcomes[0].outcome,'timeout');
console.log('F8 PASS: TLS/connection failure is transport_failed; timeout remains timeout.');
