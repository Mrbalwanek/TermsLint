// Deterministic parser for Polish and English scholarship posts/regulations.
// It extracts evidence quotes; it does not decide eligibility by itself.

import { hasImmediateNegation } from './negation.js';

const PL_MONTHS = {
  stycznia: '01', styczen: '01', 'styczeń': '01',
  lutego: '02', luty: '02',
  marca: '03', marzec: '03',
  kwietnia: '04', kwiecien: '04', 'kwiecień': '04',
  maja: '05', maj: '05',
  czerwca: '06', czerwiec: '06',
  lipca: '07', lipiec: '07',
  sierpnia: '08', sierpien: '08', 'sierpień': '08',
  'września': '09', wrzesnia: '09', 'wrzesień': '09', wrzesien: '09',
  'października': '10', pazdziernika: '10', 'październik': '10', pazdziernik: '10',
  listopada: '11', listopad: '11',
  grudnia: '12', grudzien: '12', 'grudzień': '12',
};

const EN_MONTHS = {
  january: '01', jan: '01',
  february: '02', feb: '02',
  march: '03', mar: '03',
  april: '04', apr: '04',
  may: '05',
  june: '06', jun: '06',
  july: '07', jul: '07',
  august: '08', aug: '08',
  september: '09', sept: '09', sep: '09',
  october: '10', oct: '10',
  november: '11', nov: '11',
  december: '12', dec: '12',
};

const DOC_PATTERNS = [
  {
    id: 'application_form',
    regex: /formularz\s+zg[łl]oszeniow[a-ząćęłńóśźż]*|application\s+form/gi,
  },
  {
    id: 'income_proof',
    regex: /za[śs]wiadczeni[ae]\s+o\s+dochod(?:ach|owi|u|zie)?\b|pit-\d+|income\s+(?:proof|certificate|statement)|proof\s+of\s+income/gi,
  },
  {
    id: 'transcript',
    regex: /[śs]wiadectw[a-ząćęłńóśźż]*|wykaz\s+ocen|karta\s+ocen|transcript|academic\s+record/gi,
  },
  {
    id: 'motivation_letter',
    regex: /list\s+motywacyjny|esej|motivation\s+letter|personal\s+statement|essay|cover\s+letter/gi,
  },
  {
    id: 'recommendation',
    regex: /list\s+rekomendacyjny|opinia\s+wychowawcy|rekomendacj[a-ząćęłńóśźż]*|recommendation\s+letter|letter\s+of\s+recommendation/gi,
  },
  {
    id: 'enrollment_cert',
    regex: /za[śs]wiadczeni[ae]\s+(?:ze\s+szko[łl]y|o\s+statusie\s+ucznia|z\s+uczelni)|legitymacj[a-ząćęłńóśźż]*|enrollment\s+certificate|certificate\s+of\s+enrollment|student\s+certificate/gi,
  },
];

const ELIGIBILITY_PATTERNS = [
  {
    tag: 'university_only',
    regex: /wy[łl][ąa]cznie\s+dla\s+student[óo]w|tylko\s+(?:dla\s+)?student[óo]w|university\s+students?\s+only|college\s+students?\s+only|undergraduate\s+only/gi,
  },
  {
    tag: 'high_school_only',
    regex: /uczni(?:owie|ów)\s+szk[óo][łl]\s+[śs]rednich|szk[óo][łl]\s+ponadpodstawowych|licealist[óo]w|high\s+school\s+students?\s+only|secondary\s+school\s+students?\s+only/gi,
  },
  {
    tag: 'education_status_required',
    regex: /uczni(?:owie|ów)\s+szk[óo][łl]\s+(?:podstawowych|ponadpodstawowych)/gi,
  },
  {
    tag: 'age_18_plus',
    regex: /(?<!\d)18\s*\+(?!\s*(?:z[łl]|pln|eur|usd|%))|uko[ńn]czon[ye]\s+18\s+lat|must\s+be\s+(?:at\s+least\s+)?18(?:\s+or\s+older)?|18\s+years?\s+or\s+older|(?:tylko|wy[łl][ąa]cznie)\s+(?:dla\s+)?pe[łl]noletni[a-ząćęłńóśźż]*|wymag(?:ana|any|ane|anej)\s+pe[łl]noletnioś[ci]+|pe[łl]noletni[a-ząćęłńóśźż]*\s+(?:kandydat|osoba|ucze[ńn]|student)[a-ząćęłńóśźż]*\s+(?:musi|powinien|powinna)/gi,
  },
  {
    tag: 'income_limit_mentioned',
    regex: /kryterium\s+dochodow[a-ząćęłńóśźż]*|doch[óo]d(?:\s+[a-ząćęłńóśźż]+){0,5}\s+na\s+osob[ęeaiuy]|doch[óo]d\s+na\s+osob[ęeaiuy]|financial\s+need|income\s+(?:limit|threshold)/gi,
  },
];

