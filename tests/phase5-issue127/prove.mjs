import assert from 'node:assert/strict';
import { runStagedGeneration, STAGE_D_LIMIT } from '../../src/run-pipeline.js';

const articles = Array.from({ length: STAGE_D_LIMIT }, (_, index) => ({
  title: `Clinic forms ${index + 1} intake teams`, geography: 'Jakarta', publishedAt: '2026-11-20',
}));

function candidate(index, invalidPairing = false) {
  return {
    id: `candidate-${index + 1}`, title: `Clinic intake ${index + 1}`,
    whoHasIt: 'Clinic intake teams', statement: 'Clinic intake teams repeat form entry.',
    direction: 'Test one shared review of repeat forms.', deliverable: 'A tested form review',
    lane: 'Interest', geography: 'Jakarta', type: 'Digital', scale: 'work', durability: 3,
    factRefs: ['A', 'B'], pairing: { leadSource: invalidPairing ? 99 : index,
      sources: [invalidPairing ? 99 : index], whoWords: ['clinic'], blockerWords: ['forms'] },
  };
}

const candidates = Array.from({ length: STAGE_D_LIMIT }, (_, index) => candidate(index));

function cardsFor(items) {
  return { cards: items.map(({ id }) => ({ id,
    options: ['strong', 'unusual', 'wild'].map((role) => ({ role, text: `${role} project`,
      differenceLabel: `${role} route`, mechanismTag: `${role} mechanism`, audienceTag: 'clinic teams',
      intent: 'learning', type: 'Digital', scale: 'work', tools: [{ name: 'Forms', relation: 'adjacent', base: 'forms' }] })),
    firstMove: { action: 'Test one form', target: 'one intake team', minutes: 30 },
  })) };
}

async function runCase(stageDFailure, { pairingFailure = false } = {}) {
  const stageBReplies = [
    { candidates: candidates.map((item, index) => pairingFailure && index === 0 ? candidate(index, true) : item) },
    { candidates },
  ];
  let stageBAttempts = 0;
  let stageDAttempts = 0;
  const repairPayloads = [];
  const failures = [];
  const result = await runStagedGeneration({
    profileShare: 50, payload: { sourceCount: articles.length }, articles,
    profile: { facts: ['Founder knows clinics', 'Founder builds tools'] },
    checks: {}, borderline: () => false,
    callModel: async (system, user, options) => {
      assert.ok(options.maxTokens > 0);
      if (system.startsWith('Return JSON only: {candidates:')) {
        stageBAttempts += 1;
        const payload = JSON.parse(user);
        if (payload.repair) repairPayloads.push(payload.repair);
        return { value: stageBReplies.shift(), costUsd: 0.001, usage: { prompt_tokens: 100, completion_tokens: 500 }, finishReason: 'stop' };
      }
      stageDAttempts += 1;
      const payload = JSON.parse(user);
      if (payload.repair) repairPayloads.push(payload.repair);
      if (stageDAttempts === 1 && stageDFailure) return { value: stageDFailure(candidates), costUsd: 0.001, usage: { prompt_tokens: 100, completion_tokens: 100 }, finishReason: 'stop' };
      return { value: cardsFor(payload.candidates), costUsd: 0.001, usage: { prompt_tokens: 100, completion_tokens: 500 }, finishReason: 'stop' };
    },
    writeStageFailure: async (row) => failures.push(row),
  });
  assert.equal(result.stages.B.candidates.length, STAGE_D_LIMIT);
  assert.equal(result.stages.D.cards.length, STAGE_D_LIMIT);
  assert.equal(result.stages.D.attempts, stageDFailure ? 2 : 1);
  assert.equal(result.candidates.length, STAGE_D_LIMIT);
  assert.ok(result.candidates.every((item) => item.candidate.options.length === 3));
  if (stageDFailure) assert.ok(failures.some((row) => row.stage === 'options'));
  if (pairingFailure) {
    assert.equal(stageBAttempts, 2);
    assert.match(repairPayloads[0], /pairing\.leadSource/);
    assert.equal(failures[0].stage, 'candidates');
  }
  return { repairPayloads, failures, stageBAttempts, stageDAttempts };
}

const coverage = await runCase((items) => ({ cards: cardsFor(items).cards.slice(1) }), { pairingFailure: true });
assert.match(coverage.repairPayloads.find((text) => text.includes('candidate coverage')), /candidate-1/);
assert.equal(coverage.failures.length, 2);
console.log('PASS Stage B pairing repair and Stage D coverage repair: 12 candidates, contract-valid result.');

const roles = await runCase((items) => {
  const reply = cardsFor(items);
  reply.cards[0].options[0].role = 'wild';
  return reply;
});
assert.match(roles.repairPayloads[0], /strong, unusual, wild/);
assert.equal(roles.failures[0].errorCode, 'STAGE_D_PARSE_OPTION_ROLES');
console.log('PASS Stage D role repair: 12 candidates, contract-valid result.');

const empty = await runCase(() => ({ cards: [] }));
assert.match(empty.repairPayloads[0], /candidate-1/);
assert.equal(empty.failures[0].errorCode, 'STAGE_D_PARSE_CANDIDATE_COVERAGE');
console.log('PASS empty Stage D reply is rejected and repaired: 12 candidates, contract-valid result.');
