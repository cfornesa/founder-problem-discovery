import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { computeGauge, computeQueue } from '../../src/learning.js';

const fixture = JSON.parse(await readFile(new URL('./fixtures/triage.json', import.meta.url), 'utf8'));
const [app, schema] = await Promise.all([
  readFile(new URL('../../public/app.js', import.meta.url), 'utf8'),
  readFile(new URL('../../src/db-schema.js', import.meta.url), 'utf8'),
]);

function block(source, startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  assert.ok(start >= 0 && end > start, `source block exists: ${startMarker}`);
  return source.slice(start, end);
}

const renderSource = block(app, 'function renderWeek(week)', '\nfunction updateProfileShareLabel');
const ratingSource = block(app, 'async function saveRating(problemId, value, buttons)', '\nasync function openIdeas');
const domNode = (tag = '', text = '') => ({ tag, textContent: text, children: [], hidden: false, append(...items) { this.children.push(...items); }, replaceChildren(...items) { this.children = items; } });
const elements = { cards: domNode(), setActions: domNode(), report: domNode(), run: { disabled: false, textContent: '' }, olderNotice: { hidden: false } };
Object.defineProperty(elements.cards, 'lastChild', { get() { return this.children.at(-1); } });
const weekState = domNode();
const rendered = [];
const requests = [];
let latest = { ...fixture.latest, problems: structuredClone(fixture.problems) };
const context = {
  elements, currentWeekReadOnly: false, triageActive: false, triageDeferredIds: new Set(), weekList: [{ id: fixture.latest.id }],
  document: { createElement: (tag) => domNode(tag) },
  $: (selector) => selector === '#week-state' ? weekState : domNode(),
  button(label, handler) { return { type: 'button', label, handler, click() { return handler(); } }; },
  appendText(parent, tag, text, className = '') { const child = domNode(tag, text); child.className = className; parent.append(child); return child; },
  renderCard(problem) { const card = { problem, statement: problem.statement, firstMove: problem.first_move, children: [], append(...items) { this.children.push(...items); } }; rendered.push(card); elements.cards.append(card); },
  showReport() { elements.report.hidden = false; },
  confirmSetDelete() {},
  async refreshQueue() {}, async refreshProfileNav() {},
  async request(path, options = {}) {
    requests.push({ path, options });
    if (path.endsWith('/rating')) {
      const id = path.split('/')[3];
      latest.problems.find((problem) => problem.id === id).rating = JSON.parse(options.body).rating;
      return {};
    }
    if (path === '/api/weeks/latest') return { week: latest };
    throw new Error(`Unexpected request ${path}`);
  },
  showNotice(message) { context.notice = message; },
};
vm.runInNewContext(`${renderSource}\n${ratingSource}\nglobalThis.renderWeek = renderWeek; globalThis.saveRating = saveRating;`, context);
const cardButton = (label) => elements.cards.children.find((item) => item.problem)?.children.find((item) => item.label === label);

context.renderWeek(latest);
assert.equal(elements.setActions.children.find((item) => item.label === 'Start triage')?.label, 'Start triage');
await elements.setActions.children.find((item) => item.label === 'Start triage').click();
assert.deepEqual(elements.cards.children.filter((item) => item.problem).map((item) => item.problem.id), ['p1']);
assert.equal(elements.cards.children.find((item) => item.problem).statement, fixture.problems[0].statement);
assert.equal(elements.cards.children.find((item) => item.problem).firstMove, fixture.problems[0].first_move);
assert.match(elements.setActions.children.find((item) => item.className === 'triage-progress').textContent, /^0 decided · 4 to go\.$/);
console.log('T1 PASS: latest-set triage renders only the first untouched card with its full statement and first move; progress starts at 0 decided · 4 to go.');

const untouchedBefore = JSON.stringify(latest.problems[0]);
await cardButton('Decide later').click();
assert.equal(JSON.stringify(latest.problems[0]), untouchedBefore);
assert.deepEqual(requests, []);
assert.equal(elements.cards.children.find((item) => item.problem).problem.id, 'p2');
const backlogDb = { async query(sql) {
  if (sql.includes('WITH latest_set AS')) {
    assert.match(sql, /d\.id IS NULL AND r\.interest IS NULL AND COALESCE\(r\.not_me, false\) = false/);
    return { rows: latest.problems.filter((problem) => problem.rating == null && !problem.not_me && !problem.decision).map((problem) => ({ id: problem.id, title: problem.title, statement: problem.statement, direction: '', first_move: problem.first_move, gate_facts: [], lane: 'Novel', geography: 'Test', tags: [], lead_article: {}, priority: null, rating: problem.rating, not_me: problem.not_me, decision_id: problem.decision?.id || null, option_id: null })) };
  }
  return { rows: [] };
} };
const backlogAfterDefer = await computeQueue(backlogDb, 'fixture-user');
assert.ok(backlogAfterDefer.items.some((item) => item.id === 'p1'));
console.log('T2 PASS: Decide later writes no request or fixture state; the same card remains in the Backlog read.');