const MONTHS = { ...PL_MONTHS, ...EN_MONTHS };
const NUMBER_PATTERN = String.raw`(?:\d{1,3}(?:[ \u00a0]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)`;
const PERIOD_PATTERN = String.raw`(?:miesi[ęe]cznie|miesi[aą]c|mies\.?|months?(?:ly)?|mo|rocznie|rok|years?(?:ly)?|yr|cash|one[- ]time|jednoraz[a-ząćęłńóśźż]*)`;
const PERIOD_SUFFIX = String.raw`(?:\s*(?:\/\s*|\s+(?:na|per|za)\s+|\s+)(?<period>${PERIOD_PATTERN})(?![a-ząćęłńóśźż]))?`;

function pad2(n) {
  return String(n).padStart(2, '0');
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isValidIsoDate(iso) {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function hasDeadlineNegation(before) {
  return hasImmediateNegation(before)
    || /(?:^|[\s(,;:])(?:(?:nie|bez)\s+(?:ma\s+)?terminu|no\s+deadline|not\s+a\s+deadline)\s*$/i.test(before);
}

function parseNumber(raw) {
  if (!raw) return null;
  let normalized = raw.replace(/[\s\u00a0]+/g, '');
  if (normalized.includes(',') && normalized.includes('.')) {
    if (normalized.lastIndexOf(',') > normalized.lastIndexOf('.')) {
      normalized = normalized.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = normalized.replace(/,/g, '');
    }
  } else {
    normalized = normalized.replace(',', '.');
  }
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

function extractDeadlines(text) {
  const found = [];
  const seen = new Set();
  const isNegated = (match) => hasDeadlineNegation(
    text.slice(Math.max(0, match.index - 35), match.index),
  );
  const pushDate = (iso, quote) => {
    if (!isValidIsoDate(iso) || seen.has(iso)) return;
    seen.add(iso);
    found.push({ date: iso, quote: quote.trim() });
  };

  for (const m of text.matchAll(/(?<!\d)(\d{4})-(\d{2})-(\d{2})(?!\d)/g)) {
    if (isNegated(m)) continue;
    pushDate(`${m[1]}-${m[2]}-${m[3]}`, m[0]);
  }
  for (const m of text.matchAll(/(?<!\d)(\d{1,2})\.(\d{1,2})\.(\d{4})(?!\d)/g)) {
    if (isNegated(m)) continue;
    pushDate(`${m[3]}-${pad2(m[2])}-${pad2(m[1])}`, m[0]);
  }
  for (const m of text.matchAll(/(?<!\d)(\d{1,2})-(\d{1,2})-(\d{4})(?!\d)/g)) {
    if (isNegated(m)) continue;
    pushDate(`${m[3]}-${pad2(m[2])}-${pad2(m[1])}`, m[0]);
  }

  const monthKeys = Object.keys(MONTHS)
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp)
    .join('|');
  const dayMonthRegex = new RegExp(
    `(?<!\\d)(\\d{1,2})\\s+(${monthKeys})\\.?\\s+(\\d{4})(?!\\d)`,
    'gi',
  );
  for (const m of text.matchAll(dayMonthRegex)) {
    if (isNegated(m)) continue;
    const month = MONTHS[m[2].toLowerCase()];
    if (month) pushDate(`${m[3]}-${month}-${pad2(m[1])}`, m[0]);
  }

  const monthDayRegex = new RegExp(
    `(?<![A-Za-z])(${monthKeys})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})(?!\\d)`,
    'gi',
  );
  for (const m of text.matchAll(monthDayRegex)) {
    if (isNegated(m)) continue;
    const month = MONTHS[m[1].toLowerCase()];
    if (month) pushDate(`${m[3]}-${month}-${pad2(m[2])}`, m[0]);
  }
  return found;
}

function normalizePeriod(rawPeriod) {
  const period = (rawPeriod || '').toLowerCase();
  if (/^(?:mies|month|mo)/.test(period)) return 'monthly';
  if (/^(?:rok|rocz|year|yr)/.test(period)) return 'yearly';
  return 'one_time_or_unspecified';
}

function normalizeCurrency(rawCurrency) {
  const currency = rawCurrency.toLowerCase();
  if (currency === '€' || currency === 'eur') return 'EUR';
  if (currency === '$' || currency === 'usd') return 'USD';
  return 'PLN';
}

function textContext(text, index, length, sentence = false) {
  const before = text.slice(0, index);
  const after = text.slice(index + length);
  const beforeMarkers = sentence
    ? ['.', '!', '?', '\n']
    : ['.', '!', '?', ';', ',', '\n'];
  const afterMarkers = beforeMarkers;
  let start = 0;
  for (const marker of beforeMarkers) {
    start = Math.max(start, before.lastIndexOf(marker) + 1);
  }
  let end = text.length;
  for (const marker of afterMarkers) {
    const next = after.indexOf(marker);
    if (next >= 0) end = Math.min(end, index + length + next);
  }
  return {
    before: text.slice(start, index),
    after: text.slice(index + length, end),
    full: text.slice(start, end),
  };
}

function isIncomeAmountContext(context) {
  return /doch[óo]d|dochod|kryterium\s+dochod|limit\s+dochod|gospodarstw|na\s+osob[ęeaiuy]|income|financial\s+need|per\s+person/i.test(context.full);
}

function inferPeriod(context) {
  // Do not let a period attached to one coordinated amount leak onto its
  // neighbours ("500 zł i 600 zł miesięcznie").
  const conjunction = /\s+(?:i|oraz|and|or)\s+/i;
  const before = context.before.split(conjunction).pop() || '';
  const after = context.after.split(conjunction)[0] || '';
  const localContext = `${before} ${after}`;
  if (/miesi[ęe]czne\s+(?:stawki|kwoty|wyp[łl]aty)|stawki\s+miesi[ęe]czne|miesi[ęe]cznie|monthly|per\s+month/i.test(localContext)) {
    return 'monthly';
  }
  if (/roczn[ey]\s+(?:stawki|kwoty|wyp[łl]aty)|stawki\s+roczne|rocznie|yearly|per\s+year/i.test(localContext)) {
    return 'yearly';
  }
  return 'one_time_or_unspecified';
}

function extractAmounts(text) {
  const found = [];
  const occupiedRanges = [];
  const rangeSeparator = String.raw`(?:\s*[-–—]\s*|\s+to\s+)`;
  const rangeSuffixRegex = new RegExp(
    `(?<![\\d.,])(?<min>${NUMBER_PATTERN})${rangeSeparator}(?<max>${NUMBER_PATTERN})\\s*(?<currency>z[łl]|pln|eur|usd|€|\\$)(?![a-ząćęłńóśźż])${PERIOD_SUFFIX}`,
    'gi',
  );
  const rangePrefixRegex = new RegExp(
    `(?<![\\w$])(?<currency>z[łl]|pln|eur|usd|€|\\$)\\s*(?<min>${NUMBER_PATTERN})${rangeSeparator}(?<max>${NUMBER_PATTERN})(?![a-ząćęłńóśźż])${PERIOD_SUFFIX}`,
    'gi',
  );
  const suffixRegex = new RegExp(
    `(?<![\\d.,])(?<value>${NUMBER_PATTERN})\\s*(?<currency>z[łl]|pln|eur|usd|€|\\$)(?![a-ząćęłńóśźż])${PERIOD_SUFFIX}`,
    'gi',
  );
  const prefixRegex = new RegExp(
    `(?<![\\w$])(?<currency>z[łl]|pln|eur|usd|€|\\$)\\s*(?<value>${NUMBER_PATTERN})(?![a-ząćęłńóśźż])${PERIOD_SUFFIX}`,
    'gi',
  );

  const addAmount = (match, isRange = false) => {
    const before = text.slice(Math.max(0, match.index - 35), match.index);
    if (hasImmediateNegation(before)) return;
    const context = textContext(text, match.index, match[0].length, isRange);
    if (isIncomeAmountContext(context)) return;
    const firstValue = isRange ? parseNumber(match.groups.min) : null;
    const secondValue = parseNumber(isRange ? match.groups.max : match.groups.value);
    if (secondValue === null || (isRange && firstValue === null)) return;
    const value = isRange ? Math.max(firstValue, secondValue) : secondValue;
    const period = match.groups.period
      ? normalizePeriod(match.groups.period)
      : inferPeriod(context);
    const amount = {
      value,
      currency: normalizeCurrency(match.groups.currency),
      period,
      quote: match[0].trim(),
    };
    if (isRange) {
      amount.minValue = Math.min(firstValue, secondValue);
      amount.maxValue = Math.max(firstValue, secondValue);
      amount.isRange = true;
    }
    found.push({ index: match.index, amount });
  };

  // Capture a complete range before the single-amount expressions so only its
  // upper bound is not mistaken for an unrelated one-time payment.
  for (const regex of [rangeSuffixRegex, rangePrefixRegex]) {
    for (const match of text.matchAll(regex)) {
      occupiedRanges.push({ start: match.index, end: match.index + match[0].length });
      addAmount(match, true);
    }
  }

  for (const [regex, isPrefix] of [[suffixRegex, false], [prefixRegex, true]]) {
    for (const match of text.matchAll(regex)) {
      if (occupiedRanges.some(({ start, end }) => match.index < end && match.index + match[0].length > start)) {
        continue;
      }
      // Do not interpret the currency at the end of "18 zł" as a prefix
      // for the next number in "18 zł 18%".
      const isSymbolCurrency = match.groups.currency === '$' || match.groups.currency === '€';
      const precedingNumber = text.slice(0, match.index).match(/(\d+)\s*$/);
      const precedingIsYear = precedingNumber && /^(?:19|20)\d{2}$/.test(precedingNumber[1]);
      if (isPrefix && !isSymbolCurrency && precedingNumber && !precedingIsYear) continue;

      const normalizedValue = match.groups.value.replace(/[\s\u00a0]/g, '');
      const isYearLikeValue = /^(?:19|20)\d{2}$/.test(normalizedValue);
      const followedByNumber = /^\s*\d/.test(text.slice(match.index + match[0].length));
      if (!isPrefix && isYearLikeValue && followedByNumber) continue;
      addAmount(match);
    }
  }

  found.sort((a, b) => a.index - b.index);
  return found.map(({ amount }) => amount);
}

function extractMinGpa(text) {
  const regex = /(?:[śs]redni[aąe](?:\s+ocen)?|gpa|average\s+(?:grade|score)|minimum\s+average)[^0-9]{0,30}(\d+(?:[.,]\d{1,2})?)(?:\s*\/\s*\d+(?:[.,]\d{1,2})?)?/gi;
  for (const match of text.matchAll(regex)) {
    const before = text.slice(Math.max(0, match.index - 35), match.index);
    if (hasImmediateNegation(before)) continue;
    const quote = match[0].trim();
    if (/(?:miesi|month|amount|kwot|z[łl]|pln|eur|usd|€|\$)/i.test(quote)) continue;
    const value = parseNumber(match[1]);
    // GPA and school-average scales are normally at most 10. Larger numbers
    // are more likely to be an amount or a year, not a GPA requirement.
    if (value !== null && value <= 10) return { value, quote };
  }
  return { value: null, quote: null };
}

function isApplicationFormContext(text, match) {
  if (/application\s+form|formularz\s+zg[łl]oszeniow/i.test(match[0])) return true;
  const before = text.slice(0, match.index);
  const clauseStart = Math.max(
    before.lastIndexOf('.'),
    before.lastIndexOf(';'),
    before.lastIndexOf('\n'),
  ) + 1;
  const clause = before.slice(clauseStart);
  if (/(?:sk[łl]adania|z[łl]o[żz]enia|sk[łl]adanie|z[łl]o[żz]enie)\s*$/i.test(clause)) {
    return false;
  }
  if (/(?:wymagane\s+dokumenty|dokumenty\s*:|required\s+documents?|documents?\s*:)/i.test(clause)) {
    return true;
  }
  if (/(?:podpisany|podpisana)\s+$/i.test(clause)) return true;
  const after = text.slice(match.index + match[0].length, match.index + match[0].length + 100);
  return /^\s+(?:należy|nalezy|można|mozna|trzeba)/i.test(after);
}

function extractDocs(text) {
  const docs = [];
  const seen = new Set();
  for (const item of DOC_PATTERNS) {
    const regex = new RegExp(item.regex.source, item.regex.flags);
    const matches = item.id === 'application_form'
      ? [
          ...text.matchAll(/wnios(?:ek|ku|kę|ków|kow|ki)(?![a-ząćęłńóśźż])/gi),
          ...text.matchAll(regex),
        ]
      : text.matchAll(regex);
    for (const match of matches) {
      if (seen.has(item.id)) break;
      if (item.id === 'application_form' && !isApplicationFormContext(text, match)) continue;
      seen.add(item.id);
      docs.push({ id: item.id, quote: match[0].trim() });
    }
  }
  return docs;
}

function extractEligibility(text) {
  const cues = [];
  const seenTags = new Set();
  for (const item of ELIGIBILITY_PATTERNS) {
    const regex = new RegExp(item.regex.source, item.regex.flags);
    for (const match of text.matchAll(regex)) {
      const before = text.slice(Math.max(0, match.index - 35), match.index);
      if (hasImmediateNegation(before)) continue;
      if (item.tag === 'high_school_only') {
        const context = textContext(text, match.index, match[0].length, true);
        const includesPrimary = /szk[óo][łl]\s+podstawowych/i.test(context.full);
        const includesUpperSecondary = /szk[óo][łl]\s+ponadpodstawowych/i.test(context.full);
        if (includesPrimary && includesUpperSecondary) continue;
      }
      if (seenTags.has(item.tag)) continue;
      seenTags.add(item.tag);
      cues.push({ tag: item.tag, quote: match[0].trim() });
    }
  }
  return cues;
}

export function parseScholarshipText(rawText) {
  const text = typeof rawText === 'string' ? rawText : '';
  const minGpa = extractMinGpa(text);
  return {
    deadlines: extractDeadlines(text),
    amounts: extractAmounts(text),
    minGpa: minGpa.value,
    minGpaQuote: minGpa.quote,
    requiredDocs: extractDocs(text),
    eligibilityCues: extractEligibility(text),
  };
}