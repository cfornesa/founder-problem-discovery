import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import {
  generateStageBCandidates, parseStageBReply, runStagedGeneration,
  STAGE_B_BATCH_INPUT_MAX_BYTES, STAGE_B_BATCH_MAX_ARTICLES, STAGE_B_MAX_TOKENS, stageBPrompt, STAGE_D_BATCH_MAX_TOKENS, STAGE_E_MAX_TOKENS,
} from '../../src/run-pipeline.js';

const articles = Array.from({ length: 8 }, (_, index) => ({
  title: `Clinic forms source ${index + 1} intake teams`, geography: 'Apia', date: '2026-11-20',
}));

function candidate(id, sourceIndex = 0, overrides = {}) {
  return {
    id, title: `Clinic intake problem ${id}`, whoHasIt: 'Clinic intake teams',
    statement: 'Clinic intake teams repeat form entry across separate records.',
    direction: 'Test one shared review of repeat forms.', deliverable: 'A tested form review',
    lane: 'Interest', geography: 'Apia', type: 'Digital', scale: 'work', durability: 3,
    factRefs: ['A', 'B'], pairing: { leadSource: sourceIndex, sources: [sourceIndex], whoWords: ['Clinic'], blockerWords: ['forms'] },
    ...overrides,
  };
}

const outputAtArticles = (count) => Buffer.byteLength(JSON.stringify({
  candidates: Array.from({ length: count }, (_, index) => candidate(`measure-${index}`, index)),
}));
assert.equal(STAGE_B_BATCH_MAX_ARTICLES, 4);
assert.ok(Math.ceil(outputAtArticles(4) / 4) < STAGE_B_MAX_TOKENS);
console.log(`Stage B fixture sizing: ${Buffer.byteLength(JSON.stringify(candidate('measure-0')))} JSON bytes/candidate; production sizing is modeled at 437 output tokens per candidate, so four candidates target about 1,748 tokens within the 3,500-token limit.`);

const cardsFor = (items) => ({ cards: items.map(({ id }) => ({ id,
  options: ['strong', 'unusual', 'wild'].map((role) => ({ role, text: `${role} project`,
    differenceLabel: `${role} route`, mechanismTag: `${role} mechanism`, audienceTag: 'clinic teams',
    intent: 'learning', type: 'Digital', scale: 'work', tools: [{ name: 'Forms', relation: 'adjacent', base: 'forms' }] })),
  firstMove: { action: 'Test one form', target: 'one intake team', minutes: 30 },
})) });

