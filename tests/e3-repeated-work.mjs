import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import pg from 'pg';
import express from 'express';
import { ensureSchema } from '../src/db-schema.js';
import { loadLearningRows, computeGauge, readStrongTags } from '../src/learning.js';
import { evaluateFollowups, initializeProfileHistory } from '../src/profile-loop.js';
import { readContent, saveContent } from '../src/site-content.js';

assert.ok(process.env.TEST_DATABASE_URL);
const url = new URL(process.env.TEST_DATABASE_URL);
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname));
assert.match(url.pathname, /^\/e3_[a-z0-9_]+$/);
const db = new pg.Pool({ connectionString: url.href });
const calls = [];
const counted = {
  query(sql, params) { calls.push(sql); return db.query(sql, params); },
  async connect() {
    calls.push('connect');
    const client = await db.connect();
    return { query(sql, params) { calls.push(sql); return client.query(sql, params); }, release() { client.release(); } };
  }
};
let server;
try {
  assert.equal((await db.query("SELECT count(*)::int n FROM information_schema.tables WHERE table_schema='public'")).rows[0].n, 0);
  await ensureSchema(db);
  const profile = { summary: 'Founder', facts: ['Build tools'], intents: [] };
  await db.query('INSERT INTO profiles(user_id,profile_json) VALUES($1,$2::jsonb)', ['founder', JSON.stringify(profile)]);
  await db.query("INSERT INTO weeks(id,user_id,week_start,state) VALUES('week','founder',CURRENT_DATE,'ready')");
  for (let i = 1; i <= 2; i++) {
    const id = 'p' + i;
    await db.query(`INSERT INTO problems(id,week_id,user_id,title,statement,gate_facts,lane,geography,lead_article,tags)
      VALUES($1,'week','founder',$1,'s','{}','Novel','City','{}','["alpha"]')`, [id]);
    await db.query("INSERT INTO ratings(user_id,problem_id,interest) VALUES('founder',$1,5)", [id]);
    await db.query(`INSERT INTO options(id,user_id,problem_id,role,origin,position,text,mechanism_tag,audience_tag)
      VALUES($1,'founder',$2,'strong','model',0,'Build','alpha','beta')`, [id+'o', id]);
  }
  calls.length = 0;
  const followup = await evaluateFollowups(counted, 'founder');
  assert.equal(calls.filter(sql => sql.includes('WITH latest_weeks AS')).length, 1);
  assert.equal(followup.questions.length, 3);
  assert.deepEqual(followup.questions.map(q => [q.trigger.kind, q.trigger.tag]),
    [['conflict','alpha'], ['conflict','beta'], ['gap', undefined]]);
  // The remaining question is the profile intents gap.
  assert.equal(followup.questions[2].trigger.part, 'intents');
  assert.equal((await db.query('SELECT count(*)::int n FROM profile_followups WHERE user_id=$1', ['founder'])).rows[0].n, 1);
  console.log('P1 PASS');
  const rows = await loadLearningRows(db, 'founder');
  const gauge = await computeGauge(db, 'founder', rows);
  assert.deepEqual(gauge, await computeGauge(db, 'founder'));
  assert.deepEqual(await readStrongTags(db, 'founder', { rows, gauge }), await readStrongTags(db, 'founder'));
  console.log('P2 PASS');

  await db.query("INSERT INTO profile_versions(id,user_id,version,profile_json,change_note) VALUES('version','founder',1,$1::jsonb,'Initial version')", [JSON.stringify(profile)]);
  calls.length = 0;
  assert.deepEqual(await initializeProfileHistory(counted, 'founder'), { profile, initialized: false });
  assert.ok(!calls.some(sql => /connect|\bBEGIN\b|FOR UPDATE|\b(?:INSERT|UPDATE|DELETE)\b/i.test(sql)));
  console.log('P3 PASS');
  await db.query('INSERT INTO profiles(user_id,profile_json) VALUES($1,$2::jsonb)', ['new', JSON.stringify(profile)]);
  assert.deepEqual(await initializeProfileHistory(counted, 'new'), { profile, initialized: true });
  assert.deepEqual((await db.query('SELECT version,profile_json FROM profile_versions WHERE user_id=$1', ['new'])).rows,
    [{ version: 1, profile_json: profile }]);
  console.log('P4 PASS');

  const marker = 'data:image/png;base64,TUFSS0VS';
  const content = { heroTitle: 'Title', tagline: 'Tag', introText: 'Intro', showcaseLinkText: 'Link',
    showcaseOn: 'true', appearance: 'day', logo: marker, logoDisplay: 'both' };
  await saveContent(db, content);
  const limited = await readContent(counted, { logoPresenceOnly: true });
  assert.deepEqual(limited, { ...content, logo: true });
  assert.ok(!JSON.stringify(limited).includes(marker));
  assert.deepEqual(await readContent(db), content);
  const source = await readFile(new URL('../src/server.js', import.meta.url), 'utf8');
  const start = source.indexOf("app.get('/api/home-content'");
  const end = source.indexOf("app.get('/site-logo'", start);
  assert.ok(start >= 0 && end > start);
  const app = express();
  const pass = (_req, _res, next) => next();
  vm.runInNewContext(source.slice(start, end), { app, pool: db, requireDb: pass, shareLimit: pass, readContent });
  server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/home-content', { headers: { 'x-user': 'founder' } });
  assert.equal(response.status, 200);
  const { logo, ...textFields } = content;
  assert.deepEqual(await response.json(), { ...textFields, hasLogo: 'true' });
  console.log('P5 PASS');
} finally {
  if (server) await new Promise(resolve => server.close(resolve));
  await db.end();
}
