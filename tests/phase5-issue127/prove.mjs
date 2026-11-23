import assert from 'node:assert/strict';
import { runStagedGeneration, STAGE_B_BATCH_INPUT_MAX_BYTES, STAGE_B_MAX_TOKENS, STAGE_D_LIMIT, STAGE_D_BATCH_MAX_TOKENS, STAGE_E_MAX_TOKENS } from '../../src/run-pipeline.js';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const articles = Array.from({ length: STAGE_D_LIMIT }, (_, index) => ({
  title: `Clinic forms ${index + 1} intake teams`, geography: 'Jakarta', publishedAt: '2026-11-20',
}));

function candidate(index, invalidPairing = false, sourceIndex = index) {
  return {
    id: `candidate-${index + 1}`, title: `Clinic intake ${index + 1}`,
    whoHasIt: 'Clinic intake teams', statement: 'Clinic intake teams repeat form entry.',
    direction: 'Test one shared review of repeat forms.', deliverable: 'A tested form review',
    lane: 'Interest', geography: 'Jakarta', type: 'Digital', scale: 'work', durability: 3,
    factRefs: ['A', 'B'], pairing: { leadSource: invalidPairing ? 99 : sourceIndex,
      sources: [invalidPairing ? 99 : sourceIndex], whoWords: ['clinic'], blockerWords: ['forms'] },
  };
}

const candidates = Array.from({ length: 16 }, (_, index) => candidate(index, false, Math.floor(index / 2)));

function cardsFor(items) {
  return { cards: items.map(({ id }) => ({ id,
    options: ['strong', 'unusual', 'wild'].map((role) => ({ role, text: `${role} project`,
      differenceLabel: `${role} route`, mechanismTag: `${role} mechanism`, audienceTag: 'clinic teams',
      intent: 'learning', type: 'Digital', scale: 'work', tools: [{ name: 'Forms', relation: 'adjacent', base: 'forms' }] })),
    firstMove: { action: 'Test one form', target: 'one intake team', minutes: 30 },
  })) };
}

async function runCase(stageDFailure, { pairingFailure = false, missingPairing = false, trailingNullExtra = false } = {}) {
  let stageBAttempts = 0;
  let stageDAttempts = 0;
  const stageDInputCounts = [];
  const repairPayloads = [];
  let stageDSystem = '';
  const failures = [];
  const diagnostics = [];
  const candidateRows = new Map();
  const result = await runStagedGeneration({
    profileShare: 50, payload: { sourceCount: articles.length, stageDInstructions: 'Return exactly three option objects per card. Do not add a fourth object. The only roles are strong, unusual, wild; no unlabelled options.' }, articles,
    profile: { facts: ['Founder knows clinics', 'Founder builds tools'] },
    checks: {}, borderline: () => false,
    writePreStageD: async ({ stageB, scored, scoringDiagnostics }) => {
      diagnostics.push({ stage: 'candidates', candidates: stageB.candidates.length });
      diagnostics.push({ stage: 'scoring', candidates: scoringDiagnostics.candidatesIn });
      scored.forEach((item, candidateIndex) => candidateRows.set(candidateIndex, { scores: item.scores, pairing: item.candidate.pairing }));
    },
    callModel: async (system, user, options) => {
      assert.ok(options.maxTokens > 0);
      if (system.startsWith('Return JSON only: {candidates:')) {
        stageBAttempts += 1;
        const payload = JSON.parse(user);
        if (payload.repair) repairPayloads.push(payload.repair);
        const batchOffset = (stageBAttempts - 1) * 8;
        const batchCandidates = payload.articles.flatMap((_, localIndex) => [0, 1].map((slot) => {
          const index = batchOffset + localIndex * 2 + slot;
          const item = candidate(index, pairingFailure && index === 0, localIndex);
          return missingPairing && [1, 4, 8].includes(index) ? { ...item, pairing: undefined } : item;
        }));
        return { value: { candidates: batchCandidates }, costUsd: 0.001, usage: { prompt_tokens: 100, completion_tokens: 500 }, finishReason: 'stop' };
      }
      stageDAttempts += 1;
      stageDSystem = system;
      const payload = JSON.parse(user);
      stageDInputCounts.push(payload.candidates.length);
      if (payload.repair) repairPayloads.push(payload.repair);
      if (stageDFailure && !payload.repair) return { value: stageDFailure(payload.candidates), costUsd: 0.001, usage: { prompt_tokens: 100, completion_tokens: 100 }, finishReason: 'stop' };
      const reply = cardsFor(payload.candidates);
      if (trailingNullExtra) for (const card of reply.cards) card.options.push({ role: null });
      return { value: reply, costUsd: 0.001, usage: { prompt_tokens: 100, completion_tokens: 500 }, finishReason: 'stop' };
    },
    writeStageFailure: async (row) => failures.push(row),
  });
  const expectedCandidateCount = candidates.length - (pairingFailure ? 1 : missingPairing ? 3 : 0);
  assert.equal(result.stages.B.candidates.length, expectedCandidateCount);
  assert.equal(result.stages.C.length, expectedCandidateCount);
  assert.equal(result.stages.CDiagnostics.candidatesIn, expectedCandidateCount);
  assert.equal(result.stages.CDiagnostics.eligible, expectedCandidateCount);
  assert.deepEqual(result.stages.CDiagnostics.dropCounts, {});
  assert.ok(result.stages.C.every((item) => item.scores.pairing === 1 && item.sendToStageD === true));
  assert.equal(result.stages.D.cards.length, Math.min(STAGE_D_LIMIT, expectedCandidateCount));
  assert.ok(stageDInputCounts.every((count) => count <= 4));
  assert.equal(result.stages.D.attempts, stageDFailure ? 2 : 1);
  assert.equal(result.candidates.length, Math.min(STAGE_D_LIMIT, expectedCandidateCount));
  assert.ok(result.candidates.every((item) => item.candidate.options.length === 3));
  assert.equal(diagnostics.filter((row) => row.stage === 'candidates').length, 1);
  assert.equal(diagnostics.filter((row) => row.stage === 'scoring').length, 1);
  assert.equal(candidateRows.size, expectedCandidateCount);
  if (stageDFailure) assert.ok(failures.some((row) => row.stage === 'options'));
  if (pairingFailure) {
    assert.equal(stageBAttempts, 2);
    assert.equal(failures[0].errorCode, 'STAGE_B_PARSE_INVALID_PAIRING');
  }
  if (missingPairing) {
    assert.equal(stageBAttempts, 2);
    assert.equal(failures[0].errorCode, 'STAGE_B_PARSE_MISSING_PAIRING');
    assert.equal(failures.reduce((sum, row) => sum + (row.dropCounts?.stage_b_parse?.missing_pairing || 0), 0), 3);
  }
  return { repairPayloads, failures, stageBAttempts, stageDAttempts, stageDSystem, result };
}

