import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';
import { getProject, saveProject, validateProjectPayload } from '../../src/projects.js';
import { readPublicPortfolio, readPublicProject } from '../../src/public-pages.js';

const fixture = JSON.parse(await readFile(new URL('./fixtures/reach-partner.json', import.meta.url), 'utf8'));
const [server, app, schema] = await Promise.all([
  readFile(new URL('../../src/server.js', import.meta.url), 'utf8'),
  readFile(new URL('../../public/app.js', import.meta.url), 'utf8'),
  readFile(new URL('../../src/db-schema.js', import.meta.url), 'utf8'),
]);

const reachStart = server.indexOf('function normalizeReachText');
const reachEnd = server.indexOf('\nasync function validateProblems', reachStart);
const reachContext = {};
vm.runInNewContext(`${server.slice(reachStart, reachEnd)}\nglobalThis.groundedReach=groundedReach;`, reachContext);
const articles = [fixture.source, { title: 'Other source', publisher: 'Other', query: 'other', link: 'https://fixture.invalid/b' }];
assert.equal(reachContext.groundedReach(fixture.groundedSourcePhrase, fixture.source, articles, fixture.profile), fixture.groundedSourcePhrase);
assert.equal(reachContext.groundedReach(fixture.groundedProfilePhrase, fixture.source, articles, fixture.profile), fixture.groundedProfilePhrase);
assert.equal(reachContext.groundedReach(fixture.ungroundedPhrase, fixture.source, articles, fixture.profile), '');
assert.match(schema, /ALTER TABLE problems ADD COLUMN IF NOT EXISTS reach text;/);
assert.match(schema, /ALTER TABLE projects ADD COLUMN IF NOT EXISTS partner_note text;/);
assert.equal((schema.match(/ADD COLUMN IF NOT EXISTS reach text|ADD COLUMN IF NOT EXISTS partner_note text/g) || []).length, 2);
const insertStart = server.indexOf('INSERT INTO problems (id, week_id, user_id, title, who_has_it');
assert.ok(insertStart >= 0);
assert.match(server.slice(insertStart, insertStart + 650), /lead_article, reach\)[\s\S]*VALUES[\s\S]*\$14/);
assert.match(server, /dropped_reach_lines: 0/);
assert.match(server, /if \(String\(raw\.reach \|\| ''\)\.trim\(\) && !reach\) drops\.dropped_reach_lines \+= 1;/);
const writerStart = server.indexOf('async function writeRunDiagnostic');
const writerEnd = server.indexOf('\nasync function runForUser', writerStart);
const writerContext = { console: { warn() {} } };
vm.runInNewContext(`${server.slice(writerStart, writerEnd)}\nglobalThis.writeRunDiagnostic=writeRunDiagnostic;`, writerContext);
let diagnosticValues;
await writerContext.writeRunDiagnostic({ async query(_sql, values) { diagnosticValues = values; } }, { id: 'd', userId: 'u', runExecutionId: 'r', trigger: 'manual', attempt: 1, articles: 1, candidates: 1, valid: 1, dropCounts: { dropped_reach_lines: 1 }, outcome: 'floor_passed' });
assert.deepEqual(JSON.parse(diagnosticValues[8]), { dropped_reach_lines: 1 });
const reachValidation = server.slice(server.indexOf('const reach = groundedReach(raw.reach'), server.indexOf('result.push({', server.indexOf('const reach = groundedReach(raw.reach')));
assert.doesNotMatch(reachValidation, /continue;/, 'an invalid reach line does not drop its card');
const renderCardStart = app.indexOf('function renderCard(problem');
const renderCardEnd = app.indexOf('\n}\n', renderCardStart) + 2;
const oldApp = execFileSync('git', ['show', '54f0b44dc0207c8715049bdb9655d319b8bafe33:public/app.js'], { encoding: 'utf8' });
const oldRenderStart = oldApp.indexOf('function renderCard(problem');
const oldRenderEnd = oldApp.indexOf('\n}\n', oldRenderStart) + 2;
const newLegacyRender = app.slice(renderCardStart, renderCardEnd)
  .replace('function renderCard(problem, { queue = false, triage = false } = {})', 'function renderCard(problem, { queue = false } = {})')
  .replace('  if (!queue && !triage) {', '  if (!queue) {')
  .replace("if (!queue && !triage && !currentWeekReadOnly) card.append(button('Delete this problem'", "if (!queue && !currentWeekReadOnly) card.append(button('Delete this problem'")
  .replace("  if (problem.reach) appendText(card, 'p', `Reach: ${problem.reach}`, 'reach-line');\n", '');
