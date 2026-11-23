import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { generateStageDOptions, STAGE_B_BATCH_INPUT_MAX_BYTES, STAGE_B_MAX_TOKENS, STAGE_D_BATCH_MAX_TOKENS, STAGE_D_LIMIT, STAGE_E_MAX_TOKENS } from '../../src/run-pipeline.js';

const candidates = Array.from({ length: STAGE_D_LIMIT }, (_, index) => ({
  id: `candidate-${index + 1}`,
  title: `Problem ${index + 1}`,
  whoHasIt: 'Clinic intake teams',
  statement: 'Clinic intake teams cannot reconcile repeat form entry.',
  direction: 'Compare current forms and test one shared review.',
  deliverable: 'A tested form review',
  lane: 'Interest', geography: 'Apia', type: 'Digital', scale: 'work', durability: 3,
  factRefs: ['A', 'B'], pairing: { leadSource: index, sources: [index], whoWords: ['clinic'], blockerWords: ['forms'] },
}));
const reply = { cards: candidates.map(({ id }) => ({
  id,
  options: ['strong', 'unusual', 'wild'].map((role) => ({
    role, text: 'x'.repeat(200), differenceLabel: 'different', mechanismTag: role,
    audienceTag: 'clinic intake', intent: 'community', type: 'In-person', scale: 'community',
    tools: [
      { name: 'Tool name', relation: 'yours_to_learn', base: 'Base tool' },
      { name: 'Another tool', relation: 'adjacent', base: 'Tool' },
      { name: 'Third tool', relation: 'new', base: '' },
    ],
  })),
  firstMove: { action: 'x'.repeat(300), target: 'x'.repeat(100), minutes: 119 },
})) };
const replyBytes = Buffer.byteLength(JSON.stringify(reply), 'utf8');
const replyTokens = Math.ceil(replyBytes / 4);
assert.equal(candidates.length, 12);
assert.ok(Math.ceil(replyTokens / 3) <= STAGE_D_BATCH_MAX_TOKENS, `${Math.ceil(replyTokens / 3)} estimated tokens fit each four-card batch`);

const requests = [];
const result = await generateStageDOptions(candidates.map((candidate, index) => ({ candidate, total: 1 - index / 100 })), {
  payload: { stageDInstructions: 'Fixture instructions' },
  callModel: async (_system, user, options) => {
    const payload = JSON.parse(user);
    requests.push({ payload, maxTokens: options.maxTokens });
    return { value: { cards: payload.candidates.map((candidate) => reply.cards.find((card) => card.id === candidate.id)) }, costUsd: 0.001, usage: { prompt_tokens: 100, completion_tokens: Math.ceil(replyBytes / 12) }, finishReason: 'stop' };
  },
  writeStageFailure: async () => assert.fail('valid fixture must not record a Stage D failure'),
});
assert.equal(requests.length, 3);
assert.ok(requests.every(({ maxTokens, payload }) => maxTokens === STAGE_D_BATCH_MAX_TOKENS && payload.candidates.length <= 4));
assert.equal(result.cards.length, 12);
console.log(`PASS Stage D requests: 12 cards in ${requests.length} batches of at most four; fixture reply is ${replyBytes} bytes.`);

const failedRows = [];
let failedCalls = 0;
await assert.rejects(generateStageDOptions(candidates.map((candidate, index) => ({ candidate, total: 1 - index / 100 })), {
  payload: {},
  callModel: async () => {
    failedCalls += 1;
    throw Object.assign(new SyntaxError('fixture parse failure'), {
      code: 'MODEL_CONTENT_JSON_PARSE', responseReceived: true, costUsd: 0.003,
      finishReason: 'length', promptTokens: 900, completionTokens: 7000, callsUsed: failedCalls,
    });
  },
  writeStageFailure: async (row) => failedRows.push(row),
}), (error) => error.code === 'STAGE_D_PARSE_EXHAUSTED');
assert.equal(failedRows.length, 6);
assert.ok(failedRows.every(({ costUsd }) => costUsd === 0.003));
assert.deepEqual(failedRows.map(({ callsUsed }) => callsUsed), [1, 2, 3, 4, 5, 6]);
console.log('PASS failed Stage D attempts: all six bounded batch attempts retain provider cost and call counts.');

const server = await readFile(new URL('../../src/server.js', import.meta.url), 'utf8');
const start = server.indexOf('function estimateUsd(');
const end = server.indexOf('\nfunction actualUsd(', start);
assert.ok(start >= 0 && end > start, 'the run guard estimator exists');
const estimator = vm.createContext({ Buffer, mistralInputUsdPerMillion: 0.15, mistralOutputUsdPerMillion: 0.60 });
vm.runInContext(`${server.slice(start, end)}\nglobalThis.estimateUsd = estimateUsd;`, estimator);
const boundedInput = 'x'.repeat(50000);
const oldWorstCalls = [3500, 3500, 3500, 3500, 1200];
const newWorstCalls = [3500, 3500, ...Array(6).fill(STAGE_D_BATCH_MAX_TOKENS), STAGE_E_MAX_TOKENS];
const before = oldWorstCalls.reduce((sum, tokens) => sum + estimator.estimateUsd('', boundedInput, tokens), 0);
const after = newWorstCalls.reduce((sum, tokens) => sum + estimator.estimateUsd('', boundedInput, tokens), 0);
assert.equal(before, 0.018495);
assert.ok(after < 0.03, `worst bounded-retry reservation ${after.toFixed(6)} remains below the per-run money cap`);
const revisedWorstCalls = [
  ...Array(4).fill([STAGE_B_BATCH_INPUT_MAX_BYTES, STAGE_B_MAX_TOKENS / 2]),
  ...Array(6).fill([50000, STAGE_D_BATCH_MAX_TOKENS]),
  [50000, STAGE_E_MAX_TOKENS],
].reduce((sum, [inputBytes, tokens]) => sum + estimator.estimateUsd('', 'x'.repeat(inputBytes), tokens), 0);
assert.equal(Number(revisedWorstCalls.toFixed(6)), 0.029717);
assert.ok(revisedWorstCalls <= 0.03, `11-call estimate ${revisedWorstCalls.toFixed(6)} remains under the unchanged per-run money cap`);
console.log(`PASS run estimator: old flow reserves $${before.toFixed(6)}; revised 11-call Stage B bound reserves $${revisedWorstCalls.toFixed(6)} under $0.030000.`);
