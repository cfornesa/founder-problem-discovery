import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import pg from 'pg';

const databaseUrl = process.env.FPD_PROOF_DATABASE_URL;
if (!databaseUrl) throw new Error('Set FPD_PROOF_DATABASE_URL to a disposable PostgreSQL database.');
const { Client } = pg;
const client = new Client({ connectionString: databaseUrl });
const userId = `issue147-${crypto.randomUUID()}`;
const otherUserId = `issue147-other-${crypto.randomUUID()}`;
const port = 23147 + Math.floor(Math.random() * 1000);
const base = `http://127.0.0.1:${port}`;
const env = { ...process.env, DATABASE_URL: databaseUrl, PORT: String(port), NODE_ENV: 'test', ALLOW_LOCAL_TEST_USER: 'true', SCHEDULER_INTERVAL_MS: '3600000' };
let server;

async function waitForServer() {
  const end = Date.now() + 20000;
  while (Date.now() < end) {
    if (server.exitCode !== null) throw new Error(`Server exited with code ${server.exitCode}.`);
    try {
      const response = await fetch(`${base}/api/status`);
      if (response.ok && (await response.json()).databaseReady) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error('Server did not become ready.');
}

async function request(path, method, body, owner = userId) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { 'content-type': 'application/json', origin: base, 'x-local-test-user': owner },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}

try {
  await client.connect();
  server = spawn(process.execPath, ['src/server.js'], { cwd: process.cwd(), env, stdio: 'ignore' });
  await waitForServer();
  const oldWeek = `issue147-old-${crypto.randomUUID()}`;
  const newWeek = `issue147-new-${crypto.randomUUID()}`;
  const otherWeek = `issue147-other-week-${crypto.randomUUID()}`;
  const oldDecisionProblem = `issue147-old-decision-${crypto.randomUUID()}`;
  const oldDeleteProblem = `issue147-old-delete-${crypto.randomUUID()}`;
  const newDecisionProblem = `issue147-new-decision-${crypto.randomUUID()}`;
  const newDeleteProblem = `issue147-new-delete-${crypto.randomUUID()}`;
  const otherProblem = `issue147-other-problem-${crypto.randomUUID()}`;
  const oldOption = `issue147-old-option-${crypto.randomUUID()}`;
  const newOption = `issue147-new-option-${crypto.randomUUID()}`;
  const lead = JSON.stringify({ title: 'Fixture source', publisher: 'Fixture', publishedAt: '2026-11-20', link: 'https://example.test/source' });
  const seedWeek = async (id, owner, start, version, problems) => {
    await client.query('INSERT INTO weeks(id,user_id,week_start,version,state,created_at) VALUES($1,$2,$3,$4,\'ready\',$5)', [id, owner, start, version, `${start}T12:00:00Z`]);
    for (const problemId of problems) await client.query(`INSERT INTO problems(id,week_id,user_id,title,statement,gate_facts,lane,geography,tags,lead_article)
      VALUES($1,$2,$3,$1,'Fixture statement','[]','Novel','Fixture','[]',$4::jsonb)`, [problemId, id, owner, lead]);
  };
  await seedWeek(oldWeek, userId, '2026-11-10', 1, [oldDecisionProblem, oldDeleteProblem]);
  await seedWeek(newWeek, userId, '2026-11-17', 1, [newDecisionProblem, newDeleteProblem]);
  await seedWeek(otherWeek, otherUserId, '2026-11-17', 1, [otherProblem]);
  const seedOption = (id, problemId) => client.query(`INSERT INTO options(id,user_id,problem_id,role,origin,position,text,difference_label,mechanism_tag,audience_tag)
    VALUES($1,$2,$3,'strong','model',1,'Fixture project','Small start','Fixture','Founder')`, [id, userId, problemId]);
  await seedOption(oldOption, oldDecisionProblem);
  await seedOption(newOption, newDecisionProblem);

  for (const [weekId, problemId, optionId, deleteId, label] of [
    [oldWeek, oldDecisionProblem, oldOption, oldDeleteProblem, 'older'],
    [newWeek, newDecisionProblem, newOption, newDeleteProblem, 'newest'],
  ]) {
    const decision = await request(`/api/problems/${problemId}/decision`, 'POST', { kind: 'pick', optionId });
    assert.equal(decision.status, 200, `${label} decision`);
    assert.equal(decision.body.decision.kind, 'pick');
    const decisionId = decision.body.decision.id;
    assert.equal((await request(`/api/problems/${problemId}/rating`, 'PUT', { rating: 4 })).status, 200, `${label} rating`);
    assert.equal((await request(`/api/decisions/${decisionId}/edit`, 'POST', { afterText: 'Edited fixture project' })).status, 200, `${label} decision edit`);
    assert.equal((await request(`/api/decisions/${decisionId}/chips`, 'POST', { kind: 'pick_reason', value: 'best_fit' })).status, 200, `${label} chips`);
    assert.equal((await request(`/api/problems/${problemId}/not-me`, 'PUT', { notMe: true, reason: 'wrong_skill' })).status, 200, `${label} Not me`);
    const orderedIds = [problemId, deleteId];
    assert.equal((await request(`/api/weeks/${weekId}/priority`, 'PUT', { problemIds: orderedIds })).status, 200, `${label} week priority`);
    assert.equal((await request(`/api/problems/${deleteId}`, 'DELETE')).status, 200, `${label} problem delete`);
  }
  console.log('P1 PASS: decision, rating, edit, chips, Not me, problem delete, and week priority succeed on the older set.');
  console.log('P2 PASS: the same seven actions succeed on the newest set.');

  const crossOwner = await request(`/api/problems/${otherProblem}/rating`, 'PUT', { rating: 4 });
  assert.equal(crossOwner.status, 404, 'another owner problem stays inaccessible');
  const crossOwnerDecision = await request(`/api/problems/${otherProblem}/decision`, 'POST', { kind: 'pick', optionId: oldOption });
  assert.equal(crossOwnerDecision.status, 404, 'another owner decision stays inaccessible');
  console.log('P3 PASS: writes to another user’s problem return 404.');

  const oldRead = await request(`/api/weeks/${oldWeek}`, 'GET');
  const newRead = await request(`/api/weeks/latest`, 'GET');
  assert.equal(oldRead.status, 200);
  assert.equal(newRead.status, 200);
  assert.equal(Object.hasOwn(oldRead.body.week, 'readOnly'), false);
  assert.equal(Object.hasOwn(newRead.body.week, 'readOnly'), false);
  const app = await readFile(new URL('../../public/app.js', import.meta.url), 'utf8');
  const source = await readFile(new URL('../../src/server.js', import.meta.url), 'utf8');
  assert.doesNotMatch(app, /currentWeekReadOnly|older-set-notice/);
  assert.match(app, /const latestSet = Boolean\(week && week\.id === weekList\[0\]\?\.id\)/);
  assert.doesNotMatch(source, /olderSetMessage|isLatestProblem|readOnly:/);
  console.log('UI PASS: old-set gating is absent; triage remains limited to the latest set; week responses omit readOnly.');
} finally {
  if (server && server.exitCode === null) {
    server.kill('SIGTERM');
    await new Promise((resolve) => server.once('exit', resolve));
  }
  if (client._connected) {
    await client.query('DELETE FROM weeks WHERE user_id LIKE $1', [`issue147%`]).catch(() => {});
    await client.end();
  }
}
