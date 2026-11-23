import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const server = await readFile(new URL('../../src/server.js', import.meta.url), 'utf8');
const manualRoutes = await readFile(new URL('../../src/manual-runs.js', import.meta.url), 'utf8');
const runStart = server.indexOf('async function runForUser(');
const runEnd = server.indexOf('\nasync function runDueUsers', runStart);
const runBody = server.slice(runStart, runEnd);
assert.match(runBody, /selectWeekWithSteering\(\[\.\.\.merged\.values\(\)\]/);
assert.match(runBody, /withinTargetMix\(lanes, problems\.length, settings\.profile_share\)/);
assert.doesNotMatch(runBody, /selectedPreview|selected =/);

const start = server.indexOf('function targetLaneQuotas(');
const end = server.indexOf('\nasync function settingsPayload(', start);
const ctx = vm.createContext({ laneNames: ['Novel', 'Interest', 'Project'], Date, Math, Set, Object });
vm.runInContext(`${server.slice(start, end)}\nglobalThis.selectWeekWithSteering = selectWeekWithSteering; globalThis.withinTargetMix = withinTargetMix;`, ctx);
const staged = Array.from({ length: 15 }, (_, index) => {
  const lane = ['Novel', 'Interest', 'Project'][index % 3];
  return {
    id: `staged-${index}`, lane, geography: `place-${index}`,
    articleDate: new Date(Date.UTC(2026, 10, 18 - Math.floor(index / 3))).toISOString(),
    scores: { total: 0.9 - index / 100 },
    options: [{ mechanismTag: index >= 12 ? 'clinic' : 'general', audienceTag: 'staff' }],
  };
});
const baseline = ctx.selectWeekWithSteering(staged, 60, false, [], 3);
const steered = ctx.selectWeekWithSteering(staged, 60, true, ['clinic'], 3);
assert.equal(baseline.problems.length, 12);
assert.equal(steered.problems.length, 12);
assert.notDeepEqual(steered.problems.map((item) => item.id), baseline.problems.map((item) => item.id), 'steering changes which staged candidates are selected');
assert.ok(ctx.withinTargetMix(Object.fromEntries(['Novel', 'Interest', 'Project'].map((lane) => [lane, steered.problems.filter((item) => item.lane === lane).length])), 12, 60));
assert.ok(new Set(steered.problems.map((item) => item.geography)).size >= 3, 'selection keeps geography spread');

const scheduledCalls = server.match(/runForUser\(row\.user_id, 'scheduled'\)/g) || [];
const manualCalls = manualRoutes.match(/runForUser\(req\.userId, 'manual', userSeed, executionId\)/g) || [];
assert.equal(scheduledCalls.length, 1);
assert.equal(manualCalls.length, 1);
assert.equal((server.match(/runStagedGeneration\(/g) || []).length, 1, 'a second staged run path would add another staged-generator entry');
assert.equal((server.match(/async function runForUser\(/g) || []).length, 1);
assert.match(server, /async function runDueUsers[\s\S]*?runForUser\(row\.user_id, 'scheduled'\)/);
assert.match(manualRoutes, /app\.post\('\/api\/run'[\s\S]*?runForUser\(req\.userId, 'manual', userSeed, executionId\)/);
assert.doesNotMatch(runBody, /Return a full set of 16 problem objects|judgeCandidateSupport|validateProblems/);

console.log('Issue #81 selection and same-path source proof passed.');
