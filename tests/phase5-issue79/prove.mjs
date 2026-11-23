import assert from 'node:assert/strict';
import { STAGE_B_MAX_TOKENS, stageBPrompt, parseStageBReply, generateStageBCandidates, scoreCandidate } from '../../src/run-pipeline.js';

const articles = Array.from({ length: 14 }, (_, index) => ({
  title: `Clinic intake teams face repeat form entry source ${index}`,
  geography: index === 0 ? 'global' : 'Apia',
}));
const candidate = (id, leadSource = 0, pairing = true) => ({
  id, title: `Problem ${id}`, whoHasIt: 'Clinic intake teams',
  statement: 'Clinic intake teams cannot reconcile repeat form entry.',
  direction: 'Compare current forms and test one shared review.', deliverable: 'A tested form review',
  lane: 'Interest', geography: 'Apia', type: 'Digital', scale: 'work', durability: 3, factRefs: ['A', 'B'],
  ...(pairing ? { pairing: { leadSource, sources: [leadSource], whoWords: ['clinic', 'teams'], blockerWords: ['repeat', 'form'] } } : {}),
});
const reply = { candidates: Array.from({ length: 14 }, (_, index) => candidate(`c${index}`, index)) };
const parsed = parseStageBReply(reply, articles);
assert.equal(parsed.length, 14);
assert.ok(parsed.every((item) => item.pairing && item.pairing.leadSource != null));
assert.ok(parsed.every((item) => !Object.hasOwn(item, 'options') && !Object.hasOwn(item, 'firstMove')));
assert.ok(Buffer.byteLength(JSON.stringify(reply)) / 4 <= STAGE_B_MAX_TOKENS);
assert.match(stageBPrompt(60), /Do not return options or firstMove/);
let requestedTokens = 0;
let providerCalls = 0;
const storedFailureRows = [];
const generated = await generateStageBCandidates({
  profileShare: 60, payload: { sources: articles }, articles,
  callModel: async (_system, _user, options) => {
    providerCalls += 1;
    requestedTokens = options.maxTokens;
    if (providerCalls === 1) return { value: { wrong: [] }, replyChars: 12 };
    const request = JSON.parse(_user);
    return { value: { candidates: request.sources.map((_, index) => candidate(`generated-${providerCalls}-${index}`, index)) }, replyChars: 1000, usage: { prompt_tokens: 300, completion_tokens: 500 } };
  },
  writeStageFailure: async (row) => storedFailureRows.push(row),
});
assert.equal(providerCalls, 2, 'Stage B reserves the second capped batch inside the two-call limit');
assert.equal(requestedTokens, STAGE_B_MAX_TOKENS, 'Stage B batch calls use the full output allowance');
assert.equal(generated.candidates.length, 4);
assert.equal(storedFailureRows.length, 1);
assert.equal(storedFailureRows[0].stage, 'candidates');
assert.equal(storedFailureRows[0].failureClass, 'instrument');
assert.equal(storedFailureRows[0].errorCode, 'STAGE_B_PARSE_MISSING_CANDIDATES');
assert.equal(storedFailureRows[0].cause, 'missing_candidates');

let singleBatchCalls = 0;
const repairedBatch = await generateStageBCandidates({
  profileShare: 60, payload: { sources: articles.slice(0, 4) }, articles: articles.slice(0, 4),
  callModel: async (_system, _user, options) => {
    singleBatchCalls += 1;
    assert.equal(options.maxTokens, STAGE_B_MAX_TOKENS);
    if (singleBatchCalls === 1) return { value: { wrong: [] } };
    return { value: { candidates: Array.from({ length: 4 }, (_, index) => candidate(`repair-${index}`, index)) } };
  },
  writeStageFailure: async () => {},
});
assert.equal(singleBatchCalls, 2, 'one repair call fits within the two-call limit when no second batch is pending');
assert.equal(repairedBatch.candidates.length, 4);

