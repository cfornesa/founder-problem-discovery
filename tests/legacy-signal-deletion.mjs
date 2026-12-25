import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import express from 'express';
import { ensureSchema } from '../src/db-schema.js';

assert.ok(process.env.TEST_DATABASE_URL, 'Set a fresh disposable local database URL.');
const url = new URL(process.env.TEST_DATABASE_URL);
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname));
assert.match(url.pathname, /^\/legacy_[a-z0-9_]+$/);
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
const q = (sql, args = []) => db.query(sql, args);
async function week(id, user, date) {
  await q("INSERT INTO weeks(id,user_id,week_start,state,created_at) VALUES($1,$2,$3,'ready',$3::date)", [id, user, date]);
}
async function problem(id, weekId, user, title, tags) {
  await q(`INSERT INTO problems(id,week_id,user_id,title,statement,gate_facts,lane,geography,lead_article,tags)
    VALUES($1,$2,$3,$4,'Fixture','{}','Novel','City','{}',$5::jsonb)`, [id, weekId, user, title, JSON.stringify(tags)]);
}
async function signal(id, user, key, title, counted = null) {
  await q(`INSERT INTO signal_ledger(id,user_id,signal_class,signal_key,detail,source_kind,source_id,counted_for)
    VALUES($1,$2,'direct',$3,$4::jsonb,$5,NULL,$6)`,
  [id, user, key, JSON.stringify({ example: title }), key.startsWith('notme:') ? 'not_me' : 'rating', counted]);
}
async function signals(prefix, user, title) {
  const keys = ['rating:high:forms', 'rating:low:forms', 'notme:forms'];
  for (const [i, key] of keys.entries()) await signal(prefix + i, user, key, title);
  return keys.map((_, i) => prefix + i);
}
async function proposal(id, user, signalId) {
  await q(`INSERT INTO profile_proposals(id,user_id,action,profile_part,reason_text,signal_ids,status)
    VALUES($1,$2,'add','skills','Fixture',$3::jsonb,'proposed')`, [id, user, JSON.stringify([signalId])]);
}
async function present(table, ids) {
  const rows = await q('SELECT id FROM ' + table + ' WHERE id=ANY($1::text[])', [ids]);
  return rows.rows.map(row => row.id).sort();
}
let server;
try {
  assert.equal((await q("SELECT count(*)::int n FROM information_schema.tables WHERE table_schema='public'")).rows[0].n, 0);
  await ensureSchema(db);
  vm.runInContext(source.slice(start, end), context);
  server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  async function remove(kind, id) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/${kind}/${id}`, {
      method: 'DELETE', headers: { 'x-fixture-user': 'first' },
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { deleted: true });
  }
  await week('latest', 'first', '2026-01-02');
  await week('other', 'second', '2026-01-02');
  await problem('A', 'latest', 'first', 'Title A', ['forms']);
  await problem('B', 'latest', 'first', 'Title B', ['forms']);
  await problem('other-A', 'other', 'second', 'Title A', ['forms']);
  const a = await signals('a', 'first', 'Title A');
  const b = await signals('b', 'first', 'Title B');
  const other = await signals('other', 'second', 'Title A');
  await proposal('pending-a', 'first', a[0]);
  await proposal('pending-other', 'second', other[0]);
  await signal('overmatch', 'first', 'notme:forms', 'Title A');
  await signal('counted', 'first', 'rating:high:forms', 'Title A', 'counted-proposal');
  await proposal('counted-proposal', 'first', 'counted');
  await remove('problems', 'A');
  assert.deepEqual(await present('signal_ledger', a), []);
  assert.deepEqual(await present('profile_proposals', ['pending-a']), []);
  assert.deepEqual(await present('signal_ledger', b), [...b].sort());
  assert.deepEqual(await present('problems', ['B']), ['B']);
  console.log('P1 PASS');
  assert.deepEqual(await present('signal_ledger', ['overmatch']), []);
  assert.deepEqual(await present('signal_ledger', b), [...b].sort());
  console.log('P2 PASS: shared tag with different example retained; matching example removed.');
  assert.deepEqual(await present('signal_ledger', ['counted']), ['counted']);
  assert.deepEqual(await present('profile_proposals', ['counted-proposal']), ['counted-proposal']);
  console.log('P4 PASS');
  assert.deepEqual(await present('signal_ledger', other), [...other].sort());
  assert.deepEqual(await present('profile_proposals', ['pending-other']), ['pending-other']);
  assert.deepEqual(await present('problems', ['other-A']), ['other-A']);
  console.log('P5 PASS');
  await week('older', 'first', '2026-01-01');
  await problem('C', 'older', 'first', 'Title C', ['forms']);
  await problem('D', 'older', 'first', 'Title D', ['forms']);
  const c = await signals('c', 'first', 'Title C');
  const d = await signals('d', 'first', 'Title D');
  await proposal('pending-c', 'first', c[0]);
  await remove('weeks', 'older');
  assert.deepEqual(await present('signal_ledger', [...c, ...d]), []);
  assert.deepEqual(await present('profile_proposals', ['pending-c']), []);
  assert.deepEqual(await present('problems', ['C', 'D']), []);
  console.log('P3 PASS');
} finally {
  if (server) await new Promise(resolve => server.close(resolve));
  await db.end();
}
