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
assert.ok(Math.ceil(outputAtArticles(4) / 4) < STAGE_B_MAX_TOKENS / 2);
console.log(`Stage B fixture sizing: ${Buffer.byteLength(JSON.stringify(candidate('measure-0')))} JSON bytes/candidate; production sizing is modeled at 437 output tokens per candidate, so four candidates target about 1,748 tokens within the 1,750-token limit.`);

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
      assert.equal(options.maxTokens, STAGE_B_MAX_TOKENS / 2);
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
assert.equal(b2Calls, 4);
assert.equal(b2Scored, false);
assert.equal(b2Rows.length, 4);
console.log('B2 EXERCISED: both batches exhaust two attempts; Stage B reports STAGE_B_PARSE_EXHAUSTED before scoring or save.');

// B3: a valid single-batch fixture is byte-for-byte equivalent to the current parser output.
const smallArticles = articles.slice(0, 4);
const smallCandidates = smallArticles.map((_, index) => candidate(`same-${index}`, index));
const expected = parseStageBReply({ candidates: smallCandidates }, smallArticles);
const b3 = await generateStageBCandidates({
  profileShare: 50, payload: { articles: smallArticles.map((item, index) => ({ ...item, index })) }, articles: smallArticles,
  callModel: async (system, user, options) => {
    assert.ok(Buffer.byteLength(system + user, 'utf8') <= STAGE_B_BATCH_INPUT_MAX_BYTES);
    assert.equal(options.maxTokens, STAGE_B_MAX_TOKENS / 2);
    return { value: { candidates: smallCandidates }, costUsd: 0.001 };
  },
  writeStageFailure: async () => assert.fail('valid Stage B fixture must not record drops'),
});
assert.deepEqual(b3.candidates, expected.map((item) => ({ ...item, sourceIndex: item.pairing.leadSource })));
assert.deepEqual(b3.dropCounts, {});
console.log('B3 EXERCISED: valid Stage B fixture returns canonical sourceIndex values with zero drops.');

// P2: old-shape replies gain a full-pool sourceIndex after the second-batch offset.
const offsetArticles = Array.from({ length: 8 }, (_, index) => ({
  title: `Houston clinic source ${index + 1}`, geography: 'Houston', date: '2026-11-20',
}));
const offsetReplyCandidates = [];
const offsetProof = await generateStageBCandidates({
  profileShare: 50,
  payload: { articles: offsetArticles },
  articles: offsetArticles,
  callModel: async (_system, user) => {
    const request = JSON.parse(user);
    const items = request.articles.map((_, index) => candidate(`offset-${offsetReplyCandidates.length + index}`, index));
    offsetReplyCandidates.push(...items);
    return { value: { candidates: items }, costUsd: 0.001 };
  },
  writeStageFailure: async () => assert.fail('offset fixture must not record parse drops'),
});
assert.equal(offsetProof.candidates.length, 8);
const secondBatchCandidate = offsetProof.candidates.find((item) => item.id === 'offset-4');
assert.equal(secondBatchCandidate.sourceIndex, 4);
assert.equal(offsetArticles[secondBatchCandidate.sourceIndex].title, 'Houston clinic source 5');
assert.equal(secondBatchCandidate.pairing.leadSource, secondBatchCandidate.sourceIndex);
const serverSource = await readFile(new URL('../../src/server.js', import.meta.url), 'utf8');
const validatorStart = serverSource.indexOf('async function validateProblems(');
const firstArticleCheck = serverSource.indexOf('if (!Number.isInteger(sourceIndex) || !article) reason = \'bad_or_missing_article\';', validatorStart);
assert.ok(validatorStart >= 0 && firstArticleCheck > validatorStart);
assert.match(serverSource.slice(validatorStart, firstArticleCheck), /const sourceIndex = raw\.sourceIndex;[\s\S]*const article = articles\[sourceIndex\];/);
console.log('P2 EXERCISED: an old-shape candidate gains sourceIndex=4 in batch two; it selects “Houston clinic source 5” from the full pool and passes the validator’s bad_or_missing_article predicate.');

