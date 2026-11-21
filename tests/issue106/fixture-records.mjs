import crypto from 'node:crypto';

const at = '2026-01-01T00:00:00.000Z';
const participantKey = (value) => {
  const suffix = crypto.createHash('sha256').update(value).digest('hex').slice(0, 12);
  return `00000000-0000-4000-8000-${suffix}`;
};
const rows = [];
const add = (study, key, eventKind, fields) => rows.push({ study, participantKey: participantKey(key), eventKind, occurredAt: at, ...fields });

add('combined', 'cross-a', 'surface_use', { surface: 'problem_card', prompted: false });
add('combined', 'cross-a', 'surface_use', { surface: 'journal_entry', prompted: false, occurredAt: '2026-01-10T00:00:00.000Z' });
add('combined', 'cross-b', 'surface_use', { surface: 'journal_entry', prompted: false });
add('combined', 'cross-b', 'surface_use', { surface: 'problem_card', prompted: true, occurredAt: '2026-01-12T00:00:00.000Z' });
add('combined', 'cross-c', 'surface_use', { surface: 'problem_card', prompted: false });
add('combined', 'cross-d', 'surface_use', { surface: 'journal_entry', prompted: false });

for (let i = 0; i < 10; i += 1) {
  add('combined', `price12-${i}`, 'price_offer', { priceShownCents: 1200, priceChosen: i < 8 });
  add('combined', `price15-${i}`, 'price_offer', { priceShownCents: 1500, priceChosen: i < 6 });
}

for (let i = 0; i < 5; i += 1) {
  for (const cardActive of [true, false]) add('combined', `ret-${cardActive}-${i}`, 'retention_outcome', {
    triggerKind: 'review_date', triggerAt: '2026-01-01T00:00:00.000Z', occurredAt: '2026-04-02T00:00:00.000Z',
    cardActive, paidAfter90Days: cardActive ? i < 4 : i < 2,
  });
}

add('combined', 'segment4-a', 'segment4_signup', { payerQualified: true, hasReviewTrigger: false, hasJobSearchTrigger: false, hasFreelanceTrigger: false });
add('combined', 'segment4-b', 'segment4_signup', { payerQualified: true, hasReviewTrigger: true, hasJobSearchTrigger: false, hasFreelanceTrigger: false });
add('combined', 'segment4-c', 'segment4_signup', { payerQualified: false, hasReviewTrigger: false, hasJobSearchTrigger: false, hasFreelanceTrigger: false });

add('journal', 'journal-a', 'concierge_draft', { draftApproved: true, editFields: ['wording', 'title'] });
add('journal', 'journal-b', 'concierge_draft', { draftApproved: true, editFields: [] });
add('journal', 'journal-c', 'concierge_draft', { draftApproved: true, editFields: ['fact'] });
add('journal', 'journal-d', 'concierge_draft', { draftApproved: false, editFields: [] });
for (const [key, shared] of [['journal-a', true], ['journal-b', true], ['journal-c', false], ['journal-d', false]]) {
  add('journal', key, 'concierge_link_share', { sharedWith: 'client', sharedWithin14Days: shared });
  add('journal', key, 'concierge_day14_pay_intent', { day14Intent: key === 'journal-a', intendedPriceCents: 900 });
}

export default rows;
