import assert from 'node:assert/strict';
import { generateStageDOptions, parseStageDReply } from '../../src/run-pipeline.js';

const candidate = { id: 'candidate-1' };
const card = (relation) => ({
  id: candidate.id,
  options: [
    { role: 'STRONG', text: 'Strong option', differenceLabel: 'fast', mechanismTag: 'service', audienceTag: 'clinics', intent: 'CAREER', type: 'digital', scale: 'WORK', tools: [{ name: 'interviews', relation }] },
    { role: ' unusual ', text: 'Unusual option', differenceLabel: 'simple', mechanismTag: 'teaching', audienceTag: 'clinics', intent: 'Learning', type: 'In person', scale: 'community', tools: [{ name: 'interviews', relation: 'yours known' }] },
    { role: 'wild', text: 'Wild option', differenceLabel: 'wide', mechanismTag: 'guide', audienceTag: 'clinics', intent: 'fun', type: 'HYBRID', scale: 'habits', tools: [{ name: 'paper', relation: ' yours-to-learn ' }, { name: 'phone', relation: 'NEW' }] },
  ],
  firstMove: { action: 'Test three forms and record the result; stop if none repeat.', target: 'three clinic staff', minutes: 45 },
});

const accepted = parseStageDReply({ cards: [card('Yours_Known')] }, [candidate]);
assert.deepEqual(accepted[0].options.map((option) => option.role), ['strong', 'unusual', 'wild']);
assert.deepEqual(accepted[0].options.map((option) => option.intent), ['career', 'learning', 'fun']);
assert.deepEqual(accepted[0].options.map((option) => option.type), ['Digital', 'In-person', 'Hybrid']);
assert.deepEqual(accepted[0].options.map((option) => option.scale), ['work', 'community', 'habits']);
assert.deepEqual(accepted[0].options.map((option) => option.tools.map((tool) => tool.relation)), [['yours_known'], ['yours_known'], ['yours_to_learn', 'new']]);
assert.deepEqual(parseStageDReply({ cards: [card(' yours known ')] }, [candidate])[0].options[0].tools[0].relation, 'yours_known');
assert.throws(() => parseStageDReply({ cards: [card('expert-level')] }, [candidate]), (error) => {
  assert.equal(error.cause, 'option_shape');
  assert.deepEqual(error.optionShapeDetails[0].fields.find((field) => field.field === 'tools[0].relation').returnedValue, 'expert-level');
  return true;
});
const repairs = [];
let calls = 0;
await assert.rejects(generateStageDOptions([{ candidate, total: 1 }], {
  callModel: async (_system, user) => {
    calls += 1;
    if (calls === 2) repairs.push(JSON.parse(user).repair);
    return { value: { cards: [card('expert-level')] }, costUsd: 0 };
  },
  writeStageFailure: async () => {},
}), /Every Stage D batch failed validation/);
assert.match(repairs[0], /tools\[0\]\.relation/);
assert.match(repairs[0], /expert-level/);
assert.match(repairs[0], /yours_expert, yours_known, yours_to_learn, adjacent, new/);
console.log('P1 PASS: role, intent, type, scale, and relation variants pass; canonical values are returned.');
console.log('P2 PASS: an off-list relation fails; failure detail and repair name the field, raw value, and allowed values.');
