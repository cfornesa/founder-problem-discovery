import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import express from 'express';
import { ensureSchema } from '../src/db-schema.js';

assert.ok(process.env.TEST_DATABASE_URL, 'Set a fresh disposable local database URL.');
const url = new URL(process.env.TEST_DATABASE_URL);
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname));
assert.equal(url.pathname, '/latest_set_delete_disposable');
const db = new pg.Pool({ connectionString: url.href });
const source = await readFile(new URL('../src/server.js', import.meta.url), 'utf8');
const start = source.indexOf('async function deleteProblemRows(');
const end = source.indexOf("app.delete('/api/me/data'", start);
assert.ok(start >= 0 && end > start);
const app = express();
const pass = (_req, _res, next) => next();
const context = vm.createContext({
  app, pool: db, sameOrigin: pass, requireDb: pass,
  requireUser: (req, _res, next) => { req.userId = req.get('x-fixture-user'); next(); },
});
let server;
try {
  const tables = await db.query("SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema='public'");
  assert.equal(tables.rows[0].n, 0, 'Database must be empty and never reused.');
  await ensureSchema(db);
  vm.runInContext(source.slice(start, end), context);
  for (const [id, user, date] of [['old', 'first', '2026-01-01'], ['latest', 'first', '2026-01-02'], ['single', 'second', '2026-01-01']]) {
    await db.query("INSERT INTO weeks(id,user_id,week_start,state,created_at) VALUES($1,$2,$3,'ready',$3::date)", [id, user, date]);
    await db.query(`INSERT INTO problems(id,week_id,user_id,title,statement,gate_facts,lane,geography,lead_article)
      VALUES($1,$2,$3,'Fixture','Fixture','{}','Novel','Fixture','{}')`, [id + '-problem', id, user]);
  }
  await db.query("INSERT INTO ratings(user_id,problem_id,interest) VALUES('first','latest-problem',5)");
  server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  async function remove(kind, id, user) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/${kind}/${id}`, {
      method: 'DELETE', headers: { 'x-fixture-user': user },
    });
    return [response.status, await response.json()];
  }
  async function exists(id) {
    return (await db.query('SELECT 1 FROM problems WHERE id=$1', [id])).rowCount === 1;
  }
  const missing = [404, { error: 'This problem was not found.' }];
  const deleted = [200, { deleted: true }];
  assert.deepEqual(await remove('problems', 'old-problem', 'first'), missing);
  assert.ok(await exists('old-problem'));
  console.log('P1 PASS: older problem refused and retained.');
  assert.deepEqual(await remove('problems', 'latest-problem', 'first'), deleted);
  assert.equal(await exists('latest-problem'), false);
  assert.equal((await db.query("SELECT 1 FROM ratings WHERE problem_id='latest-problem'")).rowCount, 0);
  console.log('P2 PASS: latest problem and rating removed.');
  assert.deepEqual(await remove('problems', 'single-problem', 'second'), deleted);
  assert.equal(await exists('single-problem'), false);
  console.log('P3 PASS: single-set problem removed.');
  await db.query(`INSERT INTO problems(id,week_id,user_id,title,statement,gate_facts,lane,geography,lead_article)
    VALUES('other-problem','single','second','Fixture','Fixture','{}','Novel','Fixture','{}')`);
  assert.deepEqual(await remove('problems', 'other-problem', 'first'), missing);
  assert.ok(await exists('other-problem'));
  console.log('P4 PASS: other user problem refused and retained.');
  assert.deepEqual(await remove('weeks', 'old', 'first'), deleted);
  assert.equal(await exists('old-problem'), false);
  assert.equal((await db.query("SELECT 1 FROM weeks WHERE id='old'")).rowCount, 0);
  console.log('P5 PASS: older set removed.');
} finally {
  if (server) await new Promise(resolve => server.close(resolve));
  await db.end();
}
