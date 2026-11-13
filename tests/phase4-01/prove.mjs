import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const fixture = JSON.parse(await readFile(new URL('./fixtures/cards.json', import.meta.url), 'utf8'));
const server = await readFile(new URL('../../src/server.js', import.meta.url), 'utf8');
const app = await readFile(new URL('../../public/app.js', import.meta.url), 'utf8');
const qualityStart = server.indexOf('const qualityStopWords');
const validatorStart = server.indexOf('async function validateProblems', qualityStart);
const validatorEnd = server.indexOf('\nconst problemShapeStopWords', validatorStart);
assert.ok(qualityStart >= 0 && validatorStart > qualityStart && validatorEnd > validatorStart, 'quality validation must stay in the shared run module');

const context = {
  dayMs: 24 * 60 * 60 * 1000,
  laneNames: ['Novel', 'Interest', 'Project'],
  optionIntents: ['career', 'learning', 'fun', 'community'],
  optionToolRelations: ['yours_expert', 'yours_known', 'yours_to_learn', 'adjacent', 'new'],
  toolNameKey: (name) => String(name || '').toLowerCase().trim(),
  factLabel: (index) => String.fromCharCode(65 + index),
  cleanLines: (value) => Array.isArray(value) ? value : [],
  validProblemShape: (who, statement) => context.passesProblemGate({ whoHasIt: who, statement }),
  validFirstMove: () => true,
  validDirection: () => true,
  mockSourceSupported: true,
  callForUser: async (_userId, _purpose, _system, _payload, _maxTokens) => ({
    value: { supported: context.mockSourceSupported }, costUsd: 0.00001,
  }),
};
vm.runInNewContext(`${server.slice(qualityStart, validatorEnd)}\nglobalThis.validateProblems = validateProblems;\nglobalThis.quality = { passesProblemGate, passesFirstMoveGate, passesGateFact, passesShapeGate, emptyQualityDrops, readQualityDropCounts };`, context);
const quality = context.quality;
context.passesProblemGate = quality.passesProblemGate;

const article = { title: 'Clinic intake staff face repeated form entry', publisher: 'Local Health News', date: new Date().toISOString(), publishedAt: new Date().toISOString(), query: 'clinic intake', geography: 'United States', link: 'https://example.test/clinic-intake' };
const geographies = [{ query: 'United States', label: 'national' }];
const baseProfile = { ...fixture.profile, facts: [...fixture.profile.facts] };
const makeCandidate = (overrides = {}) => ({
  title: 'Repeated clinic intake forms',
  whoHasIt: fixture.clean.whoHasIt,
  statement: fixture.clean.statement,
  direction: 'Compare intake forms to find fields that staff enter more than once.',
  firstMoveAction: fixture.clean.firstMove,
  firstMoveTarget: 'three clinic intake staff',
  firstMoveMinutes: fixture.clean.firstMoveMinutes,
  sourceIndex: 0,
  lane: 'Novel',
  geography: 'United States',
  factRefs: ['A', 'B'],
  tags: ['health'],
  options: [
    { role: 'strong', text: 'Offer a manual test service for clinic intake staff', differenceLabel: 'fast', mechanismTag: 'service', audienceTag: 'clinics', intent: 'career', tools: [{ name: 'Interviewing', relation: 'yours_known' }] },
    { role: 'unusual', text: 'Teach clinic staff to map repeated intake fields', differenceLabel: 'simple', mechanismTag: 'teaching', audienceTag: 'clinics', intent: 'learning', tools: [{ name: 'Interviewing', relation: 'yours_known' }] },
    { role: 'wild', text: 'Run a manual survey about repeated intake forms', differenceLabel: 'wide', mechanismTag: 'survey', audienceTag: 'clinics', intent: 'community', tools: [{ name: 'Interviewing', relation: 'yours_known' }] },
  ],
  ...overrides,
});
const heldTools = [{ name: 'Interviewing', level: 'understands' }];
async function validate(card, profile = baseProfile, sourceSupported = true) {
  context.mockSourceSupported = sourceSupported;
  return context.validateProblems('fixture-user', [card], [article], profile, geographies, heldTools);
}

