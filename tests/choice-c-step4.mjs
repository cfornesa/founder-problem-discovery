import assert from 'node:assert/strict';
import { generateProblems } from '../src/run-pipeline.js';

const articles = [{ title: 'Clinic article', link: 'https://example.test/clinic' }];
const candidates = Array.from({ length: 8 }, (_, index) => ({
  title: `Clinic forms ${index}`, whoHasIt: 'Clinic staff', statement: 'Staff repeat forms.',
  direction: 'Map repeated fields.', deliverable: 'A tested form map',
  firstMove: { action: 'Ask', target: 'three staff', minutes: 30 },
  geography: 'Sample City', pairing: { lead: 0, sources: [0] }, factRefs: ['A'],
  type: 'Digital', scale: 'work', durability: 3,
  options: ['strong', 'unusual', 'wild'].map((role) => ({ role, text: `${role} form test` })),
}));

async function prove(name, first, count, repair) {
  const calls = [];
  const result = await generateProblems({
    payload: {}, articles,
    async callModel(system, user) {
      calls.push({ system, payload: JSON.parse(user) });
      if (calls.length === 1) {
        if (first instanceof Error) throw first;
        return first;
      }
      return { value: { problems: candidates }, finishReason: 'stop' };
    },
  });
  assert.equal(calls.length, 2);
  assert.equal(result.problems.length, 8);
  assert.equal(result.attempts, 2);
  assert.match(calls[1].system, new RegExp(`about ${count} complete problems`));
  assert.match(calls[1].payload.repair, new RegExp(`full fresh set of ${count} complete problems`));
  assert.match(calls[1].payload.repair, repair);
  if (count === 12) assert.doesNotMatch(calls[1].payload.repair, /cut off/);
  else assert.doesNotMatch(calls[1].payload.repair, /Failed field classes/);
  console.log(`${name} PASS`);
}

function parseError(finishReason) {
  return Object.assign(new Error('Invalid JSON'), { code: 'MODEL_CONTENT_JSON_PARSE', finishReason });
}

await prove('P1', parseError('length'), 8, /was cut off by the output limit/);
await prove('P2', parseError('stop'), 12, /Failed field classes: invalid_json/);
await prove('P3', { value: { problems: [] }, finishReason: 'length' }, 8, /was cut off by the output limit/);
await prove('P4', { value: { problems: [...candidates.slice(0, 3), { title: 'Incomplete' }] }, finishReason: 'stop' },
  12, /Failed field classes: problem, direction, deliverable, firstMove, pairing, options, type, scale, durability/);