latest.problems.find((problem) => problem.id === 'p1').rating = null;
const ratingButtons = { querySelectorAll() { return [{ disabled: false, setAttribute() {}, disabled: false }]; } };
await context.saveRating('p2', 5, ratingButtons);
assert.ok(requests.some((item) => item.path === '/api/problems/p2/rating'));
assert.equal(latest.problems.find((problem) => problem.id === 'p2').rating, 5);
const backlogAfterRating = await computeQueue(backlogDb, 'fixture-user');
assert.equal(backlogAfterRating.items.some((item) => item.id === 'p2'), false);
assert.equal(elements.cards.children.find((item) => item.problem).problem.id, 'p3');
assert.match(elements.setActions.children.find((item) => item.className === 'triage-progress').textContent, /^1 decided · 3 to go\.$/);
console.log('T3 PASS: triage rating uses the existing rating route, marks the problem acted, and advances progress.');

await elements.setActions.children.find((item) => item.label === 'Return to full set').click();
await elements.setActions.children.find((item) => item.label === 'Start triage').click();
assert.equal(elements.cards.children.find((item) => item.problem).problem.id, 'p1');
assert.doesNotMatch(JSON.stringify(elements.cards.children.filter((item) => item.problem)), /p2/);
console.log('T4 PASS: leaving and re-entering starts at the first untouched card; the rated card is skipped and deferred p1 returns in set order.');

const older = { ...fixture.older, problems: structuredClone(fixture.problems) };
context.weekList = [{ id: fixture.latest.id }];
context.renderWeek(older);
assert.equal(elements.setActions.children.some((item) => item.label === 'Start triage'), false);
assert.equal(elements.cards.children.filter((item) => item.problem).length, 4);
console.log('T6 PASS: older version has no triage control and renders the full set.');

const learningFixture = [
  { id: 'p1', title: 'Rated', rating: 5, notMe: false, decisionKind: null, decisionOptionId: null, chips: [], tag: 'rate-only' },
  { id: 'p2', title: 'Not me', rating: null, notMe: true, decisionKind: null, decisionOptionId: null, chips: [], tag: 'not-me-only' },
  { id: 'p3', title: 'Picked', rating: null, notMe: false, decisionKind: 'pick', decisionOptionId: 'p3-option', chips: ['why'], tag: 'pick-only' },
  { id: 'p4', title: 'Deferred', rating: null, notMe: false, decisionKind: null, decisionOptionId: null, chips: [], tag: 'deferred-only' },
];
const learningRows = learningFixture.flatMap((problem) => [{ problem_id: problem.id, week_id: 'w', set_order: 1, problem_order: Number(problem.id.slice(1)), problem_title: problem.title, problem_tags: [problem.tag], rating: problem.rating, not_me: problem.notMe, decision_kind: problem.decisionKind, decision_option_id: problem.decisionOptionId, chip_id: problem.chips[0] || null, option_id: `${problem.id}-option`, origin: 'model', option_position: 1, mechanism_tag: `${problem.id}-mechanism`, audience_tag: `${problem.id}-audience`, intent: 'career', current_text: 'Fixture option' }]);
const gauge = await computeGauge({ async query(sql) { return sql.includes('SELECT profile_json') ? { rows: [{ profile_json: {} }] } : { rows: learningRows }; } }, 'fixture-user');
const gaugeTags = new Set(gauge.tags.map((row) => row.tag));
for (const problem of learningFixture.slice(0, 3)) assert.ok(gaugeTags.has(problem.tag));
assert.equal(gaugeTags.has('deferred-only'), false);
const backlogFixtureDb = { async query(sql) {
  if (sql.includes('WITH latest_set AS')) return { rows: learningFixture.filter((problem) => !problem.rating && !problem.notMe && !problem.decisionKind).map((problem) => ({ id: problem.id, title: problem.title, statement: '', direction: '', first_move: '', gate_facts: [], lane: 'Novel', geography: 'Test', tags: [problem.tag], lead_article: {}, priority: null, rating: null, not_me: false, decision_id: null, option_id: null })) };
  return { rows: [] };
} };
const mixedBacklog = await computeQueue(backlogFixtureDb, 'fixture-user');
assert.deepEqual(mixedBacklog.items.map((item) => item.id), ['p4']);
console.log('T5 PASS: mixed rating, Not me, and pick acts leave only the deferred problem in the Backlog; Gauge inputs include only acted cards.');

const modeSource = block(app, 'function renderWeek(week)', '\nfunction updateProfileShareLabel');
assert.doesNotMatch(modeSource, /streak|behind|keep up|don't break|missed|guilt/i);
console.log('T7 PASS: triage client strings have no banned wording.');

assert.doesNotMatch(schema, /triage/i);
assert.match(app, /request\(`\/api\/problems\/\$\{encodeURIComponent\(problemId\)\}\/rating`/);
assert.match(app, /triageDeferredIds\.add\(next\.id\)/);
assert.doesNotMatch(block(app, "triageCard.append(button('Decide later'", "} else {\n      appendText(elements.cards"), /request\(|fetch\(/);
console.log('T8 SCOPE PASS: triage adds no schema field and reuses the existing rating route; deferral is in-memory only.');