// B1: byte-sized article batches isolate malformed candidates and reach scoring.
const largeArticles = Array.from({ length: 8 }, (_, index) => ({
  title: `Clinic forms Source ${index} ${'x'.repeat(1400)}`, geography: 'Apia', date: '2026-11-20', publisher: 'Fixture',
}));
const payload = { profile: 'p'.repeat(15000), articles: largeArticles.map((item, index) => ({ ...item, index })), stageDInstructions: 'unused by Stage B' };
const parseDrops = [];
let stageBBatches = 0;
let reachedScoring = false;
const b1 = await runStagedGeneration({
  profileShare: 50, payload, articles: largeArticles,
  profile: { facts: ['Founder works with clinics', 'Founder builds tools'] }, checks: {}, borderline: () => false,
  writePreStageD: async ({ stageB, scoringDiagnostics }) => {
    reachedScoring = true;
    assert.ok(scoringDiagnostics.candidatesIn >= 4);
    assert.deepEqual(stageB.dropCounts.stage_b_parse, { missing_pairing: 1, invalid_candidate_shape: 1 });
  },
  callModel: async (system, user, options) => {
    const request = JSON.parse(user);
    if (system.startsWith('Return JSON only: {candidates:')) {
      assert.ok(Buffer.byteLength(system + user, 'utf8') <= STAGE_B_BATCH_INPUT_MAX_BYTES, 'every Stage B call stays within 25,000 bytes');
      stageBBatches += 1;
      const first = request.articles[0].title.startsWith('Clinic forms Source 0 ');
      const items = request.articles.map((article, index) => candidate(`b${stageBBatches}-${index}`, index));
      if (first) {
        items[0] = { ...items[0], pairing: undefined };
        items[1] = { ...items[1], type: 'Invalid' };
      }
      assert.equal(options.maxTokens, STAGE_B_MAX_TOKENS);
      return { value: { candidates: items }, costUsd: 0.001, usage: { prompt_tokens: 100, completion_tokens: 300 }, replyChars: 1000 };
    }
    return { value: cardsFor(request.candidates), costUsd: 0.001, usage: { prompt_tokens: 100, completion_tokens: 300 } };
  },
  writeStageFailure: async (row) => parseDrops.push(row),
});
assert.equal(stageBBatches, 2);
assert.equal(reachedScoring, true);
assert.equal(b1.stages.B.candidates.length, 6);
assert.equal(b1.stages.CDiagnostics.candidatesIn, 6);
assert.deepEqual(parseDrops.map((row) => row.errorCode).sort(), ['STAGE_B_PARSE_INVALID_CANDIDATE_SHAPE', 'STAGE_B_PARSE_MISSING_PAIRING']);
console.log('B1 EXERCISED: missing-pairing and invalid-shape candidates drop by class; six valid candidates from two article batches reach scoring.');

// B2: each batch fails both bounded parse attempts; no scoring or save path runs.
let b2Calls = 0;
let b2Scored = false;
const b2Rows = [];
await assert.rejects(runStagedGeneration({
  profileShare: 50, payload, articles: largeArticles, profile: { facts: ['A', 'B'] }, checks: {},
  writePreStageD: async () => { b2Scored = true; },
  callModel: async (system, user) => {
    assert.ok(Buffer.byteLength(system + user, 'utf8') <= STAGE_B_BATCH_INPUT_MAX_BYTES);
    if (system.startsWith('Return JSON only: {candidates:')) {
      b2Calls += 1;
      return { value: { wrong: [] }, costUsd: 0.001 };
    }
    assert.fail('Stage D must not run after Stage B exhaustion');
  },
  writeStageFailure: async (row) => b2Rows.push(row),
}), (error) => error.code === 'STAGE_B_PARSE_EXHAUSTED' && error.valid === 0 && error.candidates >= 4);
assert.equal(b2Calls, 2);
assert.equal(b2Scored, false);
assert.equal(b2Rows.length, 2);
console.log('B2 EXERCISED: both batches exhaust two attempts; Stage B reports STAGE_B_PARSE_EXHAUSTED before scoring or save.');

// B3: a valid single-batch fixture is byte-for-byte equivalent to the current parser output.
const smallArticles = articles.slice(0, 4);
const smallCandidates = smallArticles.map((_, index) => candidate(`same-${index}`, index));
const expected = parseStageBReply({ candidates: smallCandidates }, smallArticles);
const b3 = await generateStageBCandidates({
  profileShare: 50, payload: { articles: smallArticles.map((item, index) => ({ ...item, index })) }, articles: smallArticles,
  callModel: async (system, user, options) => {
    assert.ok(Buffer.byteLength(system + user, 'utf8') <= STAGE_B_BATCH_INPUT_MAX_BYTES);
    assert.equal(options.maxTokens, STAGE_B_MAX_TOKENS);
    return { value: { candidates: smallCandidates }, costUsd: 0.001 };
  },
  writeStageFailure: async () => assert.fail('valid Stage B fixture must not record drops'),
});
assert.deepEqual(b3.candidates, expected);
assert.deepEqual(b3.dropCounts, {});
console.log('B3 EXERCISED: valid Stage B fixture returns the same candidate objects as parseStageBReply, with zero drops.');