const coverage = await runCase((items) => ({ cards: cardsFor(items).cards.slice(1) }));
assert.match(coverage.repairPayloads.find((text) => text.includes('candidate coverage')), /candidate-1/);
assert.equal(coverage.failures.length, 3);
console.log('PASS Stage D coverage repair: 16 Stage B candidates score; the top 12 receive options and incomplete batches are repaired.');

const invalidPairing = await runCase(null, { pairingFailure: true });
assert.equal(invalidPairing.failures.length, 1);
console.log('PASS Stage B invalid pairing drops one candidate; the other 15 proceed through scoring and Stage D.');

const missingPairing = await runCase(null, { missingPairing: true });
assert.equal(missingPairing.failures.length, 2, 'one failure row per batch records the three missing pairings');
console.log('PASS Stage B drops three missing pairings by class; the other 13 proceed through scoring and Stage D.');

const roles = await runCase((items) => {
  const reply = cardsFor(items);
  reply.cards[0].options[0].role = 'wild';
  return reply;
});
assert.match(roles.repairPayloads[0], /strong, unusual, wild/);
assert.match(roles.repairPayloads[0], /candidate-1.*wild.*unusual.*wild/);
assert.equal(roles.failures[0].errorCode, 'STAGE_D_PARSE_OPTION_ROLES');
assert.deepEqual(roles.failures[0].dropCounts.option_roles, [{ candidateId: 'candidate-1', receivedRoles: ['wild', 'unusual', 'wild'] }]);
console.log('PASS Stage D role repair: 12 candidates, contract-valid result.');

const mechanisms = await runCase((items) => {
  const reply = cardsFor(items);
  const fourth = reply.cards.find((card) => card.id === 'candidate-4');
  const eighth = reply.cards.find((card) => card.id === 'candidate-8');
  if (fourth) {
    fourth.options[0].mechanismTag = '  Repeat MECHANISM ';
    fourth.options[1].mechanismTag = 'repeat mechanism';
  }
  if (eighth) {
    eighth.options[0].mechanismTag = 'same path';
    eighth.options[2].mechanismTag = ' SAME PATH ';
  }
  return reply;
});
assert.ok(mechanisms.failures.every((row) => row.errorCode === 'STAGE_D_PARSE_OPTION_MECHANISMS'));
assert.deepEqual(mechanisms.failures.map((row) => row.dropCounts.option_mechanisms[0]),
  [{ candidateId: 'candidate-4', repeatedTags: ['repeat mechanism'] }, { candidateId: 'candidate-8', repeatedTags: ['same path'] }]);
