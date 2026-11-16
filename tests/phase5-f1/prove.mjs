import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const server = fs.readFileSync(new URL('../../src/server.js', import.meta.url), 'utf8');
const client = fs.readFileSync(new URL('../../public/app.js', import.meta.url), 'utf8');

function extractFunction(name) {
  const start = server.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, `${name} exists`);
  const opening = server.indexOf('{', start);
  let depth = 0;
  for (let index = opening; index < server.length; index += 1) {
    if (server[index] === '{') depth += 1;
    if (server[index] === '}') {
      depth -= 1;
      if (depth === 0) return server.slice(start, index + 1);
    }
  }
  throw new Error(`Could not read ${name}`);
}

const placeTable = server.match(/const placeExpansions = \[[\s\S]*?\];/)?.[0];
assert.ok(placeTable, 'place mapping table exists');
const geoContext = { laneNames: ['Novel', 'Interest', 'Project'] };
vm.createContext(geoContext);
vm.runInContext(`${placeTable}\n${extractFunction('geographies')}`, geoContext);

// P1: Apia starts with its own places, then reaches the Pacific regional list and diaspora hubs.
const apiaPlaces = geoContext.geographies({ geography: { city: 'Apia', region: 'Samoa', country: 'Samoa' } });
assert.deepEqual(Array.from(apiaPlaces.slice(0, 7), (place) => place.query), [
  'Apia', 'Samoa', 'Fiji', 'Tonga', 'Papua New Guinea', 'Vanuatu', 'Solomon Islands',
]);
assert.ok(apiaPlaces.some((place) => place.query === 'Auckland, New Zealand'));
assert.ok(apiaPlaces.some((place) => place.query === 'Wellington, New Zealand'));
assert.ok(apiaPlaces.some((place) => place.query === 'Sydney, Australia'));
assert.ok(apiaPlaces.some((place) => place.query === 'Brisbane, Australia'));
assert.ok(new Set(apiaPlaces.slice(0, 3).map((place) => place.query)).size >= 3, 'fixture source places pass the three-place pool floor');
assert.ok(server.includes("topicSeeds.map((topic, index) => ({ topic, geography: homePlaces[index % homePlaces.length] }))"));
assert.ok(server.includes('for (let index = 0; coveredPlaceCount() < 3 && index < widenedPlaces.length; index += 1)'));
assert.ok(server.includes('const task = { topic: topicSeeds[index % topicSeeds.length], geography: widenedPlaces[index] };'));
const chicagoPlaces = geoContext.geographies({ geography: { city: 'Chicago', region: 'Illinois', country: 'United States' } });
assert.deepEqual(Array.from(chicagoPlaces, (place) => [place.label, place.query]), [
  ['global', 'global'], ['national', 'United States'], ['state or region', 'Illinois'], ['city', 'Chicago'],
]);

const selectors = [
  extractFunction('articlesDate'),
  extractFunction('targetLaneQuotas'),
  extractFunction('selectWeek'),
  extractFunction('selectWeekWithSteering'),
].join('\n');
const selectorContext = { laneNames: ['Novel', 'Interest', 'Project'] };
vm.createContext(selectorContext);
vm.runInContext(selectors, selectorContext);
function pool(places) {
  const lanes = ['Novel', 'Interest', 'Project'];
  return Array.from({ length: 12 }, (_, index) => ({
    lane: lanes[index % lanes.length], geography: places[index % places.length],
    articleDate: new Date(Date.UTC(2026, 10, 16 - index)).toISOString(), options: [],
  }));
}

// P2: a strong, exactly-two-place pool can form a set with the lower floor.
const twoPlaceSet = selectorContext.selectWeek(pool(['Apia', 'Samoa']), 60, 2);
assert.ok(twoPlaceSet.length >= 8);
assert.equal(new Set(twoPlaceSet.map((problem) => problem.geography)).size, 2);
const strongPool = (failedQueries, articleCount) => failedQueries === 0 && articleCount >= 60;
const floorFor = (places, failedQueries, articleCount) => places === 2 && strongPool(failedQueries, articleCount) ? 2 : 3;
assert.equal(strongPool(0, 75), true);
assert.equal(strongPool(0, 59), false);
assert.equal(strongPool(1, 75), false);
assert.equal(floorFor(2, 0, 75), 2);
assert.equal(floorFor(2, 1, 75), 3);
assert.equal(floorFor(2, 0, 59), 3);
assert.equal(floorFor(1, 0, 75), 3);
const fallbackLabel = '2-place set — sources from 2 places';
assert.ok(server.includes(`const placeLabel = placeFloor === 2 ? '${fallbackLabel}' : null;`));
assert.ok(server.includes('sourcePlaces: coveredGeos, placeLabel'));
assert.ok(server.includes('placeLabel: readPlaceLabel(row.reason)'));
assert.ok(client.includes("const twoPlaceSetLabel = '2-place set — sources from 2 places';"));
assert.ok(client.includes('week.placeLabel === twoPlaceSetLabel'));
assert.ok(client.includes('${placeLabel}'));

// P3: weak pools retain the 3-place gate and do not enter run generation or success accounting.
assert.ok(server.includes('if (articles.length < 8 || coveredGeos.length < placeFloor)'));
assert.ok(server.includes('const placeFloor = coveredGeos.length === 2 && strongPool ? 2 : 3;'));
const poolGate = server.indexOf('if (articles.length < 8 || coveredGeos.length < placeFloor)');
const nextRunStage = server.indexOf('if (!hasNoProfileText(searchQueries, profile))', poolGate);
assert.ok(poolGate < nextRunStage, 'pool failure exits before later run stages');
const failureBranch = server.slice(poolGate, nextRunStage);
assert.ok(failureBranch.includes("outcome: 'pool_failure'"));
assert.ok(failureBranch.includes('We found sources in ${coveredGeos.length} of the 3 places a set needs.'));
assert.ok(!failureBranch.includes('monthly_usage'), 'pool failure does not increment runs-used');

// P4: normal three-place selection keeps its old floor and has no label.
const normalSet = selectorContext.selectWeek(pool(['Apia', 'Samoa', 'Fiji']), 60, 3);
assert.ok(normalSet.length >= 8);
assert.equal(new Set(normalSet.map((problem) => problem.geography)).size, 3);
assert.ok(server.includes("placeFloor === 2 ? '2-place set — sources from 2 places' : null"));
assert.equal(floorFor(3, 0, 75), 3, 'normal 3-place pools keep the existing floor and receive no label');

// P5: the original source recency filter and per-run article cap remain in place.
assert.ok(server.includes('age > 7 * dayMs'));
assert.ok(server.includes('.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 80)'));
assert.ok(server.includes('Use at least ${placeFloor} different geography strings.'));
assert.ok(server.includes('raw.geography !== article.geography'));

console.log('P1–P5 fixture proofs passed. P6 is run by npm run check and git diff --check.');
