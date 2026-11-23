import assert from 'node:assert/strict';
import { generateStageBCandidates, parseStageBReply, scoreCandidate } from '../../src/run-pipeline.js';

const articles = [{
  title: 'Jakarta clinic teams face repeat intake forms',
  geography: 'Jakarta',
}];

function reply(whoWords, blockerWords) {
  return { candidates: Array.from({ length: 4 }, (_, index) => ({
    id: `production-candidate-${index + 1}`,
    title: 'Clinic intake teams repeat form entry',
    whoHasIt: 'Clinic intake teams',
    statement: 'Clinic intake teams repeat form entry across visits.',
    direction: 'Test a shared intake form review.',
    deliverable: 'A tested intake form review',
    lane: 'Interest',
    geography: 'Jakarta',
    type: 'Digital',
    scale: 'work',
    durability: 3,
    factRefs: ['A', 'B'],
    pairing: { leadSource: 0, sources: [0], whoWords, blockerWords },
  })) };
}

let sentPrompt = '';
const generated = await generateStageBCandidates({
  profileShare: 50,
  payload: { sourceCount: articles.length },
  articles,
  callModel: async (system) => {
    sentPrompt = system;
    return { value: reply(['clinic', 'teams'], ['repeat', 'forms']) };
  },
  writeStageFailure: async () => assert.fail('valid fixture must not need a repair'),
});
assert.match(sentPrompt, /whoWords and blockerWords are arrays of individual words/);
assert.match(sentPrompt, /Every entry in either array must be exactly one word copied verbatim from the title text of a source cited in pairing\.sources/);
assert.match(sentPrompt, /exact spelling and case shown in that title/);
assert.match(sentPrompt, /Phrases, synonyms, and paraphrases are not allowed/);

const eligible = scoreCandidate(generated.candidates[0], articles, { facts: ['Founder knows clinics', 'Founder builds tools'] });
assert.equal(generated.candidates.length, 4, 'Stage B keeps at least four valid candidates for scoring');
assert.equal(eligible.scores.pairing, 1);
assert.equal(eligible.sendToStageD, true);
console.log('PASS Stage B sends the exact-word instruction; a cited-title fixture parses and remains eligible.');

for (const [label, whoWords, blockerWords] of [
  ['paraphrase set', ['healthcare workers'], ['duplicate paperwork']],
  ['phrase set', ['clinic teams'], ['repeat forms']],
]) {
  const parsed = parseStageBReply(reply(whoWords, blockerWords), articles)[0];
  const scored = scoreCandidate(parsed, articles, {});
  assert.deepEqual(parsed.pairing.whoWords, whoWords.map((word) => word.toLowerCase()));
  assert.deepEqual(parsed.pairing.blockerWords, blockerWords.map((word) => word.toLowerCase()));
  assert.equal(scored.scores.pairing, 0, `${label} still scores zero`);
  assert.equal(scored.sendToStageD, false, `${label} remains ineligible`);
  console.log(`PASS unchanged parser and matcher: ${label} scores 0 and remains ineligible.`);
}