// Two batches stay within the new two-call limit.
const productionShapedArticles = Array.from({ length: 8 }, (_, index) => ({
  title: `Clinic forms Source ${index} ${'x'.repeat(2600)}`, geography: 'Apia', date: '2026-11-20', publisher: 'Fixture',
}));
const oldBalancedBatchBytes = Buffer.byteLength(stageBPrompt(50) + JSON.stringify({
  profile: 'p'.repeat(14000), articles: productionShapedArticles.slice(0, 4).map((article, index) => ({ ...article, index })),
}), 'utf8');
let p1Calls = 0;
const p1 = await generateStageBCandidates({
  profileShare: 50,
  payload: { profile: 'p'.repeat(14000), articles: productionShapedArticles },
  articles: productionShapedArticles,
  callModel: async (system, user, options) => {
    assert.ok(Buffer.byteLength(system + user, 'utf8') <= STAGE_B_BATCH_INPUT_MAX_BYTES);
    assert.equal(options.maxTokens, STAGE_B_MAX_TOKENS);
    p1Calls += 1;
    const request = JSON.parse(user);
    return { value: { candidates: request.articles.map((article, index) => candidate(`p1-${p1Calls}-${index}`, index)) }, costUsd: 0.001 };
  },
  writeStageFailure: async () => assert.fail('valid split fixture must not record parse drops'),
});
assert.equal(p1Calls, 2);
assert.equal(p1.batches, 2);
assert.equal(p1.candidates.length, 6);
console.log('TWO CALL BOUND PASS: the pool trims to two batches under the unchanged 25,000-byte request bound.');

// A truncated second batch records a shortfall and keeps the first batch's candidates.
let lengthCalls = 0;
const lengthRows = [];
const lengthArticles = articles;
const lengthProof = await generateStageBCandidates({
  profileShare: 50, payload: { articles: lengthArticles }, articles: lengthArticles,
  callModel: async (_system, user, options) => {
    assert.equal(options.maxTokens, STAGE_B_MAX_TOKENS);
    lengthCalls += 1;
    if (lengthCalls === 2) throw Object.assign(new SyntaxError('Unexpected end of JSON input'), {
      code: 'MODEL_CONTENT_JSON_PARSE', finishReason: 'length', completionTokens: options.maxTokens, replyChars: 6619, costUsd: 0.001,
    });
    const request = JSON.parse(user);
    return { value: { candidates: request.articles.map((_, index) => candidate(`length-${lengthCalls}-${index}`, index)) }, finishReason: 'stop', completionTokens: 300, replyChars: 1000, costUsd: 0.001 };
  },
  writeStageFailure: async (row) => lengthRows.push(row),
});
assert.equal(lengthCalls, 2);
assert.equal(lengthProof.candidates.length, 4);
assert.equal(lengthRows.at(-1).finishReason, 'length');
assert.equal(lengthRows.at(-1).outcome, 'invalid_json');
assert.equal(lengthProof.batches, 2);
console.log('SHORTFALL PASS: a length cut cannot split within the two-call limit; the shortfall is recorded and four candidates already won remain.');

// P2 production-shaped translated-place pool: all call outcomes and output sizes are visible.
const translatedPool = Array.from({ length: 8 }, (_, index) => ({
  title: `Clinic forms source ${index + 1} intake teams`, geography: ['Apia', 'Suva', 'Nukuʻalofa', 'Port Vila'][index % 4], date: '2026-11-20',
}));
let productionCalls = 0;
const productionCallEvidence = [];
const productionPool = await generateStageBCandidates({
  profileShare: 50, payload: { articles: translatedPool }, articles: translatedPool,
  callModel: async (_system, user) => {
    productionCalls += 1;
    const request = JSON.parse(user);
    if (productionCalls === 1) {
      productionCallEvidence.push({ finishReason: 'length', outputBytes: 1750 });
      return { value: null, finishReason: 'length', completionTokens: 1750, replyChars: 1750, costUsd: 0.001 };
    }
    const reply = { candidates: request.articles.map((_, index) => candidate(`translated-${productionCalls}-${index}`, index)) };
    const outputBytes = Buffer.byteLength(JSON.stringify(reply));
    productionCallEvidence.push({ finishReason: 'stop', outputBytes });
    return { value: reply, finishReason: 'stop', completionTokens: Math.ceil(outputBytes / 4), replyChars: outputBytes, costUsd: 0.001 };
  },
  writeStageFailure: async () => {},
});
assert.equal(productionCalls, 2);
assert.equal(productionPool.candidates.length, 4);
assert.deepEqual(productionCallEvidence.map((item) => item.finishReason), ['length', 'stop']);
console.log(`P2 EXERCISED: translated-place pool completes in ${productionCalls} calls; output evidence ${JSON.stringify(productionCallEvidence)}.`);

