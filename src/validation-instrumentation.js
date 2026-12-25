import crypto from 'node:crypto';

// Study rows are owner-only evidence, not user content, and stay out of any per-user JSON export.
// The app has no current one-step JSON export; reports expose aggregate counts and rates only.

const EVENT_FIELDS = {
  surface_use: ['surface', 'prompted'],
  price_offer: ['priceShownCents', 'priceChosen'],
  retention_outcome: ['triggerKind', 'triggerAt', 'cardActive', 'paidAfter90Days'],
  segment4_signup: ['payerQualified', 'hasReviewTrigger', 'hasJobSearchTrigger', 'hasFreelanceTrigger'],
  concierge_draft: ['draftApproved', 'editFields'],
  concierge_link_share: ['sharedWith', 'sharedWithin14Days'],
  concierge_day14_pay_intent: ['day14Intent', 'intendedPriceCents'],
};
const ALLOWED_EDIT_FIELDS = new Set(['wording', 'order', 'title', 'tag', 'fact', 'date', 'link', 'claim']);
const LIGHT_EDIT_FIELDS = new Set(['wording', 'order', 'title', 'tag']);
const RETENTION_WINDOW_MS = 90 * 24 * 60 * 60 * 1000;
const CROSS_USE_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

export function newParticipantKey() {
  // Generate once per study participant and reuse it for all of that participant's events.
  return crypto.randomUUID();
}

export function classifyDraftEdits(fields) {
  if (!Array.isArray(fields) || fields.some((field) => !ALLOWED_EDIT_FIELDS.has(field))) {
    throw new TypeError('Draft edit fields must use the approved field names.');
  }
  return fields.every((field) => LIGHT_EDIT_FIELDS.has(field)) ? 'light' : 'heavy';
}

function eventValues(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) throw new TypeError('A validation record is required.');
  const common = new Set(['study', 'participantKey', 'eventKind', 'occurredAt']);
  const eventFields = EVENT_FIELDS[record.eventKind];
  if (!eventFields) throw new TypeError('Choose a supported validation event.');
  if ((record.eventKind.startsWith('concierge_') && record.study !== 'journal')
    || (!record.eventKind.startsWith('concierge_') && record.study !== 'combined')) throw new TypeError('Choose the study that owns this event.');
  const keys = Object.keys(record);
  if (keys.some((key) => !common.has(key) && !eventFields.includes(key))) throw new TypeError('Validation records cannot contain other fields.');
  if (!['combined', 'journal'].includes(record.study)) throw new TypeError('Choose the combined or journal study.');
  if (typeof record.participantKey !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(record.participantKey)) throw new TypeError('Use an opaque participant key.');
  const occurredAt = new Date(record.occurredAt);
  if (!Number.isFinite(occurredAt.valueOf())) throw new TypeError('A valid event time is required.');
  const value = {
    id: crypto.randomUUID(), study: record.study, participant_key: record.participantKey,
    event_kind: record.eventKind, occurred_at: occurredAt.toISOString(), surface: null, prompted: null,
    price_shown_cents: null, price_chosen: null, trigger_kind: null, trigger_at: null,
    card_active: null, paid_after_90_days: null, payer_qualified: null, has_review_trigger: null,
    has_job_search_trigger: null, has_freelance_trigger: null, draft_approved: null,
    edit_fields: null, shared_with: null, shared_within_14_days: null, day14_intent: null,
    intended_price_cents: null,
  };
  const bool = (name) => {
    if (typeof record[name] !== 'boolean') throw new TypeError(`${name} must be true or false.`);
    return record[name];
  };
  switch (record.eventKind) {
    case 'surface_use':
      if (!['problem_card', 'journal_entry'].includes(record.surface)) throw new TypeError('Choose a supported surface.');
      value.surface = record.surface; value.prompted = bool('prompted'); break;
    case 'price_offer':
      if (![1200, 1500].includes(record.priceShownCents)) throw new TypeError('The combined price test uses $12 and $15.');
      value.price_shown_cents = record.priceShownCents; value.price_chosen = bool('priceChosen'); break;
    case 'retention_outcome': {
      if (!['review_date', 'job_landed', 'problem_chosen'].includes(record.triggerKind)) throw new TypeError('Choose a supported trigger.');
      const triggerAt = new Date(record.triggerAt);
      if (!Number.isFinite(triggerAt.valueOf()) || occurredAt.valueOf() < triggerAt.valueOf() + RETENTION_WINDOW_MS) throw new TypeError('A retention outcome needs a completed 90-day window.');
      value.trigger_kind = record.triggerKind; value.trigger_at = triggerAt.toISOString();
      value.card_active = bool('cardActive'); value.paid_after_90_days = bool('paidAfter90Days'); break;
    }
    case 'segment4_signup':
      value.payer_qualified = bool('payerQualified'); value.has_review_trigger = bool('hasReviewTrigger');
      value.has_job_search_trigger = bool('hasJobSearchTrigger'); value.has_freelance_trigger = bool('hasFreelanceTrigger'); break;
    case 'concierge_draft':
      if (!Array.isArray(record.editFields) || record.editFields.some((field) => !ALLOWED_EDIT_FIELDS.has(field))) throw new TypeError('Draft edit fields must use the approved field names.');
      value.draft_approved = bool('draftApproved'); value.edit_fields = [...new Set(record.editFields)]; break;
    case 'concierge_link_share':
      if (!['employer', 'client'].includes(record.sharedWith)) throw new TypeError('Choose employer or client.');
      value.shared_with = record.sharedWith; value.shared_within_14_days = bool('sharedWithin14Days'); break;
    case 'concierge_day14_pay_intent':
      if (record.intendedPriceCents !== 900) throw new TypeError('Journal day-14 intent is measured at $9 per month.');
      value.day14_intent = bool('day14Intent'); value.intended_price_cents = 900; break;
  }
  return value;
}

