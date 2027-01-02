// Deterministic parser for Polish and English job offer text.
// Extracts raw cues and exact quotes only — never makes legal verdicts.
// Note: returns payMin/payMax (not grossMinPay) because gross/net may be unknown.

import { findUnnegatedMatch, hasImmediateNegation } from './negation.js';

const LEFT_BOUNDARY = '(?:^|[\\s(,;:])';
const PL_WORD_END = '(?![a-ząćęłńóśźż])';
const NUMBER_PATTERN = String.raw`(?:\d{1,3}(?:[ \u00a0]\d{3})+(?:[.,]\d{1,2})?|[1-9]\d{0,2}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)`;

const CONTRACT_PATTERNS = [
  { type: 'uop', regex: /umow[aey]\s+o\s+prac[ęe]|(?<![a-z])uop(?![a-z])|employment\s+contract/i },
  { type: 'zlecenie', regex: /umow[aey]\s+zleceni[ae]|(?<![a-z])zleceni[ae](?![a-z])|mandate\s+contract/i },
  { type: 'dzielo', regex: /umow[aey]\s+o\s+dzie[łl]o|o\s+dzie[łl]o|specific[- ]task\s+contract/i },
  { type: 'b2b', regex: /(?<![a-z])b2b(?![a-z])|dzia[łl]alno[śs][ćc]\s+gospodarcz|w[łl]asn[aą]\s+dzia[łl]alno[śs][ćc]|self[- ]employed/i },
];

