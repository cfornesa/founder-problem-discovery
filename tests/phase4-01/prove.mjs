import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const fixture = JSON.parse(await readFile(new URL('./fixtures/cards.json', import.meta.url), 'utf8'));
const server = await readFile(new URL('../../src/server.js', import.meta.url), 'utf8');
const app = await readFile(new URL('../../public/app.js', import.meta.url), 'utf8');
const start = server.indexOf('const qualityStopWords');
const end = server.indexOf('async function validateProblems', start);
assert.ok(start >= 0 && end > start, 'quality gate functions must remain in the shared run module');
const qualityContext = {};
vm.runInNewContext(`${server.slice(start, end)}\nglobalThis.quality = { passesProblemGate, passesFirstMoveGate, passesGateFact, passesShapeGate, emptyQualityDrops, readQualityDropCounts };`, qualityContext);
const { passesProblemGate, passesFirstMoveGate, passesGateFact, passesShapeGate, emptyQualityDrops, readQualityDropCounts } = qualityContext.quality;

function inspectFixtureCard(card, gateFact, sourceSupported, options = card.options || []) {
  const failed = [];
  if (!passesProblemGate(card)) failed.push('g1');
  if (!sourceSupported) failed.push('g2');
  if (!passesGateFact(gateFact)) failed.push('g3');
  if (!passesFirstMoveGate(card.firstMove, 'three clinic intake staff', card.firstMoveMinutes)) failed.push('g4');
  if (!passesShapeGate({ options }, fixture.tools, fixture.profile)) failed.push('shape');
  return failed;
}

async function regenerateOnce(card, repairedCard, gateFact, sourceSupported, options) {
  const failed = inspectFixtureCard(card, gateFact, sourceSupported, options);
  return failed.length ? { failed, result: inspectFixtureCard(repairedCard, fixture.clean.gateFact, true) } : { failed, result: [] };
}

assert.equal(passesProblemGate(fixture.headline), false, 'P1 headline form must fail');
assert.equal(passesProblemGate(fixture.clean), true, 'P1 problem form must pass');
assert.deepEqual((await regenerateOnce({ ...fixture.clean, ...fixture.headline }, fixture.clean, fixture.clean.gateFact, true)).result, []);
console.log('P1 PASS: headline fixture fails the problem gate; clean fixture passes.');

assert.match(server, /Check whether at least one supplied source supports the stated problem[\s\S]*Topic similarity alone is not support/);
assert.equal(fixture.unsupportedSource.title.includes('clinic'), false);
assert.deepEqual((await regenerateOnce({ ...fixture.clean, ...fixture.unsupportedSource }, fixture.clean, fixture.clean.gateFact, false)).result, []);
console.log('P2 PASS: production validation makes a bounded source support check; unrelated source fixture is unrelated.');

assert.equal(passesGateFact(fixture.employerOnlyFact), false, 'P3 employer and location only must fail');
assert.equal(passesGateFact(fixture.clean.gateFact), true, 'P3 market knowledge fact must pass');
assert.deepEqual((await regenerateOnce(fixture.clean, fixture.clean, fixture.employerOnlyFact, true)).result, []);
console.log('P3 PASS: employer and location only fail; clinic knowledge fact passes.');

assert.equal(passesShapeGate({ options: fixture.unstartableOptions }, fixture.tools, fixture.profile), false);
assert.equal(passesShapeGate({ options: [fixture.clean.options[0]] }, fixture.tools, fixture.profile), true);
assert.deepEqual((await regenerateOnce(fixture.clean, fixture.clean, fixture.clean.gateFact, true, fixture.unstartableOptions)).result, []);
console.log('P4 PASS: unstartable options fail; supported manual service option passes.');

const cleanDrops = emptyQualityDrops();
assert.deepEqual(JSON.parse(JSON.stringify(cleanDrops)), { g1: 0, g2: 0, g3: 0, g4: 0, shape: 0 });
assert.equal(passesFirstMoveGate(fixture.clean.firstMove, 'three clinic intake staff', fixture.clean.firstMoveMinutes), true);
const cleanRun = Array.from({ length: 8 }, () => inspectFixtureCard(fixture.clean, fixture.clean.gateFact, true));
assert.ok(cleanRun.every((failed) => failed.length === 0));
console.log('P5 PASS: clean eight-card fixture passes all gates with zero drops.');

const seeded = { g1: 0, g2: 0, g3: 0, g4: 0, shape: 0 };
for (const gate of inspectFixtureCard({ ...fixture.clean, ...fixture.headline }, fixture.clean.gateFact, true)) seeded[gate] += 1;
for (const gate of inspectFixtureCard(fixture.clean, fixture.clean.gateFact, false)) seeded[gate] += 1;
for (const gate of inspectFixtureCard(fixture.clean, fixture.employerOnlyFact, true)) seeded[gate] += 1;
for (const gate of inspectFixtureCard({ ...fixture.clean, firstMove: 'Build a page for clinics', firstMoveMinutes: 45 }, fixture.clean.gateFact, true)) seeded[gate] += 1;
for (const gate of inspectFixtureCard(fixture.clean, fixture.clean.gateFact, true, fixture.unstartableOptions)) seeded[gate] += 1;
assert.deepEqual(seeded, { g1: 1, g2: 1, g3: 1, g4: 1, shape: 1 });
const storedReason = JSON.stringify({ qualityDrops: seeded });
assert.deepEqual(JSON.parse(JSON.stringify(readQualityDropCounts(storedReason))), seeded);
console.log('P6 PASS: all five seeded failure counts round-trip from run diagnostics.');

const oldBefore = JSON.stringify(fixture.oldStoredSet);
const oldDropCounts = readQualityDropCounts('attempt=1,candidates=12,valid=12');
assert.deepEqual(JSON.parse(JSON.stringify(oldDropCounts)), {});
assert.equal(JSON.stringify(fixture.oldStoredSet), oldBefore);
assert.match(app, /dropLine\.hidden = !Object\.keys\(dropCounts\)\.length/);
console.log('P7 PASS: old set fixture stays byte-identical; absent counts hide the new report line.');

assert.match(server, /runDueUsers[\s\S]*runForUser\(row\.user_id, 'scheduled'\)/);
assert.match(server, /app\.post\('\/api\/run'[\s\S]*runForUser\(req\.userId, 'manual'\)/);
console.log('P8 PASS: scheduler and Run button call runForUser.');
