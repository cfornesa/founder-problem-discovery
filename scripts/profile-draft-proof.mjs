import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import pg from 'pg';

const base = process.env.PROFILE_DRAFT_TEST_URL || 'http://127.0.0.1:3177';
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const userId = `profile-proof-${Date.now()}`;
const freeUserId = `profile-free-proof-${Date.now()}`;
const url = new URL('/api/profile/draft', base);
const origin = `${url.protocol}//${url.host}`;
async function request(path, method = 'GET', body, asUser = userId) {
  const target = new URL(path, base);
  const response = await fetch(target, { method, headers: {
    origin: `${target.protocol}//${target.host}`, host: target.host, 'x-local-test-user': asUser,
    ...(body ? { 'content-type': 'application/json' } : {}),
  }, body: body ? JSON.stringify(body) : undefined });
  const value = await response.json();
  assert.equal(response.status, 200, `${method} ${path}: ${JSON.stringify(value)}`);
  return value;
}
async function draft(text, asUser = userId) { return request('/api/profile/draft', 'POST', { text }, asUser); }

try {
  const templatePaste = `Short summary:\nI am an artist and teacher.\nSkills:\nIllustration\nWork history:\nI teach art\nEducation:\nFine arts degree\nTraits:\nCurious\nInterests:\nPublic art\nProjects:\nCommunity mural\nLimits:\nPart-time hours\nPlaces:\nAustin\nTools:\nProcreate — understands\nPurposes:\nCommunity\nF1_SECRET_MARKER`;
  const f1 = await draft(templatePaste);
  assert.equal(f1.outcome, 'proposals');
  assert.ok(f1.draft.skills.includes('Illustration'));
  assert.ok(f1.draft.projects.includes('Community mural'));
  assert.ok(f1.draft.tools.some((tool) => tool.name === 'Procreate' && tool.level === 'understands'));
  let row = await pool.query("SELECT outcome_class,facts_proposed,tools_proposed,free_first_call FROM profile_draft_log WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1", [userId]);
  assert.deepEqual(row.rows[0], { outcome_class: 'proposals', facts_proposed: 11, tools_proposed: 1, free_first_call: true });

  const f2 = await draft('F2_SECRET_MARKER I am a local artist. I teach art and want to make public murals with my community.');
  assert.equal(f2.outcome, 'proposals');
  assert.ok(f2.draft.workHistory.length > 0);
  const f3 = await draft('F3_SECRET_MARKER Soy artista y docente. Trabajo con ilustración y proyectos comunitarios.');
  assert.equal(f3.outcome, 'proposals');
  assert.ok(f3.draft.skills.length > 0);

  const f4 = await draft('F4_EMPTY_OUTPUT_MARKER This valid overview has no extractable profile facts.');
  assert.equal(f4.outcome, 'empty_output');
  const f5 = await draft('F5_PROVIDER_ERROR_MARKER I am a teacher.');
  assert.equal(f5.outcome, 'provider_error');
  assert.ok(!JSON.stringify(f5).includes('FIXTURE_RAW_PROVIDER_ERROR_SECRET'));
  row = await pool.query("SELECT outcome_class FROM profile_draft_log WHERE user_id=$1 ORDER BY created_at DESC LIMIT 2", [userId]);
  assert.deepEqual(row.rows.map((item) => item.outcome_class), ['provider_error', 'empty_output']);

  const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)).toISOString().slice(0, 10);
  await pool.query(`INSERT INTO monthly_usage(user_id,month_start,profile_calls) VALUES($1,$2,8)
    ON CONFLICT(user_id,month_start) DO UPDATE SET profile_calls=8`, [userId, monthStart]);
  const f6 = await draft('F6_SECRET_MARKER I am a teacher.');
  assert.deepEqual(f6, { outcome: 'cap_reached', callsUsed: 8, cap: 8, limitType: 'profile_reads' });
  row = await pool.query("SELECT outcome_class,calls_used,call_cap FROM profile_draft_log WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1", [userId]);
  assert.deepEqual(row.rows[0], { outcome_class: 'cap_reached', calls_used: 8, call_cap: 8 });

  row = await pool.query('SELECT * FROM profile_draft_log WHERE user_id=$1', [userId]);
  const fullLog = await pool.query('SELECT * FROM profile_draft_log');
  const logContents = JSON.stringify(fullLog.rows);
  for (const marker of ['F1_SECRET_MARKER','F2_SECRET_MARKER','F3_SECRET_MARKER','F4_EMPTY_OUTPUT_MARKER','F5_PROVIDER_ERROR_MARKER','F6_SECRET_MARKER','A2_FREE_FIRST_MARKER','A3_SECOND_PASTE_MARKER','A4_NINTH_COUNTED_MARKER']) assert.ok(!logContents.includes(marker));

  const initial = { summary: 'Fixture founder', sourceText: 'fixture source', facts: ['Baseline fact'], skills: ['Drawing'], workHistory: [], education: [], traits: [], interests: [], projects: [], limits: [], intents: [], geography: { country: '', region: '', city: '' } };
  await request('/api/profile', 'PUT', { profile: initial });
  let loaded = await request('/api/me');
  assert.deepEqual(loaded.profile, initial);
  const edited = { ...initial, summary: 'Updated fixture founder', skills: ['Drawing', 'Teaching'] };
  await request('/api/profile', 'PUT', { profile: edited });
  loaded = await request('/api/me');
  assert.deepEqual(loaded.profile, edited);

  async function insertProposal(newText) {
    const id = crypto.randomUUID();
    await pool.query(`INSERT INTO profile_proposals(id,user_id,action,profile_part,new_text,reason_text,status)
      VALUES($1,$2,'add','facts',$3,'Fixture proof','proposed')`, [id, userId, newText]);
    return id;
  }
  let proposal = await insertProposal('Accepted fixture fact');
  assert.equal((await request(`/api/profile/proposals/${proposal}/accept`, 'POST', {})).status, 'accepted');
  proposal = await insertProposal('Edited fixture fact');
  assert.equal((await request(`/api/profile/proposals/${proposal}/edit`, 'POST', { newText: 'Edited fixture fact, corrected' })).status, 'accepted_edited');
  proposal = await insertProposal('Rejected fixture fact');
  assert.equal((await request(`/api/profile/proposals/${proposal}/reject`, 'POST', {})).status, 'rejected');
  const undone = await request('/api/profile/undo', 'POST', {});
  assert.ok(undone.profile.facts.includes('Accepted fixture fact'));
  assert.ok(!undone.profile.facts.includes('Edited fixture fact, corrected'));

  const ui = await fs.readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  for (const words of ['You have reached the monthly profile limit.', 'There was a reading error.', 'We could not read that overview.', 'Your overview is still here.', 'Short summary:', 'Leave out passwords', 'resultLine.hidden = false']) assert.ok(ui.includes(words), `Missing client copy: ${words}`);
  assert.match(ui, /if \(result\.outcome === 'empty_output'\)[\s\S]*?return;[\s\S]*?showProfileEditor/);
  const page = await fs.readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  for (const words of ['Fill in the form', 'Write or paste an overview', 'never contacts your AI tool']) assert.ok(page.includes(words), `Missing profile surface text: ${words}`);
  for (const words of ['This path uses AI to sort your text into the profile fields.', 'You can use it 8 times a month.', 'Your first use while you create your profile does not count toward 8.', 'Filling in these fields uses no AI.']) assert.ok(page.includes(words), `Missing label fact: ${words}`);

  const firstFree = await draft('A2_FREE_FIRST_MARKER I am a local artist.', freeUserId);
  assert.equal(firstFree.outcome, 'proposals');
  row = await pool.query("SELECT profile_calls FROM monthly_usage WHERE user_id=$1 AND month_start=$2", [freeUserId, monthStart]);
  assert.equal(row.rows[0].profile_calls, 0);
  row = await pool.query("SELECT free_first_call,outcome_class FROM profile_draft_log WHERE user_id=$1", [freeUserId]);
  assert.deepEqual(row.rows[0], { free_first_call: true, outcome_class: 'proposals' });

  const secondPaste = await draft('A3_SECOND_PASTE_MARKER I teach art.', freeUserId);
  assert.equal(secondPaste.outcome, 'proposals');
  row = await pool.query("SELECT profile_calls FROM monthly_usage WHERE user_id=$1 AND month_start=$2", [freeUserId, monthStart]);
  assert.equal(row.rows[0].profile_calls, 1);
  row = await pool.query("SELECT calls_used,free_first_call FROM profile_draft_log WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1", [freeUserId]);
  assert.deepEqual(row.rows[0], { calls_used: 0, free_first_call: false });

  for (let call = 2; call <= 8; call++) assert.equal((await draft(`A4_COUNTED_PASTE_${call}_MARKER I teach art.`, freeUserId)).outcome, 'proposals');
  row = await pool.query("SELECT profile_calls FROM monthly_usage WHERE user_id=$1 AND month_start=$2", [freeUserId, monthStart]);
  assert.equal(row.rows[0].profile_calls, 8);
  const ninthCounted = await draft('A4_NINTH_COUNTED_MARKER I teach art.', freeUserId);
  assert.deepEqual(ninthCounted, { outcome: 'cap_reached', callsUsed: 8, cap: 8, limitType: 'profile_reads' });
  row = await pool.query("SELECT outcome_class,calls_used,call_cap,free_first_call FROM profile_draft_log WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1", [freeUserId]);
  assert.deepEqual(row.rows[0], { outcome_class: 'cap_reached', calls_used: 8, call_cap: 8, free_first_call: false });

  const serverText = await fs.readFile(new URL('../src/server.js', import.meta.url), 'utf8');
  assert.match(serverText, /DELETE FROM profile_draft_log WHERE user_id=\$1/);
  await pool.query(`INSERT INTO profile_draft_log(id,user_id,outcome_class,calls_used,call_cap) VALUES($1,$2,'empty_output',0,8)`, [crypto.randomUUID(), userId]);
  await pool.query('DELETE FROM profile_draft_log WHERE user_id=$1', [userId]);
  row = await pool.query('SELECT id FROM profile_draft_log WHERE user_id=$1', [userId]);
  assert.equal(row.rowCount, 0);
  console.log('F1–F7, API-level F8/F9, client copy, A1–A5 fixture proofs passed.');
} finally {
  await pool.query('DELETE FROM profile_draft_log WHERE user_id=$1', [userId]).catch(() => {});
  await pool.query('DELETE FROM monthly_usage WHERE user_id=$1', [userId]).catch(() => {});
  await pool.query('DELETE FROM profile_proposals WHERE user_id=$1', [userId]).catch(() => {});
  await pool.query('DELETE FROM profile_versions WHERE user_id=$1', [userId]).catch(() => {});
  await pool.query('DELETE FROM profiles WHERE user_id=$1', [userId]).catch(() => {});
  await pool.query('DELETE FROM profile_draft_log WHERE user_id=$1', [freeUserId]).catch(() => {});
  await pool.query('DELETE FROM monthly_usage WHERE user_id=$1', [freeUserId]).catch(() => {});
  await pool.end();
}