const headline = makeCandidate({ statement: 'A new study shows clinics are changing their intake systems.' });
assert.equal(quality.passesProblemGate(headline), false);
assert.equal((await validate(headline)).qualityDrops.g1, 1);
assert.equal((await validate(makeCandidate())).problems.length, 1);
console.log('P1 PASS: headline fixture is rejected; one clean retry passes G1.');

assert.equal((await validate(makeCandidate(), baseProfile, false)).qualityDrops.g2, 1);
assert.match(server, /Check whether at least one supplied source supports the stated problem[\s\S]*Topic similarity alone is not support/);
assert.equal((await validate(makeCandidate(), baseProfile, true)).problems.length, 1);
console.log('P2 PASS: unsupported source verdict drops the fixture; supported retry passes G2.');

const employerProfile = { ...baseProfile, facts: ['I worked at Acme Hospital', 'I live in Denver'] };
assert.equal((await validate(makeCandidate(), employerProfile)).qualityDrops.g3, 1);
assert.equal((await validate(makeCandidate())).problems.length, 1);
console.log('P3 PASS: employer and location facts fail G3; market knowledge retry passes.');

const unstartable = makeCandidate({ options: fixture.unstartableOptions });
assert.equal((await validate(unstartable)).qualityDrops.shape, 1);
assert.equal((await validate(makeCandidate())).problems.length, 1);
console.log('P4 PASS: all-unstartable options fail; clean retry has a startable option.');

const cleanCards = Array.from({ length: 8 }, (_, index) => makeCandidate({ title: `Clean clinic idea ${index + 1}` }));
context.mockSourceSupported = true;
const cleanRun = await context.validateProblems('fixture-user', cleanCards, [article], baseProfile, geographies, heldTools);
assert.equal(cleanRun.problems.length, 8);
assert.deepEqual(JSON.parse(JSON.stringify(cleanRun.qualityDrops)), { g1: 0, g2: 0, g3: 0, g4: 0, shape: 0 });
console.log('P5 PASS: clean eight-card fixture validates with zero drops.');

const firstMoveFailure = makeCandidate({ firstMoveAction: 'Build a page for clinics' });
const failures = [
  await validate(headline),
  await validate(makeCandidate(), baseProfile, false),
  await validate(makeCandidate(), employerProfile),
  await validate(firstMoveFailure),
  await validate(unstartable),
];
const seeded = failures.reduce((sum, run) => { for (const key of Object.keys(sum)) sum[key] += run.qualityDrops[key]; return sum; }, quality.emptyQualityDrops());
assert.deepEqual(JSON.parse(JSON.stringify(seeded)), { g1: 1, g2: 1, g3: 1, g4: 1, shape: 1 });
const storedReason = JSON.stringify({ qualityDrops: seeded });
assert.deepEqual(JSON.parse(JSON.stringify(quality.readQualityDropCounts(storedReason))), JSON.parse(JSON.stringify(seeded)));
console.log('P6 PASS: one seeded failure per gate yields matching stored counts.');

const oldStoredSet = fixture.oldStoredSet;
const oldBefore = JSON.stringify(oldStoredSet);
assert.deepEqual(JSON.parse(JSON.stringify(quality.readQualityDropCounts('attempt=1,candidates=12,valid=12'))), {});
assert.equal(JSON.stringify(oldStoredSet), oldBefore);
assert.match(app, /dropLine\.hidden = !Object\.keys\(dropCounts\)\.length/);
console.log('P7 PASS: old set fixture stays byte-identical; absent counts hide the new report line.');

assert.match(server, /runDueUsers[\s\S]*runForUser\(row\.user_id, 'scheduled'\)/);
assert.match(server, /app\.post\('\/api\/run'[\s\S]*runForUser\(req\.userId, 'manual'\)/);
console.log('P8 PASS: scheduler and Run button call runForUser.');
