// Shared helpers for recognizing immediate negation in provider-supplied text.
// They only suppress a cue when the negation directly precedes it; they do not
// remove later positive clauses such as "nie X, ale Y".
const IMMEDIATE_NEGATION = /(?:^|[\s(,;:])(?:(?:nie|bez)\s+(?:(?:jest|ma)\s+(?:to\s+)?)?|(?:not|no)\s+(?:is\s+(?:to\s+)?)?(?:a\s+)?)$/i;
const NEGATED_QUALIFIER = /(?:^|[\s(,;:])(?:nie|bez)\s+(?:tylko|wy[łl][ąa]cznie)(?:\s+dla)?\s*$/i;

export function hasImmediateNegation(before) {
  const value = String(before ?? '');
  return IMMEDIATE_NEGATION.test(value) || NEGATED_QUALIFIER.test(value);
}

export function findUnnegatedMatch(text, regex) {
  if (typeof text !== 'string') return null;
  const flags = regex.flags.includes('g') ? regex.flags : `${regex.flags}g`;
  for (const match of text.matchAll(new RegExp(regex.source, flags))) {
    const before = text.slice(Math.max(0, match.index - 35), match.index);
    if (!hasImmediateNegation(before)) return match;
  }
  return null;
}