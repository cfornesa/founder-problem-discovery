import assert from 'node:assert/strict';
import { generateStageDOptions, judgeStageESupport, codeSourceSupport, runStagedGeneration } from '../../src/run-pipeline.js';

const candidates = Array.from({ length: 14 }, (_, index) => ({ id: `c${index}`, total: 1 - index / 20, sendToStageD: true, candidate: { id: `c${index}`, pairing: { sources: [index % 3], whoWords: ['clinic', 'staff'], blockerWords: ['repeat', 'forms'] } } }));
const cardFor = (candidate) => ({ id: candidate.id, options: ['strong', 'unusual', 'wild'].map((role) => ({ role, text: `${role} option`, differenceLabel: role, mechanismTag: role, audienceTag: 'clinics', intent: 'career', type: 'Digital', scale: 'work', tools: [{ name: 'paper', relation: 'yours_known' }] })), firstMove: { action: 'Test three forms; record repeats; stop if none repeat.', target: 'three clinic staff', minutes: 45 } });
let dCalls = 0;
const stageD = await generateStageDOptions(candidates, { payload: {}, callModel: async (_system, user) => { dCalls += 1; return { value: { cards: JSON.parse(user).candidates.map(cardFor) } }; }, writeStageFailure: async () => assert.fail('normal Stage D must not record a failure') });
assert.equal(dCalls, 3);
assert.equal(stageD.cards.length, 12);
assert.deepEqual(stageD.cards.map((item) => item.id), candidates.slice(0, 12).map((item) => item.id));
assert.ok(stageD.cards.every((item) => item.options.length === 3 && item.firstMove.action));

const sourceArticles = [{ title: 'Clinic forms', geography: 'Jakarta' }, { title: 'Housing permits', geography: 'Apia' }, { title: 'Clinic repeat records', geography: 'Nadi' }];
assert.deepEqual(codeSourceSupport(candidates[0].candidate, sourceArticles).matchedWords.sort(), ['clinic', 'forms'].sort());
const before = [];
let eCalls = 0;
const eInput = [{ id: 'weak', total: 0.8, candidate: { id: 'weak', pairing: { sources: [0], whoWords: ['clinic', 'staff'], blockerWords: ['repeat', 'forms', 'access'] } } }, { id: 'strong', total: 0.9, candidate: { id: 'strong', pairing: { sources: [1], whoWords: ['clinic', 'staff'], blockerWords: ['repeat', 'forms'] } } }, { id: 'edge', total: 0.7, candidate: { id: 'edge', pairing: { sources: [0], whoWords: ['clinic', 'staff'], blockerWords: ['repeat', 'forms'] } } }];
const e = await judgeStageESupport(eInput, sourceArticles, { callModel: async (_s, user) => { const parsed = JSON.parse(user); before.push(parsed.candidates.map(({ id }) => id)); assert.equal(parsed.candidates[0].codeSupportScore, 0.4, 'code score exists before the judge is called'); eCalls += 1; return { value: { verdicts: [{ id: 'weak', supported: false, reason: 'No access blocker in title.' }] } }; } });
assert.deepEqual(before, [['weak']]);
assert.equal(eCalls, 1, 'judge uses one batch call');
assert.equal(e.candidates.find((item) => item.id === 'weak').judgeReason, 'No access blocker in title.');
assert.ok(e.candidates.find((item) => item.id === 'weak').sourceSupport < 0.8, 'unsupported verdict scores down but does not drop');
assert.equal(e.candidates.find((item) => item.id === 'strong').judgeStatus, 'not_run');
assert.equal(e.candidates.find((item) => item.id === 'edge').codeSourceSupport, 0.5);
assert.equal(e.candidates.find((item) => item.id === 'edge').judgeStatus, 'not_run', '0.5 is outside the strict borderline band');

const failed = await judgeStageESupport([eInput[0]], sourceArticles, { borderline: () => true, callModel: async () => { throw new Error('fixture provider failure'); } });
assert.equal(failed.candidates[0].judgeStatus, 'instrument_error');
assert.equal(failed.candidates[0].supported, null);
assert.equal(failed.candidates[0].judgeReason, '');
assert.equal(failed.candidates[0].sourceSupport, 0.4, 'instrument errors preserve the code score');