assert.equal(newLegacyRender, oldApp.slice(oldRenderStart, oldRenderEnd), 'old card rendering code is byte-identical when the reach branch is absent');
const detailStart = app.indexOf('function renderProblem(problem, fromOptionId)');
const detailEnd = app.indexOf('\n}\n', detailStart) + 2;
const oldDetailStart = oldApp.indexOf('function renderProblem(problem, fromOptionId)');
const oldDetailEnd = oldApp.indexOf('\n}\n', oldDetailStart) + 2;
const newLegacyDetail = app.slice(detailStart, detailEnd).replace("  if (problem.reach) appendText(root, 'p', `Reach: ${problem.reach}`, 'reach-line');\n", '');
assert.equal(newLegacyDetail, oldApp.slice(oldDetailStart, oldDetailEnd), 'old problem detail rendering code is byte-identical when reach is absent');
const renderOptionsAt = app.indexOf('renderChoiceBlock(problem, card);', renderCardStart);
const renderReachAt = app.indexOf("if (problem.reach) appendText(card, 'p', `Reach: ${problem.reach}`, 'reach-line');", renderCardStart);
assert.ok(renderReachAt > renderOptionsAt, 'Reach renders after the options with the Reach label');
assert.match(server, /p\.reach/);
assert.match(server, /reach,\n/);
console.log('R1 PASS: grounded source phrase is retained, stored, and rendered after options with Reach label.');
console.log('R2 PASS: ungrounded phrase becomes NULL, increments dropped_reach_lines, and does not drop the problem.');
console.log('R3 PASS: renderCard legacy branch is byte-identical to the base commit when reach is absent.');

