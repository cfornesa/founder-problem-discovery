export const REQUIRED_FEED_CARDS = 4;

const hasText = (value) => typeof value === 'string' && value.trim().length > 0;

function hasWebLink(value) {
  try { return ['http:', 'https:'].includes(new URL(value).protocol); } catch { return false; }
}

export function isFeedCard(card) {
  if (!card || !['title', 'whoHasIt', 'statement', 'direction', 'deliverable', 'firstMove'].every((field) => hasText(card[field]))) return false;
  if (!Array.isArray(card.gateFacts) || !card.gateFacts.length) return false;
  if (!Array.isArray(card.sources) || !card.sources.some((source) => hasText(source?.title) && hasWebLink(source.link))) return false;
  return Array.isArray(card.options) && card.options.length === 3
    && ['strong', 'unusual', 'wild'].every((role) => card.options.some((option) => option?.role === role && hasText(option.text)));
}