// Option A: cap an 80-article pool and model production-sized output per candidate.
const eightyArticles = Array.from({ length: 80 }, (_, index) => ({
  title: `Clinic forms source ${index + 1} intake teams`, geography: 'Apia', date: '2026-11-20',
}));
let capCalls = 0;
const capRows = [];
const capped = await generateStageBCandidates({
  profileShare: 50, payload: { articles: eightyArticles }, articles: eightyArticles,
  callModel: async (_system, user, options) => {
    capCalls += 1;
    assert.equal(options.maxTokens, STAGE_B_MAX_TOKENS);
    const request = JSON.parse(user);
    const reply = { candidates: request.articles.map((_, index) => candidate(`cap-${capCalls}-${index}`, index, {
      statement: `Clinic intake teams repeat form entry. ${'x'.repeat(1280)}`,
    })) };
    const bytes = Buffer.byteLength(JSON.stringify(reply));
    assert.ok(Math.abs(bytes / 4 / request.articles.length - 437) < 20, `fixture models about 437 tokens/candidate (got ${bytes / 4 / request.articles.length})`);
    return { value: reply, finishReason: 'stop', completionTokens: Math.ceil(bytes / 4), costUsd: 0.001 };
  },
  writeStageFailure: async (row) => capRows.push(row),
});
assert.equal(capCalls, 2);
assert.equal(capped.candidates.length, 8);
assert.equal(capped.dropCounts.stage_b_input_bound.stage_b_top_8_article_cap, 72);
console.log('OPTION A EXERCISED: 80 articles capped to 8 in two batches of four; diagnostics report 72 dropped with stage_b_top_8_article_cap; 8 candidates complete at production-sized output (about 437 tokens each).');

// Four pending batches: the first cut splits in its slot and drops the lowest pending batch.
let fourBatchCalls = 0;
const fourBatchRows = [];
const fourBatchArticles = eightyArticles.slice(0, 16);
const fourBatchProof = await generateStageBCandidates({
  profileShare: 50, payload: { articles: fourBatchArticles }, articles: fourBatchArticles,
  callModel: async (_system, user) => {
    fourBatchCalls += 1;
    if (fourBatchCalls === 1) return { value: null, finishReason: 'length', completionTokens: 1750, costUsd: 0.001 };
    const request = JSON.parse(user);
    return { value: { candidates: request.articles.map((_, index) => candidate(`four-${fourBatchCalls}-${index}`, index)) }, finishReason: 'stop', costUsd: 0.001 };
  },
  writeStageFailure: async (row) => fourBatchRows.push(row),
});
assert.equal(fourBatchCalls, 2);
assert.ok(fourBatchProof.candidates.length >= 4);
assert.ok(fourBatchRows.some((row) => row.finishReason === 'length' && row.outcome === 'invalid_json'));
assert.ok(fourBatchProof.candidates.length >= 4, 'the second batch candidates survive a first-batch length shortfall');
console.log('SHORTFALL EXERCISED: a length cut cannot split within the two-call limit; the shortfall is recorded and candidates from the remaining batch survive.');