export async function recordValidationEvent(db, record) {
  const row = eventValues(record);
  const columns = Object.keys(row);
  const placeholders = columns.map((_, index) => `$${index + 1}`).join(', ');
  await db.query(`INSERT INTO validation_records (${columns.join(', ')}) VALUES (${placeholders})`, columns.map((column) => row[column]));
  return { id: row.id, eventKind: row.event_kind };
}

function ratio(numerator, denominator) {
  return denominator ? numerator / denominator : null;
}

function roundForDisplay(value) {
  return value === null ? null : Number(value.toFixed(6));
}

function rateLine(successes, total) {
  return { successes, total, rate: ratio(successes, total) };
}

function get(row, snake, camel = snake) {
  return row[snake] ?? row[camel];
}

function rowsFor(rows, eventKind, study) {
  return rows.filter((row) => get(row, 'event_kind', 'eventKind') === eventKind && get(row, 'study') === study);
}

function crossUse(rows) {
  const events = rowsFor(rows, 'surface_use', 'combined');
  const people = new Map();
  for (const event of events) {
    const key = get(event, 'participant_key', 'participantKey');
    if (!people.has(key)) people.set(key, []);
    people.get(key).push(event);
  }
  let crossUsed = 0; let unprompted = 0;
  for (const group of people.values()) {
    group.sort((a, b) => new Date(get(a, 'occurred_at', 'occurredAt')) - new Date(get(b, 'occurred_at', 'occurredAt')));
    let matched = false; let unpromptedMatched = false;
    for (let i = 0; i < group.length; i += 1) for (let j = i + 1; j < group.length; j += 1) {
      const first = group[i]; const second = group[j];
      if (get(first, 'surface') === get(second, 'surface')) continue;
      const elapsed = new Date(get(second, 'occurred_at', 'occurredAt')) - new Date(get(first, 'occurred_at', 'occurredAt'));
      if (elapsed > CROSS_USE_WINDOW_MS) break;
      matched = true;
      if (get(second, 'prompted') === false) unpromptedMatched = true;
    }
    if (matched) crossUsed += 1;
    if (unpromptedMatched) unprompted += 1;
  }
  const rate = rateLine(crossUsed, people.size);
  return { participants: people.size, crossUsed: rate, unpromptedCrossUsed: rateLine(unprompted, people.size), proceedAt25Percent: people.size === 0 ? null : unprompted / people.size >= 0.25, killBelow10Percent: people.size === 0 ? null : unprompted / people.size < 0.10 };
}

function priceTest(rows) {
  const offers = rowsFor(rows, 'price_offer', 'combined');
  const atPrice = (price) => {
    const group = offers.filter((row) => Number(get(row, 'price_shown_cents', 'priceShownCents')) === price);
    return rateLine(group.filter((row) => get(row, 'price_chosen', 'priceChosen') === true).length, group.length);
  };
  const twelve = atPrice(1200); const fifteen = atPrice(1500);
  const relativeDrop = twelve.rate === null || twelve.rate === 0 || fifteen.rate === null ? null : (twelve.rate - fifteen.rate) / twelve.rate;
  return { priceUnit: 'USD per month', price12: twelve, price15: fifteen, relativeConversionDrop: roundForDisplay(relativeDrop), proceedAt20PercentDrop: relativeDrop === null ? null : relativeDrop <= 0.20, killAbove20PercentDrop: relativeDrop === null ? null : relativeDrop > 0.20 };
}

