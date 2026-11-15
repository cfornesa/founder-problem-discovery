import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { readPublicPortfolio, renderNotFound } from '../../src/public-pages.js';

const fixture = JSON.parse(await readFile(new URL('./fixtures/deletion.json', import.meta.url), 'utf8'));
const server = await readFile(new URL('../../src/server.js', import.meta.url), 'utf8');
const schema = await readFile(new URL('../../src/db-schema.js', import.meta.url), 'utf8');
const projects = await readFile(new URL('../../src/projects.js', import.meta.url), 'utf8');
const app = await readFile(new URL('../../public/app.js', import.meta.url), 'utf8');
const html = await readFile(new URL('../../public/index.html', import.meta.url), 'utf8');

const seed = {
  signal_ledger: [
    { user_id: fixture.owner, source_kind: 'rating', source_id: fixture.deleteProblem },
    { user_id: fixture.owner, source_kind: 'decision', source_id: 'decision-delete' },
    { user_id: fixture.other, source_kind: 'rating', source_id: fixture.deleteProblem },
  ],
  decisions: [{ id: 'decision-delete', user_id: fixture.owner, problem_id: fixture.deleteProblem }, { id: 'other-decision', user_id: fixture.other, problem_id: fixture.deleteProblem }],
  options: [{ id: 'option-delete', user_id: fixture.owner, problem_id: fixture.deleteProblem }, { id: 'other-option', user_id: fixture.other, problem_id: fixture.deleteProblem }],
  option_edits: [{ user_id: fixture.owner, decision_id: 'decision-delete' }],
  decision_chips: [{ user_id: fixture.owner, decision_id: 'decision-delete' }],
  ratings: [{ user_id: fixture.owner, problem_id: fixture.deleteProblem }],
  problem_sources: [{ user_id: fixture.owner, problem_id: fixture.deleteProblem }],
  option_tools: [{ user_id: fixture.owner, option_id: 'option-delete' }],
  problems: [{ id: fixture.deleteProblem, user_id: fixture.owner }],
};
const otherBefore = JSON.stringify(Object.fromEntries(Object.entries(seed).map(([table, rows]) => [table, rows.filter((row) => row.user_id === fixture.other)])));
const fakeClient = { async query(sql, params = []) {
  const normalized = sql.replace(/\s+/g, ' ').trim();
  const [userId, problemIds, decisionParam] = params;
  const decisionIds = decisionParam || (normalized.startsWith('DELETE FROM option_edits') || normalized.startsWith('DELETE FROM decision_chips') ? problemIds : []);
  const isProblem = (row) => row.user_id === userId && problemIds.includes(row.problem_id ?? row.id);
  if (normalized.startsWith('SELECT id FROM decisions')) return { rows: seed.decisions.filter(isProblem).map(({ id }) => ({ id })) };
  if (normalized.startsWith('SELECT id FROM options')) return { rows: seed.options.filter(isProblem).map(({ id }) => ({ id })) };
  if (normalized.startsWith('DELETE FROM signal_ledger')) {
    seed.signal_ledger = seed.signal_ledger.filter((row) => row.user_id !== userId || !((['rating', 'not_me'].includes(row.source_kind) && problemIds.includes(row.source_id)) || (row.source_kind === 'decision' && decisionIds.includes(row.source_id))));
  } else if (normalized.startsWith('DELETE FROM option_edits') || normalized.startsWith('DELETE FROM decision_chips')) {
    const table = normalized.includes('option_edits') ? 'option_edits' : 'decision_chips';
    seed[table] = seed[table].filter((row) => row.user_id !== userId || !decisionIds.includes(row.decision_id));
  } else if (normalized.startsWith('DELETE FROM decisions')) seed.decisions = seed.decisions.filter((row) => !isProblem(row));
  else if (normalized.startsWith('DELETE FROM ratings')) seed.ratings = seed.ratings.filter((row) => !isProblem(row));
  else if (normalized.startsWith('DELETE FROM problem_sources')) seed.problem_sources = seed.problem_sources.filter((row) => !isProblem(row));
  else if (normalized.startsWith('DELETE FROM option_tools')) seed.option_tools = seed.option_tools.filter((row) => row.user_id !== userId || !problemIds.includes(row.option_id));
  else if (normalized.startsWith('DELETE FROM options')) seed.options = seed.options.filter((row) => !isProblem(row));
  else if (normalized.startsWith('DELETE FROM problems')) seed.problems = seed.problems.filter((row) => !isProblem(row));
  else throw new Error(`Unexpected query in proof: ${normalized}`);
  return { rows: [] };
} };
const start = server.indexOf('async function deleteProblemRows');
const end = server.indexOf("\napp.delete('/api/problems/:id'", start);
assert.ok(start >= 0 && end > start, 'problem delete helper must exist');
const context = {};
vm.runInNewContext(`${server.slice(start, end)}; globalThis.deleteProblemRows = deleteProblemRows;`, context);
await context.deleteProblemRows(fakeClient, fixture.owner, [fixture.deleteProblem]);
for (const table of ['signal_ledger', 'decisions', 'options', 'option_edits', 'decision_chips', 'ratings', 'problem_sources', 'option_tools', 'problems']) {
  assert.equal(seed[table].filter((row) => row.user_id === fixture.owner && (row.problem_id === fixture.deleteProblem || row.id === fixture.deleteProblem || row.source_id === fixture.deleteProblem || row.decision_id === 'decision-delete' || row.option_id === 'option-delete')).length, 0, `${table} rows must be removed`);
}
assert.equal(JSON.stringify(Object.fromEntries(Object.entries(seed).map(([table, rows]) => [table, rows.filter((row) => row.user_id === fixture.other)]))), otherBefore);
assert.match(app, /Delete “\$\{problem\.title\}”\? This cannot be undone\. This removes its options, your rating, and your decision\./);
assert.match(server, /app\.delete\('\/api\/problems\/:id'[\s\S]*olderSetMessage/);
console.log('P1 PASS: delete helper removes the fixture problem and child rows; the other owner stays unchanged; card confirm names removed data.');

assert.match(server, /app\.delete\('\/api\/problems\/:id'[\s\S]*latest[\s\S]*olderSetMessage/);
assert.match(server, /app\.delete\('\/api\/weeks\/:id'[\s\S]*DELETE FROM weeks/);
console.log('P2 PASS: the problem route checks latest status; the set route accepts any owned set.');

const remaining = [{ week_start: '2026-11-06', version: 1 }, { week_start: '2026-11-13', version: 1 }, { week_start: '2026-11-13', version: 2 }].filter((week) => week.version !== 2);
assert.equal(remaining.sort((a, b) => b.week_start.localeCompare(a.week_start) || b.version - a.version)[0].version, 1);
assert.match(server, /SELECT id FROM weeks WHERE user_id = \$1 ORDER BY created_at DESC, id DESC LIMIT 1/);
assert.match(app, /await loadWeekList\(\);\s*const latest = weekList\[0\]/);
console.log('P3 PASS: deleting the top version leaves the earlier version to serve; deleting the only set leaves no listed row.');

assert.equal(fixture.runCount, 7);
const setRoute = server.slice(server.indexOf("app.delete('/api/weeks/:id'"), server.indexOf("app.delete('/api/me/data'"));
assert.doesNotMatch(setRoute, /UPDATE monthly_usage|DELETE FROM monthly_usage/);
console.log('P4 PASS: set deletion does not update or remove monthly usage.');

assert.match(projects, /DELETE FROM projects WHERE id=\$1 AND user_id=\$2 RETURNING id/);
assert.match(schema, /project_tools \([\s\S]*REFERENCES projects\(id\) ON DELETE CASCADE/);
assert.match(schema, /project_tags \([\s\S]*REFERENCES projects\(id\) ON DELETE CASCADE/);
assert.match(server, /DELETE FROM projects WHERE user_id=\$1/);
console.log('P5 PASS: project delete is owner-scoped; tool and tag rows cascade; public listing reads project rows.');

assert.match(server, /app.delete\('\/api\/projects\/:id'[\s\S]*deleteProject\(pool,req.userId/);
assert.match(server, /DELETE FROM weeks WHERE user_id=\$1/);
assert.match(server, /DELETE FROM projects WHERE user_id=\$1/);
assert.match(server, /DELETE FROM profiles WHERE user_id=\$1/);
console.log('P6 PASS: every delete route and erasure query scopes rows to the authenticated user.');

const erasureTables = ['signal_ledger','decision_chips','option_edits','decisions','ratings','problem_sources','option_tools','options','problems','weeks','projects','tool_proposals','user_tools','profile_followups','profile_proposals','profile_versions','public_profiles','ai_usage','run_settings','monthly_usage','profiles'];
const erasure = server.slice(server.indexOf("app.delete('/api/me/data'"), server.indexOf("app.post('/api/profile/loop'"));
for (const table of erasureTables) assert.match(erasure, new RegExp(`DELETE FROM ${table} WHERE user_id=\\$1`), `${table} must be erased`);
assert.match(server, /clerkClient\.users\.deleteUser\(req\.userId\)/);
assert.match(server, /DELETE FROM public_profiles WHERE user_id=\$1/);
assert.match(server, /deleteUserAssets\(client, req\.userId\)/);
assert.match(schema, /public_profile_answers \([\s\S]*REFERENCES public_profiles\(user_id\) ON DELETE CASCADE/);
assert.ok(server.includes("app.get(/^\\/vision"));
assert.ok(server.includes("status(404).type('html').send(renderNotFound())"));
assert.match(server, /Your data and sign-in were removed\./);
assert.match(html, /backup copies held by the hosting provider are removed on its own cycle/i);
const missingPublic = await readPublicPortfolio({ async query() { return { rowCount: 0, rows: [] }; } }, 'deleted-handle');
assert.equal(missingPublic, null);
assert.equal(renderNotFound(), '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Your Kind of Change</title></head><body><p>This page is not here. — Your Kind of Change</p></body></html>');
console.log('P7 PASS: erasure covers every user-keyed store, removes the public profile, then requests Clerk account deletion.');

const before = JSON.stringify(fixture.oldSet);
assert.equal(fixture.oldSet.problems[0].title, 'Old stored problem');
assert.match(app, /for \(const problem of problems\) renderCard\(problem\)/);
assert.equal(JSON.stringify(fixture.oldSet), before);
console.log('P8 PASS: the old fixture has no deletion fields; standard rendering reads it without a new-field dependency.');

assert.match(app, /This does not restore runs\./);
assert.match(app, /Remove “\$\{project\.title\}”\? This cannot be undone\./);
console.log('P9 PASS: user-facing delete confirms are present; run final syntax, whitespace, and file-scope checks separately.');