// P2: discard the lowest-ranked tail until the pool fits the four reserved calls.
const oversizedArticles = Array.from({ length: 36 }, (_, index) => ({
  title: `Clinic forms Source ${index} ${'x'.repeat(1800)}`, geography: 'Apia', date: '2026-11-20', publisher: 'Fixture',
}));
let p2Calls = 0;
let p2Diagnostics = null;
const p2 = await runStagedGeneration({
  profileShare: 50,
  payload: { profile: 'p'.repeat(14000), articles: oversizedArticles },
  articles: oversizedArticles,
  profile: { facts: ['Founder works with clinics', 'Founder builds tools'] }, checks: {}, borderline: () => false,
  writePreStageD: async ({ stageB }) => { p2Diagnostics = stageB.dropCounts; },
  callModel: async (system, user, options) => {
    const request = JSON.parse(user);
    if (system.startsWith('Return JSON only: {candidates:')) {
      assert.ok(Buffer.byteLength(system + user, 'utf8') <= STAGE_B_BATCH_INPUT_MAX_BYTES);
      assert.equal(options.maxTokens, STAGE_B_MAX_TOKENS);
      p2Calls += 1;
      return { value: { candidates: request.articles.map((article, index) => candidate(`p2-${p2Calls}-${index}`, index)) }, costUsd: 0.001 };
    }
    return { value: cardsFor(request.candidates), costUsd: 0.001 };
  },
  writeStageFailure: async (row) => assert.fail(`P2 must not fail: ${row.errorCode}`),
});
assert.equal(p2Calls, 2);
assert.ok(p2.stages.B.candidates.length >= 4);
const p2DropCount = p2Diagnostics?.stage_b_input_bound?.stage_b_top_8_article_cap;
assert.ok(p2DropCount > 0);
assert.equal(p2DropCount, oversizedArticles.length - 8);
assert.equal(p2.stages.B.dropCounts.stage_b_input_bound.stage_b_top_8_article_cap, p2DropCount);
console.log(`P2 EXERCISED: two calls retain at least four candidates; candidates-stage diagnostics record ${p2DropCount} cap drops with stage_b_top_8_article_cap; no STAGE_B_INPUT_BOUND failure occurs.`);

// Revised worst-case reservation: two Stage B calls;
// six Stage D calls and one Stage E call. Stage D/E keep the existing 50,000-byte bound.
const server = await readFile(new URL('../../src/server.js', import.meta.url), 'utf8');
assert.match(server, /const perRunCallBudget = 11;/);
assert.match(server, /const perRunMoneyBudget = 0\.03;/);
const start = server.indexOf('function estimateUsd(');
const end = server.indexOf('\nfunction actualUsd(', start);
assert.ok(start >= 0 && end > start);
const estimator = vm.createContext({ Buffer, mistralInputUsdPerMillion: 0.15, mistralOutputUsdPerMillion: 0.60 });
vm.runInContext(`${server.slice(start, end)}\nglobalThis.estimateUsd = estimateUsd;`, estimator);
const reservations = [
  ...Array(2).fill([STAGE_B_BATCH_INPUT_MAX_BYTES, STAGE_B_MAX_TOKENS]),
  ...Array(6).fill([50000, STAGE_D_BATCH_MAX_TOKENS]),
  [50000, STAGE_E_MAX_TOKENS],
].map(([inputBytes, outputTokens]) => estimator.estimateUsd('', 'x'.repeat(inputBytes), outputTokens));
const worstCase = Number(reservations.reduce((sum, item) => sum + item, 0).toFixed(6));
assert.equal(reservations.length, 9);
assert.equal(worstCase, 0.027839);
assert.ok(worstCase <= 0.03);
console.log(`P3 COST PASS: 9 calls reserve $${worstCase.toFixed(6)} under the unchanged $0.030000 cap (two 25KB Stage B inputs; six existing 50KB Stage D inputs; one existing 50KB Stage E input).`);
