import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import pg from 'pg';
import express from 'express';
import { ensureSchema } from '../src/db-schema.js';
import { readPublicShowcase, renderShowcase, readPublicPortfolio, readPublicProject } from '../src/public-pages.js';

assert.ok(process.env.TEST_DATABASE_URL, 'Use a fresh disposable local database.');
const url = new URL(process.env.TEST_DATABASE_URL);
assert.ok(['127.0.0.1','localhost','[::1]'].includes(url.hostname));
assert.match(url.pathname, /^\/s1_[a-z0-9_]+$/);
const db = new pg.Pool({ connectionString: url.href });
const source = await readFile(new URL('../src/server.js', import.meta.url), 'utf8');
let captured;
class Pool { constructor(options) { captured = options; } }
const construction = source.match(/new Pool\(\{ connectionString: process\.env\.DATABASE_URL, max: \d+, idleTimeoutMillis: \d+, allowExitOnIdle: true(?:, connectionTimeoutMillis: \d+)? \}\)/);
assert.ok(construction, 'Pool construction marker');
vm.runInNewContext(construction[0], { Pool, process: { env: { DATABASE_URL: url.href } } });
assert.equal(captured.max, 5);
assert.equal(captured.connectionTimeoutMillis, 5000);
const appPool = new pg.Pool(captured);
let server, held;
const user = 's1-founder';
process.env.PUBLIC_SHOWCASE_USER_ID = user;
function counter(pool) {
  const calls = [];
  return { calls, query(sql, params) { calls.push(sql); return pool.query(sql, params); } };
}
const weekQueries = counted => counted.calls.filter(sql => sql.includes('FROM problems p')).length;
try {
  assert.equal((await db.query("SELECT count(*)::int n FROM information_schema.tables WHERE table_schema='public'")).rows[0].n, 0);
  await ensureSchema(db);
  const sleeping = Array.from({ length: 5 }, () => appPool.query('SELECT pg_sleep(7)'));
  const start = performance.now();
  await assert.rejects(appPool.query('SELECT 1'), /timeout/i);
  const elapsed = performance.now() - start;
  assert.ok(elapsed >= 3000 && elapsed < 12000, 'Bounded connection wait');
  await Promise.all(sleeping);
  console.log('P1 PASS: max 5, timeout 5000 ms, real wait', Math.round(elapsed), 'ms.');

  for (let w = 0; w < 8; w++) {
    const week = 'week-' + w;
    const date = '2026-11-' + String(20 - w).padStart(2, '0');
    await db.query("INSERT INTO weeks(id,user_id,week_start,state,created_at) VALUES($1,$2,$3,'ready',$3::date)", [week,user,date]);
    const count = [1,4].includes(w) ? 3 : 4;
    for (let i = 0; i < count; i++) {
      const id = week + '-p' + i;
      await db.query(`INSERT INTO problems(id,week_id,user_id,title,who_has_it,statement,direction,deliverable,first_move,gate_facts,lane,geography,lead_article,created_at)
        VALUES($1,$2,$3,$1,'Clinic staff','Forms repeat','Map forms','Form map','Ask staff','["clinic work"]','Novel','City','{}',$4)`, [id,week,user,new Date(2026,10,20-w,0,0,i)]);
      await db.query("INSERT INTO problem_sources(id,user_id,problem_id,title,type,link) VALUES($1,$2,$3,'Source','news_article','https://example.test/source')", [id+'-source',user,id]);
      for (const [j, role] of ['strong','unusual','wild'].entries())
        await db.query("INSERT INTO options(id,user_id,problem_id,role,origin,position,text) VALUES($1,$2,$3,$4,'model',$5,$4)", [id+'-'+role,user,id,role,j]);
    }
  }
  const sets = await readPublicShowcase(db);
  assert.equal(sets.length, 5);
  assert.deepEqual(sets.map(s => s.date), ['2026-11-20','2026-11-18','2026-11-17','2026-11-15','2026-11-14']);
  assert.deepEqual(sets[0].cards.map(c => c.title), [0,1,2,3].map(i => 'week-0-p'+i));
  console.log('P2 PASS: five qualifying sets, newest first, seeded card order.');
  const limited = counter(db);
  assert.deepEqual(await readPublicShowcase(limited, 1), [sets[0]]);
  assert.equal(weekQueries(limited), 1);
  console.log('P3 PASS: one set and one problem query.');

  const marker = "app.get('/showcase/home'";
  const a = source.indexOf(marker), b = source.indexOf('\n', a);
  assert.ok(a >= 0 && b > a, 'Isolated home route');
  const app = express(), routeDb = counter(db);
  vm.runInNewContext(source.slice(a,b), { app, pool: routeDb, dbReady: true, readPublicShowcase, renderShowcase });
  server = await new Promise(resolve => { const s = app.listen(0,'127.0.0.1',() => resolve(s)); });
  const response = await fetch('http://127.0.0.1:' + server.address().port + '/showcase/home');
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.equal((html.match(/class="showcase-card"/g) || []).length, 2);
  for (let i = 0; i < 4; i++) assert.equal(html.includes('week-0-p'+i), i < 2);
  assert.equal(weekQueries(routeDb), 1);
  console.log('P4 PASS: home HTTP 200, first two cards, one problem query.');

  await db.query("INSERT INTO public_profiles(user_id,handle,display_name,short_bio,long_bio,website_url,is_public) VALUES($1,'s1-founder','Founder','Short','Long','https://example.test',true)", [user]);
  await db.query("INSERT INTO public_profile_answers(id,user_id,question_code,answer_text,position) VALUES('answer',$1,'free_month','Answer',1)", [user]);
  async function addLinkPhoto(kind, id) {
    for (let j = 1; j <= 2; j++)
      await db.query('INSERT INTO owner_links(id,user_id,owner_kind,owner_id,label,url,position) VALUES($1,$2,$3,$4,$5,$6,$7)', [id+'-link'+j,user,kind,id,'Link '+j,'https://example.test/'+id+'/'+j,j]);
    await db.query("INSERT INTO owner_photos(id,user_id,owner_kind,owner_id,mime_type,bytes,alt_text) VALUES($1,$2,$3,$4,'image/png',$5,$6)", [id+'-photo',user,kind,id,Buffer.from([1]),'Photo '+id]);
  }
  await addLinkPhoto('profile',user);
  async function addProject(i) {
    const id = 'project-'+i;
    await db.query("INSERT INTO projects(id,user_id,origin,title,visibility,public_slug,portfolio_order) VALUES($1,$2,'external',$1,'public',$1,$3)", [id,user,i]);
    for (let j = 1; j <= 2; j++) {
      const name = id+'-'+j;
      await db.query('INSERT INTO project_tags(project_id,tag_key,name,position) VALUES($1,$2,$2,$3)', [id,name,j]);
      await db.query("INSERT INTO user_tools(id,user_id,name,name_key,level,source) VALUES($1,$2,$1,$1,'expert','manual')", [name,user]);
      await db.query('INSERT INTO project_tools(project_id,tool_key,name,position) VALUES($1,$2,$2,$3)', [id,name,j]);
    }
    await addLinkPhoto('project',id);
  }
  for (let i = 1; i <= 3; i++) await addProject(i);
  const three = counter(db);
  assert.equal((await readPublicPortfolio(three,'s1-founder')).projects.length, 3);
  await addProject(4);
  const four = counter(db);
  const portfolio = await readPublicPortfolio(four,'s1-founder');
  assert.equal(three.calls.length, four.calls.length);
  assert.equal(portfolio.display_name, 'Founder');
  assert.equal(portfolio.short_bio, 'Short');
  assert.equal(portfolio.long_bio, 'Long');
  assert.equal(portfolio.website_url, 'https://example.test');
  assert.deepEqual(portfolio.answers, [{ question_code:'free_month',answer_text:'Answer',position:1 }]);
  const expectedLinks = id => [1,2].map(j => ({label:'Link '+j,url:'https://example.test/'+id+'/'+j}));
  assert.deepEqual(portfolio.links, expectedLinks(user));
  assert.deepEqual(portfolio.photo, {alt_text:'Photo '+user});
  assert.equal(portfolio.projects.length, 4);
  for (const [index, project] of portfolio.projects.entries()) {
    const id = 'project-'+(index+1);
    assert.equal(project.id, id);
    const names = [1,2].map(j => id+'-'+j);
    assert.deepEqual(project.tags, names);
    assert.deepEqual(project.tools, names.map(name => ({name,level:'expert'})));
    assert.deepEqual(project.links, expectedLinks(id));
    assert.deepEqual(project.photo, {alt_text:'Photo '+id});
  }
  assert.deepEqual((await readPublicProject(db,'s1-founder','project-2')).project, portfolio.projects[1]);
  console.log('P5 PASS: equal query counts', four.calls.length, 'for 3 and 4 projects; all fields and ordering checked.');

  held = await appPool.connect();
  await held.query('BEGIN');
  const results = await Promise.all(Array.from({length:12}, (_,i) =>
    i%3 === 0 ? readPublicShowcase(appPool) : i%3 === 1 ? readPublicShowcase(appPool,1) : readPublicPortfolio(appPool,'s1-founder')));
  for (const [i,result] of results.entries()) {
    if (i%3 === 2) assert.equal(result.projects.length, 4);
    else assert.equal(result.length, i%3 === 0 ? 5 : 1);
  }
  console.log('P6 PASS: 12 mixed reads with one transaction held.');
} finally {
  if (held) { try { await held.query('ROLLBACK'); } finally { held.release(); } }
  if (server) await new Promise(resolve => server.close(resolve));
  await appPool.end();
  await db.end();
}
