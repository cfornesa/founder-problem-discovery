import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const [server, app, fixture] = await Promise.all([
  readFile(new URL('../../src/server.js', import.meta.url), 'utf8'),
  readFile(new URL('../../public/app.js', import.meta.url), 'utf8'),
  readFile(new URL('./fixtures/generation.json', import.meta.url), 'utf8').then(JSON.parse),
]);

const start = server.indexOf('const qualityStopWords');
const end = server.indexOf('\nconst problemShapeStopWords', start);
assert.ok(start >= 0 && end > start);
const context = {
  dayMs: 24 * 60 * 60 * 1000,
  laneNames: ['Novel', 'Interest', 'Project'],
  optionIntents: ['career', 'learning', 'fun', 'community'],
  optionToolRelations: ['yours_expert', 'yours_known', 'yours_to_learn', 'adjacent', 'new'],
  toolNameKey: (name) => String(name || '').toLowerCase().trim(),
  factLabel: (index) => String.fromCharCode(65 + index),
  cleanLines: (value) => Array.isArray(value) ? value : [],
  validProblemShape: () => true,
  validFirstMove: (action, target, minutes) => context.passesFirstMoveGate(action, target, minutes),
  validDirection: () => true,
  callForUser: async () => ({ value: { supported: true }, costUsd: 0 }),
};
vm.runInNewContext(`${server.slice(start, end)}\nglobalThis.validateProblems=validateProblems; globalThis.quality={passesFirstMoveGate,readQualityDropCounts};`, context);
const now = new Date().toISOString();
const article = { title: 'Clinic intake work', publisher: 'Fixture News', date: now, publishedAt: now, query: 'clinics', geography: 'clinics', link: 'https://fixture.invalid/article' };
const geography = [{ query: 'clinics', label: 'United States' }];
const profile = {
  facts: ['I know local clinic intake problems', 'I build spreadsheet tools for clinic staff'],
  skills: ['interviewing', 'spreadsheets'], projects: ['manual service'], interests: ['health'],
};
const held = [
  { name: 'Interviewing', level: 'expert' },
  { name: 'Spreadsheets', level: 'understands' },
  { name: 'Data analysis', level: 'want_to_learn' },
];
const options = (toolName = 'Interviewing', relation = 'yours_expert') => [
  { role: 'strong', text: 'Offer a manual clinic intake service', differenceLabel: 'fast', mechanismTag: 'service', audienceTag: 'clinics', intent: 'career', tools: [{ name: toolName, relation }] },
  { role: 'unusual', text: 'Teach clinic staff to map intake forms', differenceLabel: 'simple', mechanismTag: 'teaching', audienceTag: 'clinics', intent: 'learning', tools: [{ name: 'Interviewing', relation: 'yours_expert' }] },
  { role: 'wild', text: 'Run a clinic intake survey', differenceLabel: 'wide', mechanismTag: 'survey', audienceTag: 'clinics', intent: 'community', tools: [{ name: 'Spreadsheets', relation: 'yours_known' }] },
];
const card = (overrides = {}) => ({
  title: 'Repeated clinic intake forms', whoHasIt: 'small clinic staff',
  statement: 'Small clinic staff are blocked by repeated forms, so they spend more time entering data.',
  direction: 'Compare forms and test a simpler intake path.',
  firstMoveAction: 'Test three forms and record the result; stop if none repeat.',
  firstMoveTarget: 'three clinic forms', firstMoveMinutes: 45, sourceIndex: 0,
  lane: 'Novel', geography: 'clinics', factRefs: ['A', 'B'], tags: ['clinic'], options: options(),
  ...overrides,
});
async function validate(candidate, tools = held) {
  return context.validateProblems('fixture', [candidate], [article], profile, geography, tools);
}

