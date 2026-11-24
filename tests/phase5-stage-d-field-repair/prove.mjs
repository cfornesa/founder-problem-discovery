import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { generateStageDOptions, parseStageDReply } from '../../src/run-pipeline.js';

const candidates = [{ id: 'candidate-a' }, { id: 'candidate-b' }];
const goodCard = (id) => ({ id, options: ['strong', 'unusual', 'wild'].map((role, index) => ({
  role, text: `${role} choice`, differenceLabel: role, mechanismTag: `route-${index}`, audienceTag: 'clinic teams',
  intent: 'career', type: 'Digital', scale: 'work', tools: [{ name: 'Interviewing', relation: 'yours_known' }],
})), firstMove: { action: 'Interview two staff and record answers.', target: 'two clinic staff', minutes: 30 } });

const malformed = [goodCard(candidates[0].id), goodCard(candidates[1].id)];
malformed[0].options[0].text = '';
malformed[0].options[1].type = 'VR';
malformed[1].options[2].tools = [];
assert.throws(() => parseStageDReply({ cards: malformed }, candidates), (error) => {
  assert.equal(error.cause, 'option_shape');
  assert.deepEqual(error.optionShapeDetails.map((row) => [row.candidateId, row.fields.map((field) => field.field)]), [
    ['candidate-a', ['text', 'type']], ['candidate-b', ['tools']],
  ]);
  return true;
});

let shapeCalls = 0;
const shapeFailures = [];
await generateStageDOptions(candidates.map((candidate, index) => ({ candidate, total: 1 - index / 10 })), {
  payload: {},
  callModel: async (_system, user) => {
    shapeCalls += 1;
    const input = JSON.parse(user);
    if (shapeCalls === 1) return { value: { cards: malformed } };
    assert.match(input.repair, /candidate-a/);
    assert.match(input.repair, /text/);
    assert.match(input.repair, /candidate-b/);
    assert.match(input.repair, /tools/);
    return { value: { cards: candidates.map((candidate) => goodCard(candidate.id)) } };
  },
  writeStageFailure: async (row) => shapeFailures.push(row),
});
assert.equal(shapeCalls, 2);
assert.deepEqual(shapeFailures[0].dropCounts.option_shape.map((row) => [row.candidateId, row.fields.map((field) => field.field)]), [
  ['candidate-a', ['text', 'type']], ['candidate-b', ['tools']],
]);

const mechanismCards = [goodCard(candidates[0].id)];
mechanismCards[0].options[1].mechanismTag = ' ROUTE-0 ';
let calls = 0;
const failures = [];
await generateStageDOptions([{ candidate: candidates[0], total: 1 }], {
  payload: {},
  callModel: async (_system, user) => {
    calls += 1;
    const input = JSON.parse(user);
    if (calls === 1) return { value: { cards: mechanismCards } };
    assert.match(input.repair, /three distinct mechanism tags/i);
    assert.match(input.repair, /candidate-a/);
    assert.match(input.repair, /route-0/);
    return { value: { cards: [goodCard(candidates[0].id)] } };
  },
  writeStageFailure: async (row) => failures.push(row),
});
assert.equal(calls, 2);
assert.equal(failures[0].errorCode, 'STAGE_D_PARSE_OPTION_MECHANISMS');
assert.deepEqual(failures[0].dropCounts.option_mechanisms, [{ candidateId: 'candidate-a', repeatedTags: ['route-0'] }]);

const source = await readFile(new URL('../../src/run-pipeline.js', import.meta.url), 'utf8');
const prompt = source.slice(source.indexOf('const system = `'), source.indexOf('`;\n  let totalCostUsd'));
for (const text of [
  'mechanismTag must be a non-empty tag',
  'must all be different from each other when compared without case or surrounding spaces',
  'non-empty string of at most 200 characters',
  'relation yours_expert, yours_known, yours_to_learn, adjacent, or new',
  'integer from 1 to 119',
]) assert.ok(prompt.includes(text), `missing prompt rule: ${text}`);
console.log('P2 PASS: mechanism failure records the candidate and normalized tag; repair names the rule and offending values.');
console.log('Prompt PASS: all parser shape rules are explicit in the options prompt.');
console.log('Shape detail PASS: every malformed option field across candidates is recorded and named in repair text.');
