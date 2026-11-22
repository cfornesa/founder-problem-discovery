import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const server = await readFile(new URL('../../src/server.js', import.meta.url), 'utf8');
function source(name, nextName) {
  const start = server.indexOf(`function ${name}(`);
  const end = server.indexOf(`\nfunction ${nextName}(`, start);
  assert.ok(start >= 0 && end > start, `${name} exists`);
  return server.slice(start, end);
}

const selectHelpers = [
  source('targetLaneQuotas', 'selectWeek'),
  source('selectWeek', 'selectWeekWithSteering'),
  source('selectWeekWithSteering', 'articlesDate'),
  source('articlesDate', 'withinTargetMix'),
].join('\n');
const diagnosticStart = server.indexOf('    const selection = selectWeekWithSteering(');
const diagnosticEnd = server.indexOf('    const lanes = Object.fromEntries(laneNames.map((lane) => [lane, problems.filter', diagnosticStart);
assert.ok(diagnosticStart >= 0 && diagnosticEnd > diagnosticStart, 'select diagnostic and quality block exists');
const selectBlock = server.slice(diagnosticStart, diagnosticEnd);

const laneNames = ['Novel', 'Interest', 'Project'];
function card(index, lane, geography) {
  return { id: `card-${index}`, lane, geography, articleDate: `2026-11-${String(20 - index % 10).padStart(2, '0')}`,
    options: [{ mechanismTag: '', audienceTag: '' }] };
}
function fixture({ unknownLane = false, singleGeography = false, steeringActive = false } = {}) {
  const cards = unknownLane
    ? Array.from({ length: 8 }, (_, i) => card(i, i < 6 ? 'Novel' : 'Unknown', ['Jakarta', 'Delhi', 'Bengaluru'][i % 3]))
    : Array.from({ length: 12 }, (_, i) => card(i, laneNames[i % 3], singleGeography ? 'Jakarta' : ['Jakarta', 'Delhi', 'Bengaluru'][Math.floor(i / 4)]));
  const diagnostics = [];
  const context = vm.createContext({
    laneNames, Date, Set, Map, Math, Boolean, Object, Array,
    writeRunDiagnostic: async (_pool, row) => diagnostics.push(structuredClone(row)),
    crypto: { randomUUID: () => 'proof-id' },
    pool: {}, userId: 'proof-user', runExecutionId: 'proof-run', trigger: 'manual', articles: Array(20),
    attemptReports: [{ candidates: cards.length }], problemsFromStages: cards, merged: new Map(cards.map((item) => [item.id, item])),
    settings: { profile_share: 50 }, steeringActive, strongTags: [], placeFloor: 3,
    coveredGeos: ['Jakarta', 'Delhi', 'Bengaluru'], searchTasks: [], failedQueries: 0,
    generated: { stages: { E: { error: null }, B: { response: { finishReason: 'stop' } } } },
    runBudget: { callsUsed: 2 }, totalCostUsd: 0.01,
  });
  const runnable = `${selectHelpers}\n(async () => {\n${selectBlock}\nreturn { status: 200, selectedCount: problems.length, selectedGeographies };\n})()`;
  return vm.runInContext(runnable, context).then((result) => ({ result, diagnostics }));
}

const countFailure = await fixture({ unknownLane: true, steeringActive: true });
assert.equal(countFailure.result.status, 502);
const countRow = countFailure.diagnostics.find((row) => row.failureClass === 'quality');
assert.equal(JSON.parse(JSON.stringify(countRow.dropCounts)).selectedCount, 6);
assert.deepEqual(JSON.parse(JSON.stringify(countRow.dropCounts)).selectedGeographies, ['Jakarta', 'Delhi', 'Bengaluru']);
assert.equal(countRow.dropCounts.placeFloor, 3);
console.log('PASS steering count failure records selectedCount=6, selectedGeographies=[Jakarta, Delhi, Bengaluru], placeFloor=3.');

const spanFailure = await fixture({ singleGeography: true });
assert.equal(spanFailure.result.status, 502);
const spanRow = spanFailure.diagnostics.find((row) => row.failureClass === 'quality');
assert.equal(spanRow.dropCounts.selectedCount, 12);
assert.deepEqual(JSON.parse(JSON.stringify(spanRow.dropCounts)).selectedGeographies, ['Jakarta']);
assert.equal(spanRow.dropCounts.placeFloor, 3);
console.log('PASS geography failure records selectedCount=12, selectedGeographies=[Jakarta], placeFloor=3.');

const passing = await fixture();
assert.equal(passing.result.status, 200);
assert.equal(passing.diagnostics.length, 1);
const passRow = passing.diagnostics[0];
assert.equal(passRow.outcome, 'floor_passed');
assert.deepEqual(JSON.parse(JSON.stringify(passRow.dropCounts)), {
  validCardCount: 12, coveredPlacesCount: 3, selectedCount: 10,
  selectedGeographies: ['Jakarta', 'Delhi', 'Bengaluru'], placeFloor: 3,
});
console.log('PASS selection saves and the floor_passed row records preselection and selected values.');

// The proof runs the unchanged production selectWeekWithSteering helper and the exact
// production quality predicate against each fixture. The source predicate is also
// asserted verbatim, so these outcomes are the before-change outcomes.
assert.match(selectBlock, /if \(problems\.length < 8 \|\| new Set\(problems\.map\(\(problem\) => problem\.geography\)\)\.size < placeFloor\)/);
assert.match(selectHelpers, /function selectWeekWithSteering\(/);
assert.equal(countFailure.result.status, 502);
assert.equal(spanFailure.result.status, 502);
assert.equal(passing.result.status, 200);
console.log('PASS predicates are unchanged: the same production selection helper and exact quality condition yield fail, fail, pass.');