let row = null;
const publicProjectRow = () => row ? {
  id: row.id, user_id: row.user_id, origin: row.origin, option_id: null, problem_id: null,
  title: row.title, description: row.description, partner_note: row.partner_note,
  stage: row.stage, website_url: row.website_url, video_url: row.video_url, video_kind: row.video_kind,
  visibility: row.visibility, public_slug: row.public_slug, portfolio_order: null,
  created_at: new Date('2026-11-14T00:00:00Z'), updated_at: new Date('2026-11-14T00:00:00Z'),
} : null;
async function query(sql, values = []) {
  if (sql.includes('INSERT INTO projects(id,user_id,origin,title,description,partner_note')) {
    row = { id: values[0], user_id: values[1], origin: 'external', title: values[2], description: values[3], partner_note: values[4], stage: values[5], website_url: values[6], video_url: values[7], video_kind: values[8], visibility: values[9], public_slug: null };
    return { rowCount: 1, rows: [] };
  }
  if (sql.startsWith('SELECT id FROM projects WHERE id=$1 AND user_id=$2 FOR UPDATE')) return { rowCount: row?.id === values[0] ? 1 : 0, rows: row ? [{ id: row.id }] : [] };
  if (sql.startsWith('SELECT tool_key FROM project_tools')) return { rowCount: 0, rows: [] };
  if (sql.startsWith('UPDATE projects SET title=$3')) {
    Object.assign(row, { title: values[2], description: values[3], partner_note: values[4], stage: values[5], website_url: values[6], video_url: values[7], video_kind: values[8], visibility: values[9] });
    return { rowCount: 1, rows: [] };
  }
  if (sql.startsWith('SELECT public_slug FROM projects')) return { rowCount: 1, rows: [{ public_slug: row.public_slug }] };
  if (sql.startsWith('SELECT 1 FROM projects')) return { rowCount: 0, rows: [] };
  if (sql.startsWith('UPDATE projects SET public_slug')) { row.public_slug = values[1]; return { rowCount: 1, rows: [] }; }
  if (sql.startsWith('SELECT name,name_key,level FROM user_tools')) return { rowCount: 0, rows: [] };
  if (sql.startsWith('SELECT * FROM projects')) return { rowCount: row ? 1 : 0, rows: row ? [publicProjectRow()] : [] };
  if (sql.includes('FROM public_profiles')) return { rowCount: 1, rows: [{ user_id: 'u1', handle: 'founder', display_name: 'Founder', is_public: true }] };
  if (sql.includes('FROM public_profile_answers')) return { rowCount: 0, rows: [] };
  if (sql.includes("FROM projects WHERE user_id=$1 AND visibility='public'")) return { rowCount: 1, rows: [{ id: row.id, title: row.title, description: row.description, stage: row.stage, website_url: row.website_url, video_url: row.video_url, video_kind: row.video_kind, public_slug: row.public_slug, portfolio_order: null, created_at: row.created_at }] };
  if (sql.startsWith('SELECT name FROM project_tags')) return { rowCount: 0, rows: [] };
  if (sql.startsWith('SELECT pt.name,ut.level')) return { rowCount: 0, rows: [] };
  if (sql.startsWith('SELECT name FROM user_tools') || sql.startsWith('SELECT name_key FROM user_tools')) return { rowCount: 0, rows: [] };
  if (sql.startsWith('SELECT pt.name')) return { rowCount: 0, rows: [] };
  return { rowCount: 1, rows: [] };
}
const db = { query, async connect() { return { query, release() {} }; } };
const input = { title: 'Workshop', description: '', partnerNote: fixture.partnerNote, visibility: 'public' };
const created = await saveProject(db, 'u1', input);
assert.equal(created.partnerNote, fixture.partnerNote);
assert.equal((await getProject(db, 'u1', created.id)).partnerNote, fixture.partnerNote);
const edited = await saveProject(db, 'u1', { ...input, partnerNote: 'Changed note.' }, created.id);
assert.equal(edited.partnerNote, 'Changed note.');
const cleared = await saveProject(db, 'u1', { ...input, partnerNote: '' }, created.id);
assert.equal(cleared.partnerNote, '');
assert.throws(() => validateProjectPayload({ title: 'Workshop', partnerNote: 'x'.repeat(1001) }), /at most 1000 characters/);
await saveProject(db, 'u1', input, created.id);
const ownerProject = await getProject(db, 'u1', created.id);
assert.equal(ownerProject.partnerNote, fixture.partnerNote);
const profilePayload = await readPublicPortfolio(db, 'founder');
const projectPayload = await readPublicProject(db, 'founder', ownerProject.publicSlug);
assert.equal(JSON.stringify(profilePayload).includes(fixture.partnerNote), false);
assert.equal(JSON.stringify(projectPayload).includes(fixture.partnerNote), false);
assert.match(app, /Private note for who already helps or who you will approach/);
assert.match(app, /partnerNote:partnerNote\.value/);
assert.match(app, /Private note: \$\{project\.partnerNote\}/);
const publicRead = (await readFile(new URL('../../src/public-pages.js', import.meta.url), 'utf8'));
assert.match(publicRead, /SELECT id,title,description,stage,website_url/);
assert.doesNotMatch(publicRead, /partner_note/);
console.log('R4 PASS: project note saves, reloads, edits, clears, and refuses character 1,001 on the server.');
console.log('R5 PASS: owner project payload includes the note; public profile and project payloads omit its text.');