function retentionTest(rows) {
  const events = rowsFor(rows, 'retention_outcome', 'combined');
  const matured = events.filter((row) => new Date(get(row, 'occurred_at', 'occurredAt')) - new Date(get(row, 'trigger_at', 'triggerAt')) >= RETENTION_WINDOW_MS);
  const cohort = (active) => {
    const group = matured.filter((row) => get(row, 'card_active', 'cardActive') === active);
    return rateLine(group.filter((row) => get(row, 'paid_after_90_days', 'paidAfter90Days') === true).length, group.length);
  };
  const active = cohort(true); const inactive = cohort(false);
  const ratioValue = active.rate === null || inactive.rate === null || inactive.rate === 0 ? null : active.rate / inactive.rate;
  const noDifference = active.rate !== null && inactive.rate !== null && active.rate === inactive.rate;
  return { paidRetentionWithWeeklyCards: active, paidRetentionWithoutWeeklyCards: inactive, retentionRatio: ratioValue, proceedAt1_5x: ratioValue === null ? null : ratioValue >= 1.5, killNoDifference: noDifference };
}

function segment4Test(rows) {
  const signups = rowsFor(rows, 'segment4_signup', 'combined');
  const segment4 = signups.filter((row) => get(row, 'payer_qualified', 'payerQualified') === true
    && get(row, 'has_review_trigger', 'hasReviewTrigger') === false
    && get(row, 'has_job_search_trigger', 'hasJobSearchTrigger') === false
    && get(row, 'has_freelance_trigger', 'hasFreelanceTrigger') === false).length;
  const share = ratio(segment4, signups.length);
  return { signups: signups.length, segment4PayerQualified: segment4, share, killBelow1Percent: share === null ? null : share < 0.01 };
}

function journalTest(rows) {
  const drafts = rowsFor(rows, 'concierge_draft', 'journal');
  const participants = new Set(drafts.map((row) => get(row, 'participant_key', 'participantKey')));
  const approvedLight = drafts.filter((row) => get(row, 'draft_approved', 'draftApproved') === true
    && (get(row, 'edit_fields', 'editFields') || []).every((field) => LIGHT_EDIT_FIELDS.has(field))).length;
  const approvedHeavy = drafts.filter((row) => get(row, 'draft_approved', 'draftApproved') === true
    && (get(row, 'edit_fields', 'editFields') || []).some((field) => !LIGHT_EDIT_FIELDS.has(field))).length;
  const shares = rowsFor(rows, 'concierge_link_share', 'journal').filter((row) => get(row, 'shared_within_14_days', 'sharedWithin14Days') === true);
  const pay = rowsFor(rows, 'concierge_day14_pay_intent', 'journal').filter((row) => Number(get(row, 'intended_price_cents', 'intendedPriceCents')) === 900);
  const lightRate = ratio(approvedLight, drafts.length);
  const shareRate = ratio(new Set(shares.map((row) => get(row, 'participant_key', 'participantKey'))).size, participants.size);
  const payYes = pay.filter((row) => get(row, 'day14_intent', 'day14Intent') === true).length;
  const payRate = ratio(payYes, pay.length);
  return {
    draftsMade: drafts.length, approvedWithLightEditsOnly: approvedLight, approvedWithHeavyEdits: approvedHeavy,
    lightApprovalRate: lightRate,
    linkSharesWithin14Days: rateLine(new Set(shares.map((row) => get(row, 'participant_key', 'participantKey'))).size, participants.size),
    day14PayIntentAt9: rateLine(payYes, pay.length),
    signals: {
      killLightApprovalBelow50Percent: lightRate === null ? null : lightRate < 0.50,
      killLinkShareBelow30Percent: shareRate === null ? null : shareRate < 0.30,
      killPayIntentBelow10Percent: payRate === null ? null : payRate < 0.10,
      proceedPayIntentAt20PercentWithShareAt30Percent: payRate === null || shareRate === null ? null : payRate >= 0.20 && shareRate >= 0.30,
    },
  };
}

export function buildValidationReport(rows) {
  if (!Array.isArray(rows)) throw new TypeError('The report needs stored validation rows.');
  return {
    source: 'validation_records rows only',
    combined: { crossUse: crossUse(rows), price: priceTest(rows), retention: retentionTest(rows), segment4: segment4Test(rows) },
    journal: journalTest(rows),
  };
}

export async function readValidationReport(db) {
  const result = await db.query(`SELECT study, participant_key, event_kind, occurred_at, surface, prompted,
    price_shown_cents, price_chosen, trigger_kind, trigger_at, card_active, paid_after_90_days,
    payer_qualified, has_review_trigger, has_job_search_trigger, has_freelance_trigger,
    draft_approved, edit_fields, shared_with, shared_within_14_days, day14_intent, intended_price_cents
    FROM validation_records ORDER BY study, participant_key, occurred_at, id`);
  return buildValidationReport(result.rows);
}