let exhaustedCalls = 0;
const exhaustedRows = [];
await assert.rejects(generateStageBCandidates({
  profileShare: 60, payload: {}, articles,
  callModel: async () => { exhaustedCalls += 1; return { value: {}, replyChars: 12 }; },
  writeStageFailure: async (row) => exhaustedRows.push(row),
}), (error) => error.code === 'STAGE_B_PARSE_EXHAUSTED' && error.attempts === 1);
assert.equal(exhaustedCalls, 2);
assert.equal(exhaustedRows.length, 2, 'both parse failures leave evidence rows');

const reuseReply = { candidates: [candidate('r1'), candidate('r2'), candidate('r3', 0)] };
const reuseParsed = parseStageBReply(reuseReply, articles);
assert.equal(reuseParsed.filter((item) => item.pairing?.leadSource === 0).length, 2);
assert.equal(reuseParsed.filter((item) => item.leadReuseExceeded).length, 1);

const leadCounts = new Map();
for (const item of parsed) if (item.pairing) leadCounts.set(item.pairing.leadSource, (leadCounts.get(item.pairing.leadSource) || 0) + 1);
assert.ok([...leadCounts.values()].every((count) => count <= 2));

assert.throws(() => parseStageBReply({ candidates: [candidate('unpaired', 0, false)] }, articles), (error) => error.code === 'STAGE_B_PARSE' && error.cause === 'missing_pairing');

const paired = parseStageBReply({ candidates: [candidate('paired')] }, articles)[0];
const globalArticleScore = scoreCandidate(paired, articles, {}, {
  validProblemShape: () => false,
  passesProblemGate: () => false,
  passesGateFact: () => false,
  passesFirstMoveGate: () => false,
  passesShapeGate: () => false,
  validDirection: () => false,
});
assert.equal(globalArticleScore.scores.geography, 1, 'global source supports a placed problem');
assert.equal(globalArticleScore.hardChecks.length, 0);
assert.ok(Object.values(globalArticleScore.scores).some((score) => score === 0), 'former gates add score evidence instead of dropping the candidate');
const scorerArgs = [];
scoreCandidate(paired, articles, { facts: ['A fact'] }, {
  validProblemShape: (...args) => { scorerArgs.push(['shape', ...args]); return true; },
  passesProblemGate: (...args) => { scorerArgs.push(['problem', ...args]); return true; },
  passesGateFact: (...args) => { scorerArgs.push(['fact', ...args]); return true; },
  passesFirstMoveGate: (...args) => { scorerArgs.push(['firstMove', ...args]); return true; },
  passesShapeGate: (...args) => { scorerArgs.push(['optionShape', ...args]); return true; },
  validDirection: (...args) => { scorerArgs.push(['direction', ...args]); return true; },
});
assert.deepEqual(scorerArgs.map(([name]) => name), ['shape', 'problem', 'fact', 'firstMove', 'optionShape', 'direction']);
assert.equal(scorerArgs[0][1], paired.whoHasIt);
assert.equal(scorerArgs[2][1], 'A fact');
assert.equal(scorerArgs[3][1], '', 'first-move scorer sees the absent Stage B field as a score input');
assert.deepEqual(scorerArgs[4][1], { options: [] }, 'option-shape scorer sees absent Stage B options as a score input');
const privacyFailure = scoreCandidate(paired, articles, {}, { privacy: false });
assert.deepEqual(privacyFailure.hardChecks, ['privacy']);
assert.equal(privacyFailure.sendToStageD, false);

const pairingBefore = structuredClone(paired.pairing);
const survivor = scoreCandidate(paired, articles, {}, { validProblemShape: () => true });
assert.deepEqual(survivor.candidate.pairing, pairingBefore);

console.log('Issue #79 proof passed: candidate-only output, call-limited repair, full batch allowance, reuse cap, pairing score, soft gates, hard check, global geography, and pairing preservation.');