// P1: inspect the actual generation instructions and check a fixture model response against them.
const systemStart = server.indexOf("const system = `For this run");
const systemEnd = server.indexOf("';\n    const userPayload", systemStart);
const generationPrompt = server.slice(systemStart, systemEnd);
assert.match(generationPrompt, /name must exactly match a supplied tool row/);
assert.match(generationPrompt, /relation must be exactly one of yours_expert, yours_known, yours_to_learn, adjacent, or new/);
assert.match(generationPrompt, /expert, understands, or want_to_learn/);
const accepted = new Set(['yours_expert', 'yours_known', 'yours_to_learn', 'adjacent', 'new']);
for (const option of fixture.ruleFollowingOptions) {
  for (const tool of option.tools) {
    assert.ok(accepted.has(tool.relation));
    if (!['adjacent', 'new'].includes(tool.relation)) assert.ok(fixture.storedTools.some((stored) => stored.name === tool.name));
  }
}
assert.equal(fixture.inventedToolOption.tools.some((tool) => fixture.storedTools.some((stored) => stored.name === tool.name)), false);
console.log('P1 PASS: prompt requires exact stored tool names and accepted relation labels; fixture rejects invented stored-tool references.');

// P2: expert profile options that follow access rules pass.
assert.equal((await validate(card())).drops.bad_option_tool_access, 0);
console.log('P2 PASS: rule-following expert-tool fixture has zero bad_option_tool_access.');

// P3: single understood tool still supports a held-tool option on each card.
const oneTool = [{ name: 'Interviewing', level: 'understands' }];
const heldOptionCard = card({ options: options('Interviewing', 'yours_known').map((option) => ({ ...option, tools: [{ name: 'Interviewing', relation: 'yours_known' }] })) });
const oneToolResult = await validate(heldOptionCard, oneTool);
assert.equal(oneToolResult.problems.length, 1, JSON.stringify(oneToolResult.drops));
assert.ok(heldOptionCard.options.some((option) => option.tools.every((tool) => tool.name === 'Interviewing' && tool.relation === 'yours_known')));
console.log('P3 PASS: single-understood-tool card includes and passes a held-tool option.');

// P4: same invalid tool declaration still fails the unchanged access check.
const failing = card({ options: options('Made-up AI', 'yours_expert') });
assert.equal((await validate(failing)).drops.bad_option_tool_access, 1);
assert.match(server, /if \(badToolAccess\) drops\.bad_option_tool_access \+= 1/);
console.log('P4 PASS: non-stored tool mislabeled as yours_expert still drops with bad_option_tool_access.');

// P5: distinct counts are logged and persisted; old reasons keep an absent-count result.
assert.match(server, /g1=\$\{log\.qualityDrops\.g1\} g2=\$\{log\.qualityDrops\.g2\} g3=\$\{log\.qualityDrops\.g3\} g4=\$\{log\.qualityDrops\.g4\} shape=\$\{log\.qualityDrops\.shape\}/);
assert.match(server, /JSON\.stringify\(\{ attempts: attemptReports[\s\S]*qualityDrops \}\)/);
assert.deepEqual(JSON.parse(JSON.stringify(context.quality.readQualityDropCounts('{"attempts":[]}'))), {});
const storedQualityReason = JSON.stringify({ qualityDrops: { g1: 1, g2: 2, g3: 3, g4: 4, shape: 5 } });
assert.deepEqual(JSON.parse(JSON.stringify(context.quality.readQualityDropCounts(storedQualityReason))), { g1: 1, g2: 2, g3: 3, g4: 4, shape: 5 });
assert.match(app, /dropLine\.hidden = !Object\.keys\(dropCounts\)\.length/);
console.log('P5 PASS: attempt and stored reason carry separate quality fields; old reason hides the report line without error.');

// P7: first-move gate is unchanged; aligned action passes where a vague build instruction fails.
assert.equal(context.quality.passesFirstMoveGate('Build a page for clinics', 'three clinic forms', 45), false);
assert.equal(context.quality.passesFirstMoveGate('Test three forms and record the result; stop if none repeat.', 'three clinic forms', 45), true);
assert.equal((await validate(card({ firstMoveAction: 'Build a page for clinics' }))).drops.bad_first_move, 1);
assert.equal((await validate(card())).drops.bad_first_move, 0);
console.log('P7 PASS: first-move generation wording matches the existing check; check unchanged.');