let dAttempt = 0;
const failures = [];
const repaired = await generateStageDOptions(candidates.slice(0, 1), { payload: {}, callModel: async () => { dAttempt += 1; return dAttempt === 1 ? { value: {} } : { value: { cards: [cardFor(candidates[0].candidate)] } }; }, writeStageFailure: async (row) => failures.push(row) });
assert.equal(dAttempt, 2);
assert.equal(repaired.attempts, 2);
assert.equal(failures.length, 1);
assert.equal(failures[0].stage, 'options');
assert.equal(failures[0].failureClass, 'instrument');
assert.equal(failures[0].cause, 'missing_cards');
let dExhaustCalls = 0;
const exhaustedD = [];
await assert.rejects(generateStageDOptions(candidates.slice(0, 1), { payload: {}, callModel: async () => { dExhaustCalls += 1; return { value: {} }; }, writeStageFailure: async (row) => exhaustedD.push(row) }), (error) => error.code === 'STAGE_D_PARSE_EXHAUSTED');
assert.equal(dExhaustCalls, 2);
assert.equal(exhaustedD.length, 2, 'two malformed replies produce two stored failure rows before the run fails');

const articles = Array.from({ length: 16 }, (_, index) => ({ title: 'Clinic forms', geography: `Place ${index}`, publisher: 'Fixture', date: '2026-11-18', link: `https://fixture.test/${index}` }));
const candidatesReply = { candidates: Array.from({ length: 16 }, (_, index) => ({
  id: `full-${index}`, title: `Clinic forms ${index}`, whoHasIt: 'Clinic staff',
  statement: 'Clinic staff cannot use repeat forms, so a shared review will reduce duplicate entry.',
  direction: 'Compare forms and map repeated fields for a simple review.', deliverable: 'A repeat-field map',
  lane: ['Novel', 'Interest', 'Project'][index % 3], geography: articles[Math.floor(index / 2)].geography,
  type: 'Digital', scale: 'work', durability: 3, factRefs: ['A', 'B'],
  pairing: { leadSource: Math.floor(index / 2), sources: [Math.floor(index / 2)], whoWords: ['clinic', 'staff'], blockerWords: ['forms', 'repeat', 'access'] },
})) };
const fullProfile = { facts: ['I know clinic intake workflows.', 'I can map repeat fields.'], geography: { city: 'Jakarta' } };
const stages = [];
let totalCalls = 0;
let stageBBatchCalls = 0;
const full = await runStagedGeneration({
  profileShare: 60, payload: { facts: fullProfile.facts, tools: [{ name: 'paper', level: 'understands' }] }, articles, profile: fullProfile,
  checks: { validProblemShape: () => true, passesProblemGate: () => true, passesGateFact: () => true, passesFirstMoveGate: () => true, passesShapeGate: () => true, validDirection: () => true, privacy: true, safety: true, storedShape: true },
  writeStageFailure: async (row) => stages.push(row),
  callModel: async (system, user) => {
    totalCalls += 1;
    const input = JSON.parse(user);
    if (system.includes('{candidates:')) {
      const offset = stageBBatchCalls++ * 4;
      return { value: { candidates: input.articles.flatMap((_, localIndex) => [0, 1].map((slot) => {
        const index = (offset + localIndex) * 2 + slot;
        return { ...candidatesReply.candidates[index], pairing: { ...candidatesReply.candidates[index].pairing,
          leadSource: localIndex, sources: [localIndex] } };
      })) }, costUsd: 0.001 };
    }
    if (system.includes('{cards:')) return { value: { cards: input.candidates.map(cardFor) }, costUsd: 0.001 };
    const judged = input.candidates;
    return { value: { verdicts: judged.map(({ id }) => ({ id, supported: true, reason: 'The title names the clinic form problem.' })) }, costUsd: 0.001 };
  },
});
assert.equal(totalCalls, 6, 'normal full staged path uses two B batches, three D batches, and one E batch');
assert.equal(full.stages.D.cards.length, 12);
assert.equal(full.stages.E.judgedIds.length, 12, 'Stage E judges only the top 12 D survivors in one batch');
assert.equal(full.candidates.length, 12);

