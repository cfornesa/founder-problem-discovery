import assert from 'node:assert/strict';
import { generateProblems } from '../src/run-pipeline.js';

const articles = [{ link: 'https://example.test/article' }];
const cards = Array.from({ length: 4 }, (_, i) => ({
  title: `Problem ${i}`, whoHasIt: 'Staff', statement: 'A problem',
  direction: 'Map it', deliverable: 'A map',
  firstMove: { action: 'Ask', target: 'staff', minutes: 20 },
  pairing: { lead: 0, sources: [0] }, factRefs: [],
  type: 'Digital', scale: 'work', durability: 3,
  options: ['strong', 'unusual', 'wild'].map((role) => ({ role, text: role })),
}));
const valid = { value: { problems: cards }, costUsd: 0.001 };
const providerError = () => Object.assign(new Error('Provider failed'), { code: 'PROVIDER_HTTP_ERROR' });
const timeout = () => Object.assign(new Error('Timed out'), { name: 'TimeoutError' });

function fixture(steps, providerRetries = 1) {
  const calls = [];
  const rows = [];
  const run = () => generateProblems({
    payload: { topic: 'clinics' }, articles, providerRetries,
    async callModel(...args) {
      calls.push(args);
      const step = steps[calls.length - 1];
      assert.ok(step, 'Unexpected call');
      if (step instanceof Error) throw step;
      return step;
    },
    async writeAttempt(row) { rows.push(row); },
  });
  return { calls, rows, run };
}

for (const [name, error] of [['P1', providerError()], ['P4', timeout()]]) {
  const { calls, rows, run } = fixture([error, valid]);
  const result = await run();
  assert.equal(result.problems.length, 4);
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0], calls[1]);
  assert.deepEqual(rows.map((row) => row.outcome), ['provider_error', 'generation_passed']);
  assert.equal(rows[0].errorClass, error.name);
  console.log(`${name} EXERCISED`);
}

{
  const last = providerError();
  const { calls, rows, run } = fixture([providerError(), last]);
  await assert.rejects(run, (error) => error === last);
  assert.equal(calls.length, 2);
  assert.deepEqual(rows.map((row) => row.outcome), ['provider_error', 'provider_error']);
  console.log('P2 EXERCISED');
}
{
  const error = providerError();
  const { calls, rows, run } = fixture([error], 0);
  await assert.rejects(run, (actual) => actual === error);
  assert.equal(calls.length, 1);
  assert.deepEqual(rows.map((row) => row.outcome), ['provider_error']);
  console.log('P3 EXERCISED');
}
{
  let modelCalls = 0;
  let requests = 0;
  const rows = [];
  const refusal = Object.assign(new Error('Budget exhausted'), { code: 'RUN_CALL_BUDGET' });
  await assert.rejects(() => generateProblems({
    payload: {}, articles, providerRetries: 1,
    async callModel() {
      requests++;
      if (modelCalls >= 2) throw refusal;
      modelCalls++;
      if (modelCalls === 1) throw providerError();
      return { value: { problems: [] } };
    },
    async writeAttempt(row) { rows.push(row); },
  }), (error) => error === refusal);
  assert.equal(modelCalls, 2);
  assert.equal(requests, 3);
  assert.deepEqual(rows.map((row) => row.outcome), ['provider_error', 'generation_retry', 'provider_error']);
  assert.equal(rows[2].errorCode, 'RUN_CALL_BUDGET');
  console.log('P5 EXERCISED');
}
