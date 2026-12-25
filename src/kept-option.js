export function keptByDecisionOrRating(kind, selectedOptionId, optionId, origin, rating) {
  if (kind === 'pick') return selectedOptionId === optionId;
  if (kind === 'own') return selectedOptionId === optionId && origin === 'user';
  return kind == null && (rating === 4 || rating === 5);
}