let repairCalls = 0;
let repairedStageBBatches = 0;
let stageDBatches = 0;
const repairedRun = await runStagedGeneration({
  profileShare: 60, payload: {}, articles, profile: fullProfile,
  checks: { privacy: true, safety: true, storedShape: true },
  writeStageFailure: async (row) => stages.push(row),
  callModel: async (system, user) => {
    repairCalls += 1;
    const input = JSON.parse(user);
    if (system.includes('{candidates:')) {
      if (repairCalls === 1) return { value: {} };
      const offset = repairedStageBBatches++ * 4;
      return { value: { candidates: input.articles.flatMap((_, localIndex) => [0, 1].map((slot) => {
        const index = (offset + localIndex) * 2 + slot;
        return { ...candidatesReply.candidates[index], pairing: { ...candidatesReply.candidates[index].pairing,
          leadSource: localIndex, sources: [localIndex] } };
      })) } };
    }
    if (system.includes('{cards:')) { stageDBatches += 1; return { value: stageDBatches === 1 ? {} : { cards: input.candidates.map(cardFor) } }; }
    return { value: { verdicts: input.candidates.map(({ id }) => ({ id, supported: true, reason: 'Fixture reason.' })) } };
  },
});
assert.equal(repairCalls, 6, 'the two-call Stage B cap and one D-batch repair fit the staged run');
assert.equal(repairedRun.candidates.length, 8, 'one malformed Stage B batch is not retried when its slot is needed for the second batch');
assert.equal(stages.filter((row) => row.failureClass === 'instrument').length, 2);

let instrumentCalls = 0;
let instrumentStageBBatches = 0;
const afterJudgeFailure = await runStagedGeneration({
  profileShare: 60, payload: {}, articles, profile: fullProfile, checks: { privacy: true, safety: true, storedShape: true },
  writeStageFailure: async () => {},
  callModel: async (system, user) => {
    instrumentCalls += 1;
    const input = JSON.parse(user);
    if (system.includes('{candidates:')) {
      const offset = instrumentStageBBatches++ * 4;
      return { value: { candidates: input.articles.flatMap((_, localIndex) => [0, 1].map((slot) => {
        const index = (offset + localIndex) * 2 + slot;
        return { ...candidatesReply.candidates[index], pairing: {
          ...candidatesReply.candidates[index].pairing,
          leadSource: localIndex, sources: [localIndex],
        } };
      })) } };
    }
    if (system.includes('{cards:')) return { value: { cards: input.candidates.map(cardFor) } };
    throw new Error('forced batched judge failure');
  },
});
assert.equal(instrumentCalls, 6);
assert.equal(afterJudgeFailure.candidates.length, 12, 'judge instrument failure does not stop the staged run');
assert.ok(afterJudgeFailure.candidates.every((item) => item.judgeStatus === 'instrument_error' && item.supported === null));

const serverSource = await (await import('node:fs/promises')).readFile(new URL('../../src/server.js', import.meta.url), 'utf8');
const runStart = serverSource.indexOf('async function runForUser(');
const pipelineStart = serverSource.indexOf('async function runForUserPipeline(', runStart + 1);
const runEnd = serverSource.indexOf('\nasync function ', pipelineStart + 1);
const runBody = `${serverSource.slice(runStart, pipelineStart)}\n${serverSource.slice(pipelineStart, runEnd)}`;
assert.match(runBody, /runStagedGeneration\(/, 'runForUser calls the staged generator');
assert.doesNotMatch(runBody, /judgeCandidateSupport|validateProblems|Return a full set of 16 problem objects/);
assert.match(runBody, /selectWeekWithSteering/);
assert.match(runBody, /INSERT INTO weeks/);
assert.match(serverSource, /async function askModel[\s\S]*?parseJsonContent/);
assert.doesNotMatch(runBody, /judgeCandidateSupport|validateProblems/);
console.log('Issue #80 stage proofs passed: top-12 D, four-card batches, role shape, code-first support, scoring-only judge, instrument error, and D parse repair evidence.');
