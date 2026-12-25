import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import pg from 'pg';
import { ensureSchema } from '../src/db-schema.js';
import { readGraph } from '../src/graph.js';
import { listProjects, getProject } from '../src/projects.js';

assert.ok(process.env.TEST_DATABASE_URL, 'Set a fresh disposable local database URL.');
const url = new URL(process.env.TEST_DATABASE_URL);
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname));
assert.match(url.pathname, /^\/s3_[a-z0-9_]+$/);
const db = new pg.Pool({ connectionString: url.href });
const user = 's3';
function kept(problem, option) {
  if (problem.decision?.kind === 'pick') return problem.decision.optionId === option.id;
  if (problem.decision?.kind === 'own') return problem.decision.optionId === option.id && option.origin === 'user';
  return !problem.decision && [4, 5].includes(problem.rating);
}
function titleCase(tag) {
  return tag.split(' ').map(word => word ? word[0].toUpperCase() + word.slice(1) : word).join(' ');
}
function tagsFor(problem) {
  return [...new Set([...problem.tags, ...problem.options.flatMap(option => [option.mechanismTag, option.audienceTag])]
    .map(value => String(value || '').trim()).filter(Boolean))];
}
// Independent copy of the original scan, including its order and tag matching.
function reference(problem, problems) {
  const links = [];
  for (const rawTag of tagsFor(problem)) {
    const tag = rawTag.toLowerCase();
    const ideas = [];
    for (const target of problems) for (const option of target.options) {
      const carries = [option.mechanismTag, option.audienceTag].some(value => String(value || '').trim().toLowerCase() === tag)
        || (target.tags.some(value => value.trim().toLowerCase() === tag) && target.options.some(candidate => kept(target, candidate)));
      if (target.id !== problem.id && kept(target, option) && carries)
        ideas.push({ optionId: option.id, problemId: target.id, problemTitle: target.title });
    }
    if (ideas.length) links.push({ kind: 'shared-tag', tag: titleCase(rawTag), ideas });
  }
  return links;
}
async function timed(all) {
  const start = performance.now();
  const graph = await readGraph(db, user, null, all);
  console.log(`readGraph ${all ? 'all' : 'latest'}: ${(performance.now() - start).toFixed(1)} ms (${graph.problems.length} problems)`);
  return graph.problems;
}
try {
  assert.equal((await db.query("SELECT count(*)::int n FROM information_schema.tables WHERE table_schema='public'")).rows[0].n, 0);
  await ensureSchema(db);
  await db.query("INSERT INTO profiles(user_id,profile_json) VALUES($1,$2)", [user, { projects: ['Fixture project'] }]);
  await db.query(`INSERT INTO weeks(id,user_id,week_start,state,version)
    SELECT 'w'||w,$1,date '2025-01-06' + (w % 52)*7,'ready',CASE WHEN w>=52 THEN 2 ELSE 1 END
    FROM generate_series(0,55) w`, [user]);
  await db.query(`INSERT INTO problems(id,week_id,user_id,title,statement,gate_facts,lane,geography,tags,lead_article)
    SELECT 'p'||w||'-'||n,'w'||w,$1,'Problem '||w||'-'||n,'Statement','[]','Novel','City',
      jsonb_build_array(' Tag '||((w+n)%8),'tag '||((w+n+1)%8)), '{}'
    FROM generate_series(0,55) w CROSS JOIN generate_series(0,11) n`, [user]);
  await db.query(`INSERT INTO options(id,user_id,problem_id,origin,position,text,mechanism_tag,audience_tag)
    SELECT p.id||'-o'||n,$1,p.id,CASE WHEN n=2 THEN 'user' ELSE 'model' END,n,'Option',
      'tag '||((length(p.id)+n)%8),' TAG '||((length(p.id)+n+2)%8)
    FROM problems p CROSS JOIN generate_series(0,2) n WHERE p.user_id=$1`, [user]);
  await db.query(`INSERT INTO ratings(user_id,problem_id,interest)
    SELECT $1,id,CASE WHEN id LIKE '%-0' THEN 5 ELSE 4 END FROM problems
    WHERE user_id=$1 AND right(id,1)::int % 3=0`, [user]);
  await db.query(`INSERT INTO decisions(id,user_id,problem_id,kind,option_id)
    SELECT 'd'||id,$1,id,CASE right(id,1)::int % 4 WHEN 0 THEN 'pick' WHEN 1 THEN 'own' ELSE 'none' END,
      CASE right(id,1)::int % 4 WHEN 0 THEN id||'-o0' WHEN 1 THEN id||'-o2' ELSE NULL END
    FROM problems WHERE user_id=$1 AND right(id,1)::int % 4<>2`, [user]);
  await db.query(`INSERT INTO projects(id,user_id,origin,title,description)
    SELECT 'j'||n,$1,'external','Project '||n,'' FROM generate_series(1,12) n`, [user]);
  await db.query(`INSERT INTO project_tools(project_id,tool_key,name,level,position)
    SELECT id,'tool','Tool','understands',1 FROM projects WHERE user_id=$1
    UNION ALL SELECT id,'other','Other',NULL,2 FROM projects WHERE user_id=$1`, [user]);
  await db.query(`INSERT INTO project_tags(project_id,tag_key,name,position)
    SELECT id,'tag','Tag',1 FROM projects WHERE user_id=$1`, [user]);
  await db.query("INSERT INTO user_tools(id,user_id,name,name_key,level,source) VALUES('ut',$1,'Tool','tool','expert','manual')", [user]);
  const latest = await timed(false);
  const all = await timed(true);
  if (process.env.S3_TIMING_ONLY !== '1') {
    assert.equal(latest.length, 624);
    assert.equal(all.length, 672);
    console.log('P2 PASS');
    let actualCount = 0, referenceCount = 0;
    for (const problem of latest) {
      const actual = problem.links.filter(link => link.kind === 'shared-tag');
      const expected = reference(problem, latest);
      assert.deepEqual(actual, expected);
      actualCount += actual.length;
      referenceCount += expected.length;
    }
    assert.ok(actualCount > 0);
    assert.equal(actualCount, referenceCount);
    console.log(`P1 PASS: ${actualCount} shared-tag links`);
    let count = 0;
    const counted = { query(...args) { count++; return db.query(...args); } };
    const projects = await listProjects(counted, user);
    const twelve = count;
    const expected = [];
    for (const project of projects.projects) expected.push(await getProject(db, user, project.id));
    assert.equal(expected.length, 12);
    assert.deepEqual(projects.projects, expected);
    console.log('P4 PASS');
    await db.query('DELETE FROM projects WHERE user_id=$1 AND id<>$2', [user, projects.projects[0].id]);
    count = 0;
    const one = await listProjects(counted, user);
    assert.equal(one.projects.length, 1);
    assert.equal(count, twelve);
    assert.ok(count <= 5);
    console.log(`P3 PASS: 1=${count}, 12=${twelve} queries`);
    const picked = latest.find(p => p.decision?.kind === 'pick');
    assert.ok(picked);
    assert.deepEqual(picked.links.find(l => l.kind === 'pick'), { kind: 'pick', optionId: picked.decision.optionId, count: 2 });
    assert.ok(picked.links.some(l => l.kind === 'passed-over'));
    console.log('P5 PASS');
  }
} finally { await db.end(); }