assert.ok(mechanisms.repairPayloads.some((repair) => /candidate-4.*repeat mechanism/.test(repair)));
assert.ok(mechanisms.repairPayloads.some((repair) => /candidate-8.*same path/.test(repair)));
assert.equal(mechanisms.result.stages.D.attempts, 2);
assert.equal(mechanisms.result.stages.D.cards.length, STAGE_D_LIMIT);
console.log('PASS Stage D mechanism repair: attempt 1 records the card and repeated normalized tag; corrected attempt 2 completes.');

const nullExtra = await runCase(null, { trailingNullExtra: true });
assert.equal(nullExtra.stageDAttempts, 3);
assert.equal(nullExtra.result.stages.D.attempts, 1);
assert.equal(nullExtra.result.stages.D.dropCounts.stripped_null_role_extra, STAGE_D_LIMIT);
assert.ok(nullExtra.result.candidates.every((item) => item.candidate.options.map((option) => option.role).join(',') === 'strong,unusual,wild'));
assert.match(nullExtra.stageDSystem, /Return exactly three option objects per card\. Do not add a fourth object\. The only roles are strong, unusual, wild; no unlabelled options\./);
console.log('PASS trailing null-role fourth option: stripped on first attempt, counted, and prompt contract captured.');

for (const [label, mutate] of [
  ['real-role fourth option', (options) => options.push({ ...options[2], role: 'other' })],
  ['non-trailing null role', (options) => { options[1].role = null; options.push({ role: 'wild' }); }],
  ['two extra options', (options) => { options.push({ role: null }, { role: null }); }],
]) {
  const invalid = await runCase((items) => {
    const reply = cardsFor(items);
    mutate(reply.cards[0].options);
    return reply;
  });
  assert.equal(invalid.failures[0].cause, 'option_roles', label);
}
console.log('PASS genuine role and count errors remain fatal: non-null fourth, non-trailing null, and two extras.');


const exhaustedDiagnostics = [];
const exhaustedCandidateRows = new Map();
const exhaustedFailures = [];
let exhaustedAttempts = 0;
let exhaustedStageBBatches = 0;
await assert.rejects(runStagedGeneration({
  profileShare: 50, payload: { sourceCount: articles.length }, articles,
  profile: { facts: ['Founder knows clinics', 'Founder builds tools'] }, checks: {}, borderline: () => false,
  writePreStageD: async ({ stageB, scored, scoringDiagnostics }) => {
    exhaustedDiagnostics.push({ stage: 'candidates', candidates: stageB.candidates.length });
    exhaustedDiagnostics.push({ stage: 'scoring', candidates: scoringDiagnostics.candidatesIn });
    scored.forEach((item, candidateIndex) => exhaustedCandidateRows.set(candidateIndex, item.scores));
  },
  callModel: async (system, user) => {
    if (system.startsWith('Return JSON only: {candidates:')) {
      const request = JSON.parse(user);
      const offset = exhaustedStageBBatches++ * 8;
      return { value: { candidates: request.articles.flatMap((_, localIndex) => [0, 1].map((slot) => candidate(offset + localIndex * 2 + slot, false, localIndex))) } };
    }
    exhaustedAttempts += 1;
    const reply = cardsFor(JSON.parse(user).candidates);
    reply.cards[0].options[0].role = 'wild';
    return { value: reply };
  },
  writeStageFailure: async (row) => exhaustedFailures.push(row),
}), (error) => error.code === 'STAGE_D_PARSE_EXHAUSTED');
assert.equal(exhaustedAttempts, 6);
assert.equal(exhaustedDiagnostics.filter((row) => row.stage === 'candidates').length, 1);
assert.equal(exhaustedDiagnostics.filter((row) => row.stage === 'scoring').length, 1);
assert.equal(exhaustedCandidateRows.size, candidates.length);
assert.equal(exhaustedFailures.length, 6);
assert.deepEqual(exhaustedFailures[1].dropCounts.option_roles, [{ candidateId: 'candidate-1', receivedRoles: ['wild', 'unusual', 'wild'] }]);
console.log('PASS persistent Stage D role failure: exhaustion keeps candidates, scoring, per-candidate rows, and role detail.');

const empty = await runCase(() => ({ cards: [] }));
assert.match(empty.repairPayloads[0], /candidate-1/);
assert.equal(empty.failures[0].errorCode, 'STAGE_D_PARSE_CANDIDATE_COVERAGE');
console.log('PASS empty Stage D reply is rejected and repaired: 12 candidates, contract-valid result.');

const unmatchedCandidates = candidates.map((item) => ({ ...item, pairing: { ...item.pairing,
  whoWords: ['not-in-any-source'], blockerWords: ['also-not-in-any-source'] } }));