const PHRASE_PATTERNS = [
  {
    tag: 'age_min_restriction',
    regex:
      /(?<=^|[\s(,])(?:1[89]|2\d)\s*\+(?!\s*(?:z[łl]|pln|h|godz|hr|hour|%|lat\s+do[śs]w|years?\s+(?:of\s+)?exp))|uko[ńn]czon[ye]\s+(?:18|2\d)\s+lat|tylko\s+dla\s+pe[łl]noletnich|pe[łl]noletni[aceh]*|must\s+be\s+(?:at\s+least\s+)?(?:18|2\d)|adults?\s+only/gi,
    negateBefore: new RegExp(`${LEFT_BOUNDARY}(?:nie\\s+wymag\\S*|bez\\s+wymogu|not\\s+only\\s+for)\\s*$`, 'i'),
  },
  {
    tag: 'university_students_only',
    regex:
      /tylko\s+(?:dla\s+)?student[óo]w|statusu?\s+studenta|wy[łl][ąa]cznie\s+studenc[a-ząćęłńóśźż]*|uczelni[ae]\s+wy[żz]sz[a-ząćęłńóśźż]*|university\s+students?\s+only|college\s+students?\s+only/gi,
    negateBefore: new RegExp(`${LEFT_BOUNDARY}(?:nie\\s+wymag\\S*|bez\\s+wymogu|not\\s+requiring|no\\s+need\\s+for)\\s*$`, 'i'),
    negateAfter: /^\s*(?:nie\s+(?:jest\s+)?wymag\S*|nie\s+obowi[ąa]zuje|is\s+not\s+required|not\s+required)/i,
  },
  {
    tag: 'night_work',
    regex:
      /prac[aey]\s+w\s+nocy|zmian[ay]\s+nocn[aey]|nocn[ye]\s+zmian[ay]|night\s+shift|overnight|(?<!\d)(?:22|23):00(?!\d)/gi,
    negateBefore: new RegExp(`${LEFT_BOUNDARY}(?:brak|bez|no)\\s*$`, 'i'),
  },
  {
    tag: 'unpaid_trial',
    regex:
      /bezp[łl]atn[yaei]\s+(?:dzie[ńn]|tydzie[ńn]|okres)\s+pr[óo]bn[yaei]|niep[łl]atn[yaei]\s+(?:dzie[ńn]|tydzie[ńn]|okres)\s+pr[óo]bn[yaei]|unpaid\s+trial/gi,
    negateBefore: new RegExp(`${LEFT_BOUNDARY}(?:brak|bez|no)\\s*$`, 'i'),
  },
  {
    tag: 'upfront_fee',
    regex:
      /wp[łl]at[a-ząćęłńóśźż]*\s+(?:w[łl]asn|wpisow|rejestracyjn)[a-ząćęłńóśźż]*|op[łl]at[a-ząćęłńóśźż]*\s+(?:wpisow|rejestracyjn)[a-ząćęłńóśźż]*|op[łl]at[a-ząćęłńóśźż]*\s+za\s+szkolenie|zestaw\s+startowy|upfront\s+fee|registration\s+fee|starter\s+kit/gi,
    negateBefore: new RegExp(`${LEFT_BOUNDARY}(?:brak|bez|nie\\s+ma|no|without|nie\\s+(?:(?:jest|ma)\\s+)?wymag\\w*|nie\\s+ma\\s+wymog\\w*|bez\\s+wymog\\w*)\\s*$`, 'i'),
  },
  {
    tag: 'commission_only',
    regex:
      /wy[łl][ąa]cznie\s+prowiz(?:j|yj)[a-ząćęłńóśźż]*|tylko\s+prowiz(?:j|yj)[a-ząćęłńóśźż]*|wynagrodzenie\s+prowizyjne|commission[- ]only/gi,
    negateBefore: new RegExp(
      `${LEFT_BOUNDARY}(?:nie\\s+(?:jest\\s+)?|bez\\s+|not\\s+(?:just\\s+|solely\\s+)?)$`,
      'i',
    ),
    negateAfter: /^\s*(?:nie\s+(?:jest|b[ęe]dzie))/i,
  },
  {
    tag: 'self_scheduled',
    regex:
      /sam\s+decydujesz\s+o\s+(?:czasie|miejscu)|dowolne\s+godziny\s+i\s+miejsce|set\s+your\s+own\s+(?:schedule|hours)|own\s+time\s+and\s+place/gi,
    negateBefore: new RegExp(`${LEFT_BOUNDARY}(?:nie\\s+|cannot\\s+|can't\\s+|don't\\s+)$`, 'i'),
  },
  {
    tag: 'employer_control',
    regex:
      /pod\s+kierownictwem|w\s+wyznaczonym\s+(?:miejscu|czasie)|sta[łl]y\s+grafik|obowi[ąa]zkowe\s+godziny|fixed\s+schedule|under\s+(?:direct\s+)?supervision/gi,
  },
];

function parseNumber(raw) {
  if (!raw) return null;
  let normalized = String(raw).replace(/[\s\u00a0]+/g, '');
  if (normalized.includes(',') && normalized.includes('.')) {
    if (normalized.lastIndexOf(',') > normalized.lastIndexOf('.')) {
      normalized = normalized.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = normalized.replace(/,/g, '');
    }
  } else if (/^[1-9]\d{0,2}(?:\.\d{3})+$/.test(normalized)) {
    normalized = normalized.replace(/\./g, '');
  } else {
    normalized = normalized.replace(',', '.');
  }
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

function detectContractTypes(text) {
  const matched = [];
  const contractQuotes = [];
  for (const item of CONTRACT_PATTERNS) {
    const match = findUnnegatedMatch(text, item.regex);
    if (match) {
      matched.push(item.type);
      contractQuotes.push({ type: item.type, quote: match[0].trim() });
    }
  }
  if (matched.length === 1) {
    return { contractType: matched[0], detectedContractTypes: matched, contractAmbiguous: false, contractQuotes };
  }
  if (matched.length > 1) {
    return { contractType: 'unknown', detectedContractTypes: matched, contractAmbiguous: true, contractQuotes };
  }
  return { contractType: 'unknown', detectedContractTypes: [], contractAmbiguous: false, contractQuotes: [] };
}

function detectGrossNet(text) {
  const grossMatch = findUnnegatedMatch(text, /brutto|(?<![a-z])gross(?![a-z])/i);
  const netMatch = findUnnegatedMatch(text, /netto|na\s+r[ęe]k[ęe]|take[- ]home|(?<![a-z])net(?![a-z])/i);
  if (grossMatch && !netMatch) return { value: 'gross', quote: grossMatch[0].trim() };
  if (netMatch && !grossMatch) return { value: 'net', quote: netMatch[0].trim() };
  return { value: 'unknown', quote: null };
}

function detectHourlyPay(text) {
  const numPart = `(?<![\\d.,])(${NUMBER_PATTERN})`;
  const currencyPart = '(?:z[łl]|pln)\\s*(?:(?:brutto|netto|gross|net)\\s*)?';
  // Longest unit forms first so quotes are not truncated ("godzinę" before "godz")
  const unitPart = `(?:\\/\\s*|\\s+(?:na|per|za)\\s+)(?:godzin[ęe]|godz\\.?|hour|hr|h)${PL_WORD_END}`;

  const rangeRegex = new RegExp(`${numPart}\\s*(?:[-–—]|do|to)\\s*${numPart}\\s*${currencyPart}${unitPart}`, 'i');
  const rangeMatch = findUnnegatedMatch(text, rangeRegex);
  if (rangeMatch) {
    const a = parseNumber(rangeMatch[1]);
    const b = parseNumber(rangeMatch[2]);
    if (a !== null && b !== null) {
      return { payType: 'hourly', payMin: Math.min(a, b), payMax: Math.max(a, b), quote: rangeMatch[0].trim() };
    }
  }

  const singleRegex = new RegExp(`${numPart}\\s*${currencyPart}${unitPart}`, 'i');
  const singleMatch = findUnnegatedMatch(text, singleRegex);
  if (singleMatch) {
    const value = parseNumber(singleMatch[1]);
    if (value !== null) {
      return { payType: 'hourly', payMin: value, payMax: value, quote: singleMatch[0].trim() };
    }
  }

  return null;
}

function detectMonthlyPay(text) {
  const numPart = `(?<![\\d.,])(${NUMBER_PATTERN})`;
  const currencyPart = '(?:z[łl]|pln)\\s*(?:(?:brutto|netto|gross|net)\\s*)?';
  // Longest forms first + trailing boundary so "mieszanina" does NOT match "mies"
  const unitPart =
    `(?:\\/\\s*|\\s+(?:na|per|za)\\s+|\\s+)(?:miesi[ęe]cznie|miesi[aą]c|mies\\.?|m-c|mc|monthly|month|mo)${PL_WORD_END}`;

  const rangeRegex = new RegExp(`${numPart}\\s*(?:[-–—]|do|to)\\s*${numPart}\\s*${currencyPart}${unitPart}`, 'i');
  const rangeMatch = findUnnegatedMatch(text, rangeRegex);
  if (rangeMatch) {
    const a = parseNumber(rangeMatch[1]);
    const b = parseNumber(rangeMatch[2]);
    if (a !== null && b !== null) {
      return { payType: 'monthly', payMin: Math.min(a, b), payMax: Math.max(a, b), quote: rangeMatch[0].trim() };
    }
  }

  const singleRegex = new RegExp(`${numPart}\\s*${currencyPart}${unitPart}`, 'i');
  const singleMatch = findUnnegatedMatch(text, singleRegex);
  if (singleMatch) {
    const value = parseNumber(singleMatch[1]);
    if (value !== null) {
      return { payType: 'monthly', payMin: value, payMax: value, quote: singleMatch[0].trim() };
    }
  }

  return null;
}

function detectPay(text) {
  const hourly = detectHourlyPay(text);
  const monthly = detectMonthlyPay(text);
  const detectedPayOptions = [hourly, monthly].filter(Boolean);

  if (detectedPayOptions.length === 1) {
    return {
      payType: detectedPayOptions[0].payType,
      payMin: detectedPayOptions[0].payMin,
      payMax: detectedPayOptions[0].payMax,
      payQuote: detectedPayOptions[0].quote,
      detectedPayOptions,
      payAmbiguous: false,
    };
  }
  if (detectedPayOptions.length > 1) {
    return {
      payType: 'unknown',
      payMin: null,
      payMax: null,
      payQuote: null,
      detectedPayOptions,
      payAmbiguous: true,
    };
  }
  return {
    payType: 'unknown',
    payMin: null,
    payMax: null,
    payQuote: null,
    detectedPayOptions: [],
    payAmbiguous: false,
  };
}

function detectWeeklyHours(text) {
  const match = findUnnegatedMatch(
    text,
    new RegExp(
      `(?<![\\d.,])(\\d{1,3}(?:[.,]\\d{1,2})?)\\s*(?:godzin[yęe]?|godz\\.?|hours?|hrs?|h)(?:\\s*\\/\\s*|\\s+(?:na|per|w)\\s+|\\s+)(?:tygodniowo|tydzie[ńn]|tydz\\.?|tyg\\.?|week|wk)${PL_WORD_END}`,
      'i',
    ),
  );
  return match ? { value: parseNumber(match[1]), quote: match[0].trim() } : { value: null, quote: null };
}

function detectFte(text) {
  const patterns = [
    { value: 0.25, regex: /1\/4\s*etatu|quarter[- ]time/i },
    { value: 0.5, regex: /1\/2\s*etatu|p[óo][łl]\s*etatu|half[- ]time/i },
    { value: 0.75, regex: /3\/4\s*etatu/i },
    {
      value: 1.0,
      regex: /(?<!nie\s)(?<!nie)(?<!not\s)(?<!non[- ])(?:pe[łl]ny\s*etat|full[- ]time)/i,
      negateBefore: new RegExp(`${LEFT_BOUNDARY}(?:nie\\s+jest\\s+(?:(?:to|na)\\s+)?|not\\s+(?:a\\s+)?|no\\s+)$`, 'i'),
    },
  ];
  for (const item of patterns) {
    const match = findUnnegatedMatch(text, item.regex);
    if (!match || match.index === undefined) continue;
    if (item.negateBefore) {
      const before = text.slice(Math.max(0, match.index - 30), match.index);
      if (item.negateBefore.test(before)) continue;
    }
    return { value: item.value, quote: match[0].trim() };
  }
  return { value: null, quote: null };
}

function detectPhrases(text) {
  const found = [];
  for (const pattern of PHRASE_PATTERNS) {
    for (const match of text.matchAll(pattern.regex)) {
      if (match.index === undefined) continue;

      const before = text.slice(Math.max(0, match.index - 35), match.index);
      const after = text.slice(match.index + match[0].length, match.index + match[0].length + 35);

      if (hasImmediateNegation(before)) continue;
      if (pattern.negateBefore && pattern.negateBefore.test(before)) continue;
      if (pattern.negateAfter && pattern.negateAfter.test(after)) continue;

      found.push({
        tag: pattern.tag,
        quote: match[0].trim(),
      });
    }
  }
  return found;
}

export function parseOfferText(rawText) {
  const text = typeof rawText === 'string' ? rawText : '';
  const contract = detectContractTypes(text);
  const pay = detectPay(text);
  const grossNet = detectGrossNet(text);
  const weeklyHours = detectWeeklyHours(text);
  const fte = detectFte(text);
  const matchedPhrases = detectPhrases(text);
  const hasTag = (tag) => matchedPhrases.some((item) => item.tag === tag);

  return {
    contractType: contract.contractType,
    detectedContractTypes: contract.detectedContractTypes,
    contractAmbiguous: contract.contractAmbiguous,
    payType: pay.payType,
    payMin: pay.payMin,
    payMax: pay.payMax,
    detectedPayOptions: pay.detectedPayOptions,
    payAmbiguous: pay.payAmbiguous,
    grossNetExplicit: grossNet.value,
    weeklyHours: weeklyHours.value,
    uopFte: fte.value,
    commissionOnly: hasTag('commission_only') ? true : null,
    selfScheduled: hasTag('self_scheduled') ? true : null,
    quotes: {
      contract: contract.contractQuotes,
      pay: pay.payQuote,
      grossNet: grossNet.quote,
      weeklyHours: weeklyHours.quote,
      uopFte: fte.quote,
    },
    matchedPhrases,
  };
}