// P1: the production-shaped input exceeds the old two-way split, then fits in three calls.
const productionShapedArticles = Array.from({ length: 8 }, (_, index) => ({
  title: `Clinic forms Source ${index} ${'x'.repeat(2600)}`, geography: 'Apia', date: '2026-11-20', publisher: 'Fixture',
}));
const oldBalancedBatchBytes = Buffer.byteLength(stageBPrompt(50) + JSON.stringify({
  profile: 'p'.repeat(14000), articles: productionShapedArticles.slice(0, 4).map((article, index) => ({ ...article, index })),
}), 'utf8');
assert.ok(oldBalancedBatchBytes > STAGE_B_BATCH_INPUT_MAX_BYTES, 'the old balanced two-batch split could not fit this fixture');
let p1Calls = 0;
const p1 = await generateStageBCandidates({
  profileShare: 50,
  payload: { profile: 'p'.repeat(14000), articles: productionShapedArticles },
  articles: productionShapedArticles,
  callModel: async (system, user, options) => {
    assert.ok(Buffer.byteLength(system + user, 'utf8') <= STAGE_B_BATCH_INPUT_MAX_BYTES);
    assert.equal(options.maxTokens, STAGE_B_MAX_TOKENS / 2);
    p1Calls += 1;
    const request = JSON.parse(user);
    return { value: { candidates: request.articles.map((article, index) => candidate(`p1-${p1Calls}-${index}`, index)) }, costUsd: 0.001 };
  },
  writeStageFailure: async () => assert.fail('valid split fixture must not record parse drops'),
});
assert.equal(p1Calls, 3);
assert.equal(p1.batches, 3);
assert.equal(p1.candidates.length, 8);
console.log(`P1 EXERCISED: old two-batch fixture measured ${oldBalancedBatchBytes} bytes per balanced batch; the new split completes in three calls, each at or under 25,000 bytes.`);

// P1 length recovery: a truncated first reply splits and the two halves complete.
let lengthCalls = 0;
const lengthRows = [];
const lengthProof = await generateStageBCandidates({
  profileShare: 50, payload: { articles: smallArticles }, articles: smallArticles,
  callModel: async (_system, user, options) => {
    assert.equal(options.maxTokens, STAGE_B_MAX_TOKENS / 2);
    lengthCalls += 1;
    if (lengthCalls === 1) throw Object.assign(new SyntaxError('Unexpected end of JSON input'), {
      code: 'MODEL_CONTENT_JSON_PARSE', finishReason: 'length', completionTokens: options.maxTokens, replyChars: 1750, costUsd: 0.001,
    });
    const request = JSON.parse(user);
    return { value: { candidates: request.articles.map((_, index) => candidate(`length-${lengthCalls}-${index}`, index)) }, finishReason: 'stop', completionTokens: 300, replyChars: 1000, costUsd: 0.001 };
  },
  writeStageFailure: async (row) => lengthRows.push(row),
});
assert.equal(lengthCalls, 3);
assert.equal(lengthProof.candidates.length, 4);
assert.equal(lengthRows[0].finishReason, 'length');
assert.equal(lengthRows[0].outcome, 'split');
assert.ok(!lengthRows.some((row) => row.errorCode === 'STAGE_B_PARSE_EXHAUSTED'));
console.log('P1 EXERCISED: a length-cut four-article reply splits once, completes in three calls, returns four candidates, and records no STAGE_B_PARSE_EXHAUSTED.');