let unmatchedStageDInput = null;
let unmatchedBatchCalls = 0;
const unmatched = await runStagedGeneration({
  profileShare: 50, payload: { sourceCount: articles.length }, articles,
  profile: { facts: ['Founder knows clinics', 'Founder builds tools'] },
  checks: {}, borderline: () => false,
  callModel: async (system, user) => {
    if (system.startsWith('Return JSON only: {candidates:')) {
      const request = JSON.parse(user);
      const offset = unmatchedBatchCalls++ * 8;
      return { value: { candidates: request.articles.flatMap((_, localIndex) => [0, 1].map((slot) => {
        const item = unmatchedCandidates[offset + localIndex * 2 + slot];
        return { ...item, pairing: { ...item.pairing, leadSource: localIndex, sources: [localIndex] } };
      })) } };
    }
    unmatchedStageDInput = JSON.parse(user).candidates.length;
    return { value: { cards: [] } };
  },
  writeStageFailure: async () => assert.fail('valid empty coverage for zero eligible candidates must not record a parse failure'),
});
assert.equal(unmatched.stages.CDiagnostics.candidatesIn, candidates.length);
assert.equal(unmatched.stages.CDiagnostics.eligible, 0);
assert.equal(unmatched.stages.CDiagnostics.dropCounts.scoring_ineligible, candidates.length);
assert.equal(unmatched.stages.CDiagnostics.dropCounts.no_pairing_source_match, candidates.length);
assert.equal(unmatchedStageDInput, null, 'no Stage D call is made when no candidate is eligible');
console.log('PASS scoring exclusion diagnostics: 16 candidates in, zero eligible, named source-match drops.');

const reusedLeadCandidates = candidates.map((item) => ({ ...item, pairing: { ...item.pairing, leadSource: 0, sources: [0] } }));
let reusedLeadBatchCalls = 0;
const reusedLead = await runStagedGeneration({
  profileShare: 50, payload: {}, articles, profile: { facts: ['Founder knows clinics'] }, checks: {}, borderline: () => false,
  callModel: async (system, user) => {
    if (!system.startsWith('Return JSON only: {candidates:')) return { value: cardsFor(JSON.parse(user).candidates) };
    const request = JSON.parse(user);
    const offset = reusedLeadBatchCalls++ * 8;
    return { value: { candidates: request.articles.flatMap((_, localIndex) => [0, 1].map((slot) => {
      const item = reusedLeadCandidates[offset + localIndex * 2 + slot];
      return { ...item, pairing: { ...item.pairing, leadSource: 0, sources: [0] } };
    })) } };
  },
  writeStageFailure: async () => assert.fail('valid Stage D fixture must not record a parse failure'),
});
assert.equal(reusedLead.stages.CDiagnostics.dropCounts.lead_reuse_pairing_removed, candidates.length - 4);
assert.equal(reusedLead.stages.CDiagnostics.dropCounts.missing_pairing, undefined);
const reusedLeadIneligible = reusedLead.stages.C.filter((item) => item.sendToStageD === false);
assert.equal(reusedLeadIneligible.length, candidates.length - 4);
assert.ok(reusedLeadIneligible.every((item) => item.candidate.pairing === null && item.scores.pairing === 0));
console.log('PASS lead reuse removals use their own count and remain ineligible.');

const server = await readFile(new URL('../../src/server.js', import.meta.url), 'utf8');
const estimatorStart = server.indexOf('function estimateUsd(');
const estimatorEnd = server.indexOf('\nfunction actualUsd(', estimatorStart);
assert.ok(estimatorStart >= 0 && estimatorEnd > estimatorStart, 'the run guard estimator exists');
const estimator = vm.createContext({ Buffer, mistralInputUsdPerMillion: 0.15, mistralOutputUsdPerMillion: 0.60 });
vm.runInContext(`${server.slice(estimatorStart, estimatorEnd)}\nglobalThis.estimateUsd = estimateUsd;`, estimator);
const reservation = (stageDTokens) => [
  ...Array(2).fill([STAGE_B_BATCH_INPUT_MAX_BYTES, STAGE_B_MAX_TOKENS]),
  ...Array(6).fill([50000, stageDTokens]),
  [50000, STAGE_E_MAX_TOKENS],
].reduce((sum, [inputBytes, tokens]) => sum + estimator.estimateUsd('', 'x'.repeat(inputBytes), tokens), 0);
assert.equal(Number(reservation(STAGE_D_BATCH_MAX_TOKENS).toFixed(6)), 0.027839);
assert.ok(reservation(STAGE_D_BATCH_MAX_TOKENS) <= 0.03, 'all 11 bounded calls fit the unchanged per-run money cap');
console.log(`PASS Stage D retry ceiling: with Stage B's 25KB bound, 9 calls reserve $${reservation(STAGE_D_BATCH_MAX_TOKENS).toFixed(6)} under the $0.030000 guard.`);