// A length cut that cannot split inside the remaining four-call allowance is dropped; later batches survive.
let shortfallCalls = 0;
const shortfallRows = [];
const shortfall = await generateStageBCandidates({
  profileShare: 50, payload: { profile: 'p'.repeat(14000), articles: productionShapedArticles }, articles: productionShapedArticles,
  callModel: async (_system, user) => {
    shortfallCalls += 1;
    if (shortfallCalls === 1) throw Object.assign(new SyntaxError('Unexpected end of JSON input'), {
      code: 'MODEL_CONTENT_JSON_PARSE', finishReason: 'length', completionTokens: 1750, replyChars: 1750, costUsd: 0.001,
    });
    const request = JSON.parse(user);
    return { value: { candidates: request.articles.map((_, index) => candidate(`shortfall-${shortfallCalls}-${index}`, index)) }, finishReason: 'stop', costUsd: 0.001 };
  },
  writeStageFailure: async (row) => shortfallRows.push(row),
});
assert.ok(shortfallCalls <= 4);
assert.ok(shortfall.candidates.length >= 4);
assert.ok(shortfallRows.some((row) => row.outcome === 'split'));
assert.equal(shortfallRows.find((row) => row.outcome === 'split').finishReason, 'length');
console.log(`P1 EXERCISED: when the length cut cannot split within the remaining call allowance, the failed batch is recorded as a shortfall and ${shortfall.candidates.length} later candidates survive in ${shortfallCalls} calls.`);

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
assert.equal(productionCalls, 4);
assert.equal(productionPool.candidates.length, translatedPool.length);
assert.deepEqual(productionCallEvidence.map((item) => item.finishReason), ['length', 'stop', 'stop', 'stop']);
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
    assert.equal(options.maxTokens, 1750);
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
assert.equal(capCalls, 4);
assert.equal(capped.candidates.length, 16);
assert.equal(capped.dropCounts.stage_b_input_bound.stage_b_top_16_article_cap, 64);
console.log('P1 EXERCISED: 80 articles capped to 16 in four batches of four; diagnostics report 64 dropped with stage_b_top_16_article_cap; 16 candidates complete at production-sized output (fixture pads each candidate statement to about 437 tokens by JSON-bytes/4).');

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
assert.equal(fourBatchCalls, 4);
assert.ok(fourBatchProof.candidates.length >= 4);
assert.ok(fourBatchRows.some((row) => row.outcome === 'split'));
assert.ok(fourBatchRows.some((row) => row.dropCounts?.stage_b_input_bound?.stage_b_pending_batch_dropped_for_split > 0));
console.log('P2 EXERCISED: with four batches pending, the first length cut records split, the two halves complete within the call limit, and the lowest pending batch drop is recorded.');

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
      assert.equal(options.maxTokens, STAGE_B_MAX_TOKENS / 2);
      p2Calls += 1;
      return { value: { candidates: request.articles.map((article, index) => candidate(`p2-${p2Calls}-${index}`, index)) }, costUsd: 0.001 };
    }
    return { value: cardsFor(request.candidates), costUsd: 0.001 };
  },
  writeStageFailure: async (row) => assert.fail(`P2 must not fail: ${row.errorCode}`),
});
assert.equal(p2Calls, 4);
assert.ok(p2.stages.B.candidates.length >= 4);
const p2DropCount = p2Diagnostics?.stage_b_input_bound?.stage_b_top_16_article_cap;
assert.ok(p2DropCount > 0);
assert.equal(p2DropCount, oversizedArticles.length - 16);
assert.equal(p2.stages.B.dropCounts.stage_b_input_bound.stage_b_top_16_article_cap, p2DropCount);
console.log(`P2 EXERCISED: four calls retain at least four candidates; candidates-stage diagnostics record ${p2DropCount} cap drops with stage_b_top_16_article_cap; no STAGE_B_INPUT_BOUND failure occurs.`);

// Revised worst-case reservation: four Stage B calls;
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
  ...Array(4).fill([STAGE_B_BATCH_INPUT_MAX_BYTES, STAGE_B_MAX_TOKENS / 2]),
  ...Array(6).fill([50000, STAGE_D_BATCH_MAX_TOKENS]),
  [50000, STAGE_E_MAX_TOKENS],
].map(([inputBytes, outputTokens]) => estimator.estimateUsd('', 'x'.repeat(inputBytes), outputTokens));
const worstCase = Number(reservations.reduce((sum, item) => sum + item, 0).toFixed(6));
assert.equal(reservations.length, 11);
assert.equal(worstCase, 0.029717);
assert.ok(worstCase <= 0.03);
console.log(`P3 COST PASS: 11 calls reserve $${worstCase.toFixed(6)} under the unchanged $0.030000 cap (four 25KB Stage B inputs; six existing 50KB Stage D inputs; one existing 50KB Stage E input).`);
