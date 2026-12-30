// Deterministic rule engine for TermsLint (browser- and Node-compatible).
// Evaluates parsed/overridden job offer data against rules/pl.json.
// Never uses AI and never claims "no_flags_found" means "safe" or legally verified.

import { parseOfferText } from './parser.js';
import { trimRelatedListings } from './web.js';

const CONTRACT_TYPES = new Set(['uop', 'zlecenie', 'dzielo', 'b2b', 'unknown']);
const PAY_TYPES = new Set(['hourly', 'monthly', 'unknown']);
const GROSS_NET_TYPES = new Set(['gross', 'net', 'unknown']);
const EDUCATION_STATUSES = new Set([
  'high_school',
  'university_student',
  'phd_or_postgrad',
  'gap_between_degrees',
  'not_a_student',
  'unknown',
]);
const FTE_VALUES = new Set([0.25, 0.5, 0.75, 1]);
const OVERRIDE_ALIASES = { grossMinPay: 'payMin', grossMaxPay: 'payMax' };
const OVERRIDE_KEYS = new Set([
  'contractType',
  'payType',
  'payMin',
  'payMax',
  'grossNetExplicit',
  'weeklyHours',
  'uopFte',
  'commissionOnly',
  'selfScheduled',
  ...Object.keys(OVERRIDE_ALIASES),
]);
const CONTEXT_BOOLEAN_FIELDS = [
  'under26ForZus',
  'under26ForPit',
  'isOwnEmployerOrBeneficiary',
  'annualQualifyingIncomeWithinLimit',
  'singleContractUpTo200PLN',
  'isNonEmployeeContractor',
  'isNonResidentFlatTax',
];

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function isMissing(value) {
  return value === null || value === undefined || value === 'unknown';
}

function isNonNegativeNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function validateOverrides(overrides) {
  if (overrides === undefined || overrides === null) return [];
  if (!isObject(overrides)) return ['overrides must be an object.'];

  const errors = [];
  for (const [key, value] of Object.entries(overrides)) {
    if (!OVERRIDE_KEYS.has(key)) {
      errors.push(`Unknown override field: ${key}.`);
      continue;
    }
    if (value === undefined) {
      errors.push(`${key} override must be omitted or null, not undefined.`);
      continue;
    }
    if (value === null) continue;

    if (key === 'contractType' && !CONTRACT_TYPES.has(value)) {
      errors.push(`Invalid contractType override: ${value}.`);
    } else if (key === 'payType' && !PAY_TYPES.has(value)) {
      errors.push(`Invalid payType override: ${value}.`);
    } else if (key === 'grossNetExplicit' && !GROSS_NET_TYPES.has(value)) {
      errors.push(`Invalid grossNetExplicit override: ${value}.`);
    } else if (['payMin', 'payMax', 'grossMinPay', 'grossMaxPay', 'weeklyHours'].includes(key) && !isNonNegativeNumber(value)) {
      errors.push(`${key} override must be a finite non-negative number or null.`);
    } else if (key === 'uopFte' && !FTE_VALUES.has(value)) {
      errors.push('uopFte override must be 0.25, 0.5, 0.75, 1, or null.');
    } else if (['commissionOnly', 'selfScheduled'].includes(key) && typeof value !== 'boolean') {
      errors.push(`${key} override must be a boolean or null.`);
    }
  }

  for (const [alias, canonical] of Object.entries(OVERRIDE_ALIASES)) {
    if (hasOwn(overrides, alias) && hasOwn(overrides, canonical)) {
      errors.push(`Use only ${canonical}; ${alias} is a deprecated alias.`);
    }
  }
  return errors;
}

function normalizeOverrides(overrides) {
  const errors = validateOverrides(overrides);
  if (errors.length > 0) return { errors };
  if (!isObject(overrides)) return { overrides: {} };

  const normalized = { ...overrides };
  for (const [alias, canonical] of Object.entries(OVERRIDE_ALIASES)) {
    if (!hasOwn(normalized, alias)) continue;
    normalized[canonical] = normalized[alias];
    delete normalized[alias];
  }
  return { overrides: normalized };
}

function validateContext(context) {
  const errors = [];
  if (!isObject(context)) return ['context must be an object.'];

  for (const key of CONTEXT_BOOLEAN_FIELDS) {
    if (hasOwn(context, key) && context[key] !== null && context[key] !== undefined && typeof context[key] !== 'boolean') {
      errors.push(`${key} must be a boolean or null.`);
    }
  }
  if (
    hasOwn(context, 'educationStatus') &&
    context.educationStatus !== null &&
    context.educationStatus !== undefined &&
    !EDUCATION_STATUSES.has(context.educationStatus)
  ) {
    errors.push(`Invalid educationStatus: ${context.educationStatus}.`);
  }
  return errors;
}

function isUnhandledContractPayCombo(contractType, payType) {
  return (
    contractType === 'b2b' ||
    (contractType === 'uop' && payType === 'hourly') ||
    (contractType === 'zlecenie' && payType === 'monthly') ||
    (contractType === 'dzielo' && payType === 'monthly')
  );
}

function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function parseIsoParts(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return { y, m, d };
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function nthBirthdayIso(dobIso, n) {
  const { y, m, d } = parseIsoParts(dobIso);
  const targetYear = y + n;
  // Handle Feb 29 born in leap year -> Feb 28 in non-leap years
  if (m === 2 && d === 29) {
    const isLeap = (targetYear % 4 === 0 && targetYear % 100 !== 0) || targetYear % 400 === 0;
    return `${targetYear}-02-${isLeap ? '29' : '28'}`;
  }
  return `${targetYear}-${pad2(m)}-${pad2(d)}`;
}

function computeAgeYears(dobIso, refIso) {
  const dob = parseIsoParts(dobIso);
  const ref = parseIsoParts(refIso);
  let age = ref.y - dob.y;
  if (ref.m < dob.m || (ref.m === dob.m && ref.d < dob.d)) age -= 1;
  return age;
}

const WORK_DATE_MODE_ALIASES = {
  exact: 'exact',
  range: 'range',
  approximate: 'range',
  this_week: 'this_week',
  thisweek: 'this_week',
  this_month: 'this_month',
  thismonth: 'this_month',
  next_month: 'next_month',
  nextmonth: 'next_month',
  earlier: 'earlier',
  earlier_2026: 'earlier',
  later: 'later',
  later_2028_plus: 'later',
  not_sure: 'not_sure',
  not_sure_yet: 'not_sure',
  unknown: 'not_sure',
};

function normalizeWorkDateMode(value) {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toLowerCase().replace(/-/g, '_').replace(/\s+/g, '_');
  return WORK_DATE_MODE_ALIASES[normalized] || null;
}

function normalizeWorkDateRange(range) {
  if (!isObject(range)) return null;
  const start = range.start ?? range.from;
  const end = range.end ?? range.to ?? null;
  if (!isValidIsoDate(start)) return null;
  if (end !== null && !isValidIsoDate(end)) return null;
  if (end !== null && start > end) return null;
  return { start, end, openEnded: end === null || range.openEnded === true };
}

function addDaysIso(iso, days) {
  const { y, m, d } = parseIsoParts(iso);
  const date = new Date(Date.UTC(y, m - 1, d));
  date.setUTCDate(date.getUTCDate() + days);
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

function firstDayOfMonth(iso) {
  return `${iso.slice(0, 7)}-01`;
}

function lastDayOfMonth(iso) {
  const { y, m } = parseIsoParts(iso);
  const nextMonth = new Date(Date.UTC(y, m, 1));
  return addDaysIso(`${nextMonth.getUTCFullYear()}-${pad2(nextMonth.getUTCMonth() + 1)}-01`, -1);
}

function todayForWorkDate(context) {
  const supplied = context.today ?? context.currentDate;
  if (supplied !== undefined && supplied !== null && supplied !== '') {
    return isValidIsoDate(supplied) ? supplied : null;
  }
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

function resolveRelativeWorkDateRange(mode, context) {
  const today = todayForWorkDate(context);
  if (!today) return null;
  if (mode === 'this_week') {
    // Seven calendar days including today: today through today + 6 days.
    return { start: today, end: addDaysIso(today, 6), openEnded: false };
  }
  if (mode === 'this_month') {
    return { start: firstDayOfMonth(today), end: lastDayOfMonth(today), openEnded: false };
  }
  if (mode === 'next_month') {
    const next = addDaysIso(lastDayOfMonth(today), 1);
    return { start: firstDayOfMonth(next), end: lastDayOfMonth(next), openEnded: false };
  }
  if (mode === 'earlier') {
    // The requested dropdown label is Earlier (2026): earlier in 2026.
    const start = '2026-01-01';
    const yesterday = addDaysIso(today, -1);
    if (yesterday < start) return null;
    const end = yesterday > '2026-12-31' ? '2026-12-31' : yesterday;
    return { start, end, openEnded: false };
  }
  if (mode === 'later') {
    // The requested dropdown label is Later (2028+): an open-ended period.
    return { start: '2028-01-01', end: null, openEnded: true };
  }
  return null;
}

function resolveWorkDateContext(context) {
  const errors = [];
  const rawMode = context.workDateMode
    ?? context.workStartPeriod
    ?? (context.workDateRange ? 'range' : 'exact');
  const mode = normalizeWorkDateMode(rawMode);
  if (!mode) errors.push(`Invalid workDateMode: ${rawMode}.`);

  const hasRange = context.workDateRange !== undefined
    && context.workDateRange !== null
    && context.workDateRange !== '';
  let range = hasRange ? normalizeWorkDateRange(context.workDateRange) : null;
  if (hasRange && !range) {
    errors.push('workDateRange must contain valid start and end dates in YYYY-MM-DD format, or an open end.');
  }

  if (mode === 'exact') {
    if (!isValidIsoDate(context.workDate)) {
      errors.push('workDate is required in YYYY-MM-DD format.');
    }
  } else if (mode === 'range' && !range) {
    errors.push('workDateRange is required for an approximate work start period.');
  } else if (mode && mode !== 'exact' && mode !== 'not_sure' && mode !== 'range' && !range) {
    range = resolveRelativeWorkDateRange(mode, context);
    if (!range) errors.push('A valid today date or workDateRange is required for this work start period.');
  }

  if (mode === 'not_sure') range = null;

  return {
    ok: errors.length === 0,
    errors,
    mode,
    range,
    workDate: mode === 'exact' ? context.workDate : null,
    isApproximate: mode !== 'exact',
  };
}

function formatWorkDateRange(range) {
  if (!range) return 'not specified';
  return range.openEnded || !range.end
    ? `${range.start} onward`
    : `${range.start} to ${range.end}`;
}

function resolveAgeContext(context) {
  const workDateContext = resolveWorkDateContext(context);
  if (!workDateContext.ok) return { ok: false, errors: workDateContext.errors };

  const errors = [];
  const hasPayoutDate = context.payoutDate !== undefined && context.payoutDate !== null && context.payoutDate !== '';
  if (hasPayoutDate && !isValidIsoDate(context.payoutDate)) {
    errors.push('payoutDate must be in YYYY-MM-DD format.');
  }

  const hasDob = context.dateOfBirth !== undefined && context.dateOfBirth !== null && context.dateOfBirth !== '';
  if (hasDob && !isValidIsoDate(context.dateOfBirth)) {
    errors.push('dateOfBirth must be in YYYY-MM-DD format.');
  }

  if (errors.length > 0) return { ok: false, errors };

  if (workDateContext.isApproximate) {
    return resolveApproximateAgeContext(
      context,
      workDateContext.range,
      hasPayoutDate,
      hasDob,
      workDateContext.mode,
    );
  }

  const workDate = workDateContext.workDate;
  if (hasDob) {
    const computedAge = computeAgeYears(context.dateOfBirth, workDate);
    if (computedAge < 13 || computedAge > 99) {
      return { ok: false, errors: ['Computed age on workDate must be between 13 and 99.'] };
    }
    const birthday26 = nthBirthdayIso(context.dateOfBirth, 26);
    // ZUS (art. 112 KC): ends at the start of the 26th birthday (<)
    const computedZus = workDate < birthday26;
    // PIT Zero (art. 12 § 4 OP / MF explanations): includes the 26th birthday (<=)
    const pitRefDate = hasPayoutDate ? context.payoutDate : null;
    const computedPit = pitRefDate ? pitRefDate <= birthday26 : null;

    if (
      context.ageYearsOnWorkDate !== undefined &&
      context.ageYearsOnWorkDate !== null &&
      context.ageYearsOnWorkDate !== computedAge
    ) {
      errors.push(
        `ageYearsOnWorkDate (${context.ageYearsOnWorkDate}) conflicts with dateOfBirth (${computedAge}).`,
      );
    }
    if (
      context.under26ForZus !== undefined &&
      context.under26ForZus !== null &&
      context.under26ForZus !== computedZus
    ) {
      errors.push('under26ForZus conflicts with dateOfBirth and workDate.');
    }
    if (
      computedPit !== null &&
      context.under26ForPit !== undefined &&
      context.under26ForPit !== null &&
      context.under26ForPit !== computedPit
    ) {
      errors.push('under26ForPit conflicts with dateOfBirth and payoutDate.');
    }
    if (errors.length > 0) return { ok: false, errors };

    return {
      ok: true,
      ageYearsOnWorkDate: computedAge,
      under26ForZus: computedZus,
      under26ForPit: computedPit !== null ? computedPit : (context.under26ForPit ?? null),
      birthday26,
      workDateMode: 'exact',
      workDateRange: null,
      isApproximate: false,
    };
  }

  const age = context.ageYearsOnWorkDate;
  if (!Number.isInteger(age) || age < 13 || age > 99) {
    return { ok: false, errors: ['Provide dateOfBirth or integer ageYearsOnWorkDate between 13 and 99.'] };
  }

  return {
    ok: true,
    ageYearsOnWorkDate: age,
    under26ForZus: typeof context.under26ForZus === 'boolean' ? context.under26ForZus : null,
    under26ForPit: typeof context.under26ForPit === 'boolean' ? context.under26ForPit : null,
    birthday26: null,
    workDateMode: 'exact',
    workDateRange: null,
    isApproximate: false,
  };
}

function resolveApproximateAgeContext(context, range, hasPayoutDate, hasDob, mode) {
  const errors = [];
  const providedAge = context.ageYearsOnWorkDate;
  const hasProvidedAge = providedAge !== undefined && providedAge !== null;
  let age = null;
  let birthday26 = hasDob ? nthBirthdayIso(context.dateOfBirth, 26) : null;
  let under26ForZus = typeof context.under26ForZus === 'boolean' ? context.under26ForZus : null;
  let under26ForPit = typeof context.under26ForPit === 'boolean' ? context.under26ForPit : null;

  if (hasProvidedAge && (!Number.isInteger(providedAge) || providedAge < 13 || providedAge > 99)) {
    return { ok: false, errors: ['Provide dateOfBirth or integer ageYearsOnWorkDate between 13 and 99.'] };
  }
  if (!hasDob && !hasProvidedAge) {
    return { ok: false, errors: ['Provide dateOfBirth or integer ageYearsOnWorkDate between 13 and 99.'] };
  }

  if (hasDob && range) {
    const startAge = computeAgeYears(context.dateOfBirth, range.start);
    const endAge = range.end ? computeAgeYears(context.dateOfBirth, range.end) : null;
    if (startAge < 13 || startAge > 99 || (endAge !== null && (endAge < 13 || endAge > 99))) {
      return { ok: false, errors: ['Computed age on workDate must be between 13 and 99.'] };
    }

    // An open range has no knowable final age. A finite range has one age
    // only when the birthday does not fall inside it.
    age = !range.openEnded && range.end && startAge === endAge ? startAge : null;
    if (age !== null && hasProvidedAge && providedAge !== age) {
      errors.push(
        `ageYearsOnWorkDate (${providedAge}) conflicts with dateOfBirth (${age}).`,
      );
    }

    if (range.end && range.end < birthday26) under26ForZus = true;
    else if (range.start >= birthday26) under26ForZus = false;
    else under26ForZus = null;

    if (
      context.under26ForZus !== undefined &&
      context.under26ForZus !== null &&
      under26ForZus !== null &&
      context.under26ForZus !== under26ForZus
    ) {
      errors.push('under26ForZus conflicts with dateOfBirth and workDate.');
    }
  } else if (hasProvidedAge) {
    // With no exact work date, a manual age remains user-supplied context;
    // it is not used to invent a birthday or a work date.
    age = providedAge;
  }

  if (hasDob && hasPayoutDate) {
    const computedPit = context.payoutDate <= birthday26;
    if (
      context.under26ForPit !== undefined &&
      context.under26ForPit !== null &&
      context.under26ForPit !== computedPit
    ) {
      errors.push('under26ForPit conflicts with dateOfBirth and payoutDate.');
    }
    under26ForPit = computedPit;
  }

  if (errors.length > 0) return { ok: false, errors };

  return {
    ok: true,
    ageYearsOnWorkDate: age,
    under26ForZus,
    under26ForPit,
    birthday26,
    workDateMode: mode,
    workDateRange: range,
    isApproximate: true,
    datePrecision: range ? (range.openEnded ? 'open_range' : 'range') : 'unknown',
  };
}

function findMinWageRule(rules, workDate) {
  return (
    rules.minimumWage.find(
      (entry) => workDate >= entry.effectiveFrom && workDate <= entry.effectiveTo,
    ) || null
  );
}

function getPeriodWageOutcome(offer, rule) {
  if (offer.contractType === 'zlecenie' && offer.payType === 'hourly') {
    const required = rule.hourlyGross;
    if (offer.payMax < required) return { outcome: 'below', required };
    if (offer.payMin < required) return { outcome: 'range', required };
    return { outcome: 'ok', required };
  }
  if (offer.contractType === 'uop' && offer.payType === 'monthly' && offer.uopFte !== null) {
    const required = Math.round(rule.uopMonthlyFullTimeGross * offer.uopFte * 100) / 100;
    if (offer.payMax < required) return { outcome: 'below', required };
    if (offer.payMin < required) return { outcome: 'range', required };
    return { outcome: 'ok', required };
  }
  return { outcome: 'unsupported', required: null };
}

function describePeriodWageRule(offer, rule, outcome, required) {
  const period = rule.effectiveTo
    ? `${rule.effectiveFrom} to ${rule.effectiveTo}`
    : `${rule.effectiveFrom} onward`;
  const unit = offer.payType === 'hourly' ? 'PLN/h' : 'PLN/month';
  const amount = offer.payType === 'hourly' ? required.toFixed(2) : String(required);
  if (outcome === 'ok') return `${period}: OK (minimum ${amount} ${unit}).`;
  if (outcome === 'below') return `${period}: below minimum (${amount} ${unit}).`;
  return `${period}: rate range crosses minimum (${amount} ${unit}).`;
}

function overlappingWageRules(rules, range) {
  const rangeEnd = range.end || '9999-12-31';
  return rules.minimumWage
    .filter((rule) =>
      rule.effectiveFrom <= rangeEnd && (!rule.effectiveTo || rule.effectiveTo >= range.start),
    )
    .sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
}

function hasCompleteWageCoverage(rules, range) {
  // An open-ended period can never be certified against a finite rule set.
  if (!range || range.openEnded || !range.end) return false;
  const relevant = overlappingWageRules(rules, range);
  let cursor = range.start;
  for (const rule of relevant) {
    const ruleStart = rule.effectiveFrom > cursor ? rule.effectiveFrom : cursor;
    const ruleEnd = rule.effectiveTo && rule.effectiveTo < range.end ? rule.effectiveTo : range.end;
    if (ruleStart > cursor) return false;
    if (ruleEnd < cursor) continue;
    if (ruleEnd >= range.end) return true;
    cursor = addDaysIso(ruleEnd, 1);
  }
  return cursor > range.end;
}

function evaluateApproximateMinimumWage({ offer, parsed, overriddenFields, rules, range, mode }) {
  const flags = [];
  const wagePeriodResults = [];
  const needsReview = mode === 'not_sure' || Boolean(range?.openEnded);
  const payQuote = effectivePayQuote(parsed, overriddenFields);
  const grossNetQuote = overriddenFields.includes('grossNetExplicit') ? null : parsed.quotes.grossNet;
  const result = (note = '') => ({ flags, note, needsReview, wagePeriodResults });

  // Not sure yet has no date against which to select a rule. The caller adds
  // a visible work-date review flag even when other offer fields are incomplete.
  if (mode === 'not_sure') return result();
  if (offer.payMin === null || offer.payMax === null || offer.payType === 'unknown') return result();

  if (offer.grossNetExplicit === 'net') {
    flags.push({
      ruleId: 'NET_RATE_CANNOT_COMPARE_DIRECTLY',
      severity: 'review',
      quote: grossNetQuote,
      reason: 'Statutory minimum wages are defined as gross (brutto). Confirm the gross amount.',
      appliesTo: ['uop', 'zlecenie'],
      effectiveFrom: range?.start ?? null,
      officialSourceUrl: null,
    });
    return result();
  }

  if (offer.grossNetExplicit !== 'gross' || isUnhandledContractPayCombo(offer.contractType, offer.payType)) {
    return result();
  }

  if (offer.contractType === 'dzielo' && offer.payType === 'hourly') {
    const dzieloRule = rules.exceptions?.dzieloExcludedFromHourlyMin;
    if (dzieloRule) {
      flags.push({
        ruleId: 'DZIELO_NO_HOURLY_MIN',
        severity: 'info',
        quote: null,
        reason: dzieloRule.note,
        appliesTo: ['dzielo'],
        effectiveFrom: dzieloRule.effectiveFrom ?? null,
        officialSourceUrl: dzieloRule.officialSourceUrl ?? null,
      });
    }
    return result();
  }

  if (
    offer.contractType === 'zlecenie' &&
    offer.payType === 'hourly' &&
    offer.commissionOnly === true &&
    offer.selfScheduled === true
  ) {
    const commissionRule = rules.exceptions?.commissionOnly;
    if (commissionRule) {
      flags.push({
        ruleId: 'MIN_WAGE_COMMISSION_EXCEPTION',
        severity: 'info',
        quote: null,
        reason: `Both commission-only and self-scheduled conditions are set — hourly minimum wage exception may apply (${commissionRule.legalRef}).`,
        appliesTo: ['zlecenie'],
        effectiveFrom: null,
        officialSourceUrl: commissionRule.officialSourceUrl,
      });
    }
    return result();
  }

  if (!range) {
    flags.push({
      ruleId: 'UNKNOWN_WAGE_PERIOD',
      severity: 'review',
      quote: null,
      reason: 'No work start period was supplied, so minimum wage rules cannot be selected. Confirm the exact start date.',
      appliesTo: ['uop', 'zlecenie'],
      effectiveFrom: null,
      officialSourceUrl: null,
    });
    return result('No work start period was supplied; confirm the exact start date.');
  }

  const periodRules = overlappingWageRules(rules, range);
  const periodLabel = formatWorkDateRange(range);
  if (periodRules.length === 0) {
    flags.push({
      ruleId: 'UNKNOWN_WAGE_PERIOD',
      severity: 'review',
      quote: null,
      reason: `No minimum wage rule configured for work start period ${periodLabel}. Future or unavailable rates must be confirmed.`,
      appliesTo: ['uop', 'zlecenie'],
      effectiveFrom: null,
      officialSourceUrl: null,
    });
    return result(`No minimum wage rule configured for work start period ${periodLabel}; future or unavailable rates must be confirmed.`);
  }

  const completeCoverage = hasCompleteWageCoverage(rules, range);
  if (!completeCoverage) {
    flags.push({
      ruleId: 'UNKNOWN_WAGE_PERIOD',
      severity: 'review',
      quote: null,
      reason: `Minimum-wage rules do not cover the whole work start period ${periodLabel}. Confirm missing or future rates and the exact start date.`,
      appliesTo: ['uop', 'zlecenie'],
      effectiveFrom: null,
      officialSourceUrl: null,
    });
  }

  const outcomes = periodRules.map((rule) => ({ rule, ...getPeriodWageOutcome(offer, rule) }));
  for (const item of outcomes) {
    wagePeriodResults.push({
      ruleId: item.rule.id,
      effectiveFrom: item.rule.effectiveFrom,
      effectiveTo: item.rule.effectiveTo ?? null,
      outcome: item.outcome,
      required: item.required,
    });
  }
  if (outcomes.some((item) => item.outcome === 'unsupported')) return result();

  const descriptions = outcomes.map((item) =>
    describePeriodWageRule(offer, item.rule, item.outcome, item.required),
  );
  const hasBelow = outcomes.some((item) => item.outcome === 'below');
  const hasRangeCrossing = outcomes.some((item) => item.outcome === 'range');
  const hasOk = outcomes.some((item) => item.outcome === 'ok');
  const hourly = offer.contractType === 'zlecenie' && offer.payType === 'hourly';
  const belowRuleId = hourly ? 'BELOW_MIN_WAGE_HOURLY' : 'UOP_BELOW_MIN_WAGE_MONTHLY';
  const rangeRuleId = hourly ? 'RANGE_CROSSES_MIN_WAGE_HOURLY' : 'UOP_RANGE_CROSSES_MIN_WAGE';
  let wageFlag = null;

  if (hasBelow && (hasOk || hasRangeCrossing)) {
    // A period can pass in one year and fail in the next. Do not turn that
    // uncertainty into a confirmed red flag for the whole offer.
    wageFlag = {
      ruleId: 'WAGE_PERIOD_RESULTS_DIFFER',
      severity: 'review',
      quote: payQuote,
      reason: `Minimum-wage results differ for work start period ${periodLabel}. ${descriptions.join(' ')} Confirm the exact start date.`,
      appliesTo: [offer.contractType],
      effectiveFrom: periodRules[0].effectiveFrom,
      officialSourceUrl: periodRules[0].officialSourceUrl,
    };
  } else if (hasRangeCrossing) {
    wageFlag = {
      ruleId: rangeRuleId,
      severity: 'review',
      quote: payQuote,
      reason: `The offered pay range crosses a minimum-wage threshold for work start period ${periodLabel}. ${descriptions.join(' ')} Confirm the actual rate and exact start date.`,
      appliesTo: [offer.contractType],
      effectiveFrom: periodRules[0].effectiveFrom,
      officialSourceUrl: periodRules[0].officialSourceUrl,
    };
  } else if (hasBelow && !completeCoverage) {
    wageFlag = {
      ruleId: belowRuleId,
      severity: 'review',
      quote: payQuote,
      reason: `Offered gross pay is below the configured minimum in part of work start period ${periodLabel}, but the whole period is not covered. ${descriptions.join(' ')} Confirm future rates and the exact start date.`,
      appliesTo: [offer.contractType],
      effectiveFrom: periodRules[0].effectiveFrom,
      officialSourceUrl: periodRules[0].officialSourceUrl,
    };
  } else if (hasBelow && completeCoverage) {
    wageFlag = {
      ruleId: belowRuleId,
      severity: 'red_flag',
      quote: payQuote,
      reason: `Offered gross pay is below the minimum throughout work start period ${periodLabel}. ${descriptions.join(' ')}`,
      appliesTo: [offer.contractType],
      effectiveFrom: periodRules[0].effectiveFrom,
      officialSourceUrl: periodRules[0].officialSourceUrl,
    };
  }

  if (wageFlag) flags.push(wageFlag);
  const note = wageFlag?.reason
    || (completeCoverage
      ? `Minimum-wage result is consistent for work start period ${periodLabel}. ${descriptions.join(' ')}`
      : `Minimum-wage rules do not cover the whole work start period ${periodLabel}. Confirm future rates.`);
  return {
    flags,
    note,
    needsReview: needsReview || !completeCoverage || wageFlag?.severity === 'review',
    wagePeriodResults,
  };
}

function mergeWithOverrides(parsed, overrides = {}) {
  const source = overrides ?? {};
  const overriddenFields = [];
  const pick = (key, fallback) => {
    if (!hasOwn(source, key) || source[key] === undefined) return fallback;

    overriddenFields.push(key);
    const value = source[key];
    if (value !== null) return value;

    // Null is an explicit clear, not a request to keep the parsed value.
    // Enum fields become unknown; numeric and boolean fields remain null so
    // missing-field checks can report the cleared information.
    if (['contractType', 'payType', 'grossNetExplicit'].includes(key)) return 'unknown';
    return null;
  };

  return {
    effectiveOffer: {
      contractType: pick('contractType', parsed.contractType),
      payType: pick('payType', parsed.payType),
      payMin: pick('payMin', parsed.payMin),
      payMax: pick('payMax', parsed.payMax),
      grossNetExplicit: pick('grossNetExplicit', parsed.grossNetExplicit),
      weeklyHours: pick('weeklyHours', parsed.weeklyHours),
      uopFte: pick('uopFte', parsed.uopFte),
      commissionOnly: pick('commissionOnly', parsed.commissionOnly),
      selfScheduled: pick('selfScheduled', parsed.selfScheduled),
    },
    overriddenFields,
  };
}

function effectivePayQuote(parsed, overriddenFields) {
  const payFieldsChanged = ['payType', 'payMin', 'payMax'].some((key) => overriddenFields.includes(key));
  return payFieldsChanged ? null : (parsed.quotes.pay ?? null);
}

function evaluateZus(offer, ctx, ageCtx, rules) {
  const zusRules = rules.zus;
  const base = { sourceLaw: zusRules.legalRef, officialSourceUrl: zusRules.officialSourceUrl };

  if (offer.contractType === 'unknown') {
    return { status: 'unknown', reasons: ['Contract type is missing or ambiguous.'], ...base };
  }
  if (offer.contractType === 'uop') {
    return {
      status: 'typically_applies',
      reasons: ['Student/under-26 ZUS exemption applies to zlecenie, not standard uop employment.'],
      ...base,
    };
  }
  if (offer.contractType === 'dzielo') {
    if (ctx.isOwnEmployerOrBeneficiary === true) {
      return {
        status: 'typically_applies',
        reasons: ['Contract with/for your own uop employer can trigger ZUS (art. 8 ust. 2a).'],
        ...base,
      };
    }
    if (ctx.isOwnEmployerOrBeneficiary === false) {
      return {
        status: 'not_applicable_standalone',
        reasons: ['Standalone umowa o dzielo with a non-employer generally does not trigger standard ZUS.'],
        ...base,
      };
    }
    return {
      status: 'unknown',
      reasons: ['Confirm whether this dzielo is signed with or performed for your own uop employer.'],
      ...base,
    };
  }
  if (offer.contractType === 'b2b') {
    return {
      status: 'unknown',
      reasons: ['B2B ZUS depends on business reliefs and other insurance titles outside this MVP.'],
      ...base,
    };
  }

  // contractType === 'zlecenie'
  const reasons = [];
  if (zusRules.excludedEducationStatuses.includes(ctx.educationStatus)) {
    reasons.push(`Education status (${ctx.educationStatus}) does not qualify for pupil/student ZUS exemption.`);
    return { status: 'typically_applies', reasons, ...base };
  }
  if (ageCtx.under26ForZus === false) {
    reasons.push('Under-26 ZUS exemption ends at the start of the 26th birthday (art. 112 KC).');
    return { status: 'typically_applies', reasons, ...base };
  }
  if (ctx.isOwnEmployerOrBeneficiary === true) {
    reasons.push('Own employer or work performed for own employer is not ZUS-exempt (art. 8 ust. 2a).');
    return { status: 'typically_applies', reasons, ...base };
  }

  const missing = [];
  if (!ctx.educationStatus || ctx.educationStatus === 'unknown') missing.push('educationStatus');
  if (ageCtx.under26ForZus === null) missing.push('under26ForZus');
  if (ctx.isOwnEmployerOrBeneficiary === null || ctx.isOwnEmployerOrBeneficiary === undefined) {
    missing.push('isOwnEmployerOrBeneficiary');
  }
  if (missing.length > 0) {
    return {
      status: 'unknown',
      reasons: [`Missing required context for ZUS check: ${missing.join(', ')}.`],
      ...base,
    };
  }

  return {
    status: 'exempt_if_conditions_met',
    reasons: [
      'Active pupil/student status, under 26 on workDate, and non-own employer appear met — verify active status & other titles.',
    ],
    ...base,
  };
}

function evaluatePit(offer, ctx, ageCtx, rules) {
  // Explicit priority order:
  // 1) unknown contract -> unknown
  // 2) b2b -> excluded_b2b
  // 3) dzielo -> unknown (outside PIT Zero relief)
  // 4) zlecenie small contract <= 200 PLN gross with non-employee -> flat_12_small_contract
  // 5) non-resident lump-sum -> unknown
  // 6) age >= 26 after birthday OR over annual limit -> taxable_standard
  // 7) missing required fields -> unknown
  // 8) all conditions true -> exempt_if_conditions_met
  const youngRelief = rules.pit.youngRelief;
  const smallContract = rules.pit.smallContractFlatTax;
  const base = { sourceLaw: youngRelief.legalRef, officialSourceUrl: youngRelief.officialSourceUrl };

  if (offer.contractType === 'unknown') {
    return { status: 'unknown', reasons: ['Contract type is missing or ambiguous.'], ...base };
  }
  if (offer.contractType === 'b2b') {
    return {
      status: 'excluded_b2b',
      reasons: ['B2B income is excluded from PIT Zero (ulga dla młodych).'],
      ...base,
    };
  }
  if (offer.contractType === 'dzielo') {
    return {
      status: 'unknown',
      reasons: ['Umowa o dzielo is outside standard PIT Zero relief; tax rules depend on cost type and contract details.'],
      sourceLaw: youngRelief.legalRef,
      officialSourceUrl: rules.pit.civilContractGuideUrl,
    };
  }

  // Qualifying contracts for PIT Zero: uop, zlecenie
  if (offer.contractType === 'zlecenie' && ctx.singleContractUpTo200PLN === true) {
    if (ctx.isNonEmployeeContractor === true) {
      return {
        status: 'flat_12_small_contract',
        reasons: [
          `Single contract <= ${smallContract.maxGrossPLN} PLN gross with a non-employee uses flat ${smallContract.flatRatePercent}% tax (this contract only; does not disable PIT Zero on other income).`,
        ],
        sourceLaw: smallContract.legalRef,
        officialSourceUrl: smallContract.officialSourceUrl,
      };
    }
    if (ctx.isNonEmployeeContractor === null || ctx.isNonEmployeeContractor === undefined) {
      return {
        status: 'unknown',
        reasons: ['Confirm whether the contractor is NOT your employer (required for art. 30 ust. 1 pkt 5a).'],
        sourceLaw: smallContract.legalRef,
        officialSourceUrl: smallContract.officialSourceUrl,
      };
    }
  }

  if (ctx.isNonResidentFlatTax === true) {
    return {
      status: 'unknown',
      reasons: ['Non-resident lump-sum taxation has separate rules outside this MVP check.'],
      ...base,
    };
  }
  if (ageCtx.under26ForPit === false) {
    return {
      status: 'taxable_standard',
      reasons: ['Payout is after the 26th birthday, so PIT Zero does not apply.'],
      ...base,
    };
  }
  if (ctx.annualQualifyingIncomeWithinLimit === false) {
    return {
      status: 'taxable_standard',
      reasons: [`Annual qualifying income exceeds ${youngRelief.annualLimitPLN} PLN limit.`],
      ...base,
    };
  }

  const missing = [];
  if (ageCtx.under26ForPit === null) missing.push('under26ForPit (or payoutDate + dateOfBirth)');
  if (ctx.annualQualifyingIncomeWithinLimit === null || ctx.annualQualifyingIncomeWithinLimit === undefined) {
    missing.push('annualQualifyingIncomeWithinLimit');
  }
  if (ctx.isNonResidentFlatTax === null || ctx.isNonResidentFlatTax === undefined) {
    missing.push('isNonResidentFlatTax');
  }
  if (
    offer.contractType === 'zlecenie' &&
    (ctx.singleContractUpTo200PLN === null || ctx.singleContractUpTo200PLN === undefined)
  ) {
    missing.push('singleContractUpTo200PLN');
  }
  if (missing.length > 0) {
    return {
      status: 'unknown',
      reasons: [`Missing required context for PIT check: ${missing.join(', ')}.`],
      ...base,
    };
  }

  return {
    status: 'exempt_if_conditions_met',
    reasons: [
      `Under-26 on payout date (including 26th birthday), within ${youngRelief.annualLimitPLN} PLN annual limit, non-lump-sum — student status is NOT required for PIT Zero.`,
    ],
    ...base,
  };
}

function buildStatusBadges(ageCtx, educationStatus, zus, pit) {
  const ageBadge = ageCtx.ageYearsOnWorkDate === null || ageCtx.ageYearsOnWorkDate === undefined
    ? 'Age at work: needs review'
    : ageCtx.ageYearsOnWorkDate < 18
      ? 'Minor (<18)'
      : 'Adult (18+)';
  const badges = [ageBadge];
  const eduLabels = {
    high_school: 'High school pupil',
    university_student: 'University student',
    phd_or_postgrad: 'PhD / postgrad',
    gap_between_degrees: 'Gap between degrees',
    not_a_student: 'Not a student',
    unknown: 'Education status unknown',
  };
  badges.push(eduLabels[educationStatus] || eduLabels.unknown);

  const zusLabels = {
    exempt_if_conditions_met: 'ZUS: exempt if conditions met',
    typically_applies: 'ZUS: typically applies',
    not_applicable_standalone: 'ZUS: usually N/A standalone',
    unknown: 'ZUS: needs more info',
  };
  badges.push(zusLabels[zus.status] || `ZUS: ${zus.status}`);

  const pitLabels = {
    exempt_if_conditions_met: 'PIT Zero: eligible if conditions met',
    taxable_standard: 'PIT: standard applies',
    flat_12_small_contract: 'PIT: flat 12% (small contract)',
    excluded_b2b: 'PIT Zero: excluded (B2B)',
    unknown: 'PIT: needs more info',
  };
  badges.push(pitLabels[pit.status] || `PIT: ${pit.status}`);

  return badges;
}

export function evaluateOffer(input, rules) {
  if (!input || typeof input.rawText !== 'string' || input.rawText.trim().length === 0) {
    return { ok: false, errors: ['rawText must be a non-empty string.'] };
  }

  const contextErrors = validateContext(input.context);
  if (contextErrors.length > 0) return { ok: false, errors: contextErrors };
  if (!rules || !Array.isArray(rules.minimumWage)) {
    return { ok: false, errors: ['rules object (from rules/pl.json) is required.'] };
  }

  const normalizedOverrides = normalizeOverrides(input.overrides);
  if (normalizedOverrides.errors) return { ok: false, errors: normalizedOverrides.errors };

  // Keep the original fetched text available for review, but do not let related
  // marketplace listings contaminate the offer being evaluated. Pasted text is
  // deliberately left untouched.
  const textTrimming = input.sourceMode === 'live'
    ? trimRelatedListings(input.rawText)
    : { text: input.rawText, trimmed: false };

  const ageCtx = resolveAgeContext(input.context);
  if (!ageCtx.ok) return { ok: false, errors: ageCtx.errors };

  const parsed = parseOfferText(textTrimming.text);
  const { effectiveOffer, overriddenFields } = mergeWithOverrides(parsed, normalizedOverrides.overrides);
  if (
    effectiveOffer.payMin !== null &&
    effectiveOffer.payMax !== null &&
    effectiveOffer.payMin > effectiveOffer.payMax
  ) {
    return { ok: false, errors: ['payMin cannot be greater than payMax.'] };
  }

  const missingFields = [];
  const flags = [];

  // 1) Missing-field flags (quote: null)
  const contractWasOverridden = overriddenFields.includes('contractType');
  const payWasOverridden = ['payType', 'payMin', 'payMax'].some((key) => overriddenFields.includes(key));
  const contractIsAmbiguous = parsed.contractAmbiguous && !contractWasOverridden;
  const payIsAmbiguous = parsed.payAmbiguous && !payWasOverridden;

  if (effectiveOffer.contractType === 'unknown') {
    missingFields.push('contractType');
    flags.push({
      ruleId: contractIsAmbiguous ? 'AMBIGUOUS_CONTRACT_TYPE' : 'MISSING_CONTRACT_TYPE',
      severity: 'review',
      quote: null,
      reason: contractIsAmbiguous
        ? `Multiple contract types detected (${parsed.detectedContractTypes.join(', ')}). Confirm which applies.`
        : 'Contract type is missing, ambiguous, or explicitly cleared by an override.',
      appliesTo: ['all'],
      effectiveFrom: null,
      officialSourceUrl: null,
    });
  }

  // A single rate has payMin === payMax in the parser. If an override clears
  // either bound, the pay information is incomplete and must not be silently
  // replaced by the other parsed bound.
  const payIsMissing =
    effectiveOffer.payType === 'unknown' ||
    effectiveOffer.payMin === null ||
    effectiveOffer.payMax === null;
  if (payIsMissing) {
    missingFields.push('pay');
    flags.push({
      ruleId: payIsAmbiguous ? 'AMBIGUOUS_PAY_TYPE' : 'MISSING_PAY',
      severity: 'review',
      quote: null,
      reason: payIsAmbiguous
        ? 'Both hourly and monthly rates appear in the offer. Confirm which applies.'
        : 'Pay amount, unit, or one pay bound is missing or was explicitly cleared by an override.',
      appliesTo: ['all'],
      effectiveFrom: null,
      officialSourceUrl: null,
    });
  } else if (effectiveOffer.grossNetExplicit === 'unknown') {
    missingFields.push('grossNetExplicit');
    flags.push({
      ruleId: 'AMBIGUOUS_GROSS_NET',
      severity: 'review',
      quote: null,
      reason: 'The offer does not state whether the rate is gross (brutto) or net (netto), or the value was cleared by an override.',
      appliesTo: ['all'],
      effectiveFrom: null,
      officialSourceUrl: null,
    });
  }

  if (
    effectiveOffer.contractType === 'uop' &&
    effectiveOffer.payType === 'monthly' &&
    effectiveOffer.uopFte === null
  ) {
    missingFields.push('uopFte');
    flags.push({
      ruleId: 'MISSING_UOP_FTE',
      severity: 'review',
      quote: null,
      reason: 'Employment contract (uop) monthly pay requires FTE (e.g., full-time, 0.5) to check minimum wage.',
      appliesTo: ['uop'],
      effectiveFrom: null,
      officialSourceUrl: null,
    });
  }

  // These combinations have no configured minimum-wage evaluation. Make the
  // limitation visible instead of returning an unjustified clean result.
  if (
    effectiveOffer.contractType !== 'unknown' &&
    effectiveOffer.payType !== 'unknown' &&
    isUnhandledContractPayCombo(effectiveOffer.contractType, effectiveOffer.payType)
  ) {
    flags.push({
      ruleId: 'UNSUPPORTED_CONTRACT_PAY_COMBINATION',
      severity: 'review',
      quote: effectivePayQuote(parsed, overriddenFields),
      reason: `No configured minimum-wage evaluation for ${effectiveOffer.contractType} + ${effectiveOffer.payType}. Verify this combination manually.`,
      appliesTo: [effectiveOffer.contractType],
      effectiveFrom: null,
      officialSourceUrl: null,
    });
  }

  // 2) Statutory minimum wage checks
  let approximateWageNote = '';
  let approximateWageResults = [];
  if (ageCtx.isApproximate) {
    const approximate = evaluateApproximateMinimumWage({
      offer: effectiveOffer,
      parsed,
      overriddenFields,
      rules,
      range: ageCtx.workDateRange,
      mode: ageCtx.workDateMode,
    });
    flags.push(...approximate.flags);
    approximateWageNote = approximate.note;
    approximateWageResults = approximate.wagePeriodResults;
  } else {
  const minWageRule = findMinWageRule(rules, input.context.workDate);
  if (!minWageRule) {
    flags.push({
      ruleId: 'UNKNOWN_WAGE_PERIOD',
      severity: 'review',
      quote: null,
      reason: `No minimum wage rule configured for workDate ${input.context.workDate}.`,
      appliesTo: ['uop', 'zlecenie'],
      effectiveFrom: null,
      officialSourceUrl: null,
    });
  } else if (
    effectiveOffer.payMin !== null &&
    effectiveOffer.payMax !== null &&
    effectiveOffer.payType !== 'unknown'
  ) {
    const payMax = effectiveOffer.payMax;
    const payQuote = effectivePayQuote(parsed, overriddenFields);
    const grossNetQuote = overriddenFields.includes('grossNetExplicit') ? null : parsed.quotes.grossNet;

    if (effectiveOffer.grossNetExplicit === 'net') {
      flags.push({
        ruleId: 'NET_RATE_CANNOT_COMPARE_DIRECTLY',
        severity: 'review',
        quote: grossNetQuote,
        reason: 'Statutory minimum wages are defined as gross (brutto). Confirm the gross amount.',
        appliesTo: ['uop', 'zlecenie'],
        effectiveFrom: minWageRule.effectiveFrom,
        officialSourceUrl: minWageRule.officialSourceUrl,
      });
    } else if (effectiveOffer.grossNetExplicit === 'gross') {
      if (effectiveOffer.contractType === 'dzielo' && effectiveOffer.payType === 'hourly') {
        const dzieloRule = rules.exceptions.dzieloExcludedFromHourlyMin;
        flags.push({
          ruleId: 'DZIELO_NO_HOURLY_MIN',
          severity: 'info',
          quote: null,
          reason: dzieloRule.note,
          appliesTo: ['dzielo'],
          effectiveFrom: dzieloRule.effectiveFrom ?? null,
          officialSourceUrl: dzieloRule.officialSourceUrl ?? null,
        });
      } else if (effectiveOffer.contractType === 'zlecenie' && effectiveOffer.payType === 'hourly') {
        const exempt = effectiveOffer.commissionOnly === true && effectiveOffer.selfScheduled === true;
        if (exempt) {
          flags.push({
            ruleId: 'MIN_WAGE_COMMISSION_EXCEPTION',
            severity: 'info',
            quote: null,
            reason: `Both commission-only and self-scheduled conditions are set — hourly minimum wage exception may apply (${rules.exceptions.commissionOnly.legalRef}).`,
            appliesTo: ['zlecenie'],
            effectiveFrom: null,
            officialSourceUrl: rules.exceptions.commissionOnly.officialSourceUrl,
          });
        } else if (payMax < minWageRule.hourlyGross) {
          flags.push({
            ruleId: 'BELOW_MIN_WAGE_HOURLY',
            severity: 'red_flag',
            quote: payQuote,
            reason: `Offered gross hourly rate (${effectiveOffer.payMin}${payMax !== effectiveOffer.payMin ? `-${payMax}` : ''} PLN/h) is below ${minWageRule.hourlyGross.toFixed(2)} PLN/h effective ${minWageRule.effectiveFrom} (${minWageRule.legalRef}).`,
            appliesTo: ['zlecenie'],
            effectiveFrom: minWageRule.effectiveFrom,
            officialSourceUrl: minWageRule.officialSourceUrl,
          });
        } else if (effectiveOffer.payMin < minWageRule.hourlyGross) {
          flags.push({
            ruleId: 'RANGE_CROSSES_MIN_WAGE_HOURLY',
            severity: 'review',
            quote: payQuote,
            reason: `Lower bound (${effectiveOffer.payMin} PLN/h) is below ${minWageRule.hourlyGross.toFixed(2)} PLN/h while upper bound (${payMax} PLN/h) meets it. Confirm the actual contract rate.`,
            appliesTo: ['zlecenie'],
            effectiveFrom: minWageRule.effectiveFrom,
            officialSourceUrl: minWageRule.officialSourceUrl,
          });
        }
      } else if (
        effectiveOffer.contractType === 'uop' &&
        effectiveOffer.payType === 'monthly' &&
        effectiveOffer.uopFte !== null
      ) {
        const requiredMonthly = Math.round(minWageRule.uopMonthlyFullTimeGross * effectiveOffer.uopFte * 100) / 100;
        if (payMax < requiredMonthly) {
          flags.push({
            ruleId: 'UOP_BELOW_MIN_WAGE_MONTHLY',
            severity: 'red_flag',
            quote: payQuote,
            reason: `Offered gross monthly pay (${effectiveOffer.payMin} PLN) is below prorated minimum ${requiredMonthly} PLN for ${effectiveOffer.uopFte} FTE effective ${minWageRule.effectiveFrom} (${minWageRule.legalRef}).`,
            appliesTo: ['uop'],
            effectiveFrom: minWageRule.effectiveFrom,
            officialSourceUrl: minWageRule.officialSourceUrl,
          });
        } else if (effectiveOffer.payMin < requiredMonthly) {
          flags.push({
            ruleId: 'UOP_RANGE_CROSSES_MIN_WAGE',
            severity: 'review',
            quote: payQuote,
            reason: `Lower bound (${effectiveOffer.payMin} PLN) is below prorated minimum ${requiredMonthly} PLN for ${effectiveOffer.uopFte} FTE. Confirm actual salary.`,
            appliesTo: ['uop'],
            effectiveFrom: minWageRule.effectiveFrom,
            officialSourceUrl: minWageRule.officialSourceUrl,
          });
        }
      }
    }
  }
  }

  if (ageCtx.isApproximate) {
    const hasDateFlag = flags.some((flag) =>
      ['WORK_DATE_PERIOD_REVIEW', 'UNKNOWN_WAGE_PERIOD', 'WAGE_PERIOD_RESULTS_DIFFER'].includes(flag.ruleId),
    );
    const openOrUnknown = ageCtx.workDateMode === 'not_sure' || ageCtx.workDateRange?.openEnded;
    if (openOrUnknown && !hasDateFlag) {
      const period = formatWorkDateRange(ageCtx.workDateRange);
      const reason = ageCtx.workDateMode === 'not_sure'
        ? 'Work start is not specified. Confirm the exact start date; age and minimum-wage rules cannot be checked for one date.'
        : `Work start period ${period} extends beyond the configured wage rules or needs exact-date confirmation. Confirm future rates and the exact start date.`;
      flags.push({
        ruleId: 'WORK_DATE_PERIOD_REVIEW',
        severity: 'review',
        quote: null,
        reason,
        appliesTo: ['all'],
        effectiveFrom: null,
        officialSourceUrl: null,
      });
      if (!approximateWageNote) approximateWageNote = reason;
    }
    if (ageCtx.ageYearsOnWorkDate === null && !flags.some((flag) => flag.ruleId === 'WORK_DATE_AGE_REVIEW')) {
      flags.push({
        ruleId: 'WORK_DATE_AGE_REVIEW',
        severity: 'review',
        quote: null,
        reason: 'The selected work start period does not establish one age. Confirm the exact start date for age-related checks.',
        appliesTo: ['all'],
        effectiveFrom: null,
        officialSourceUrl: null,
      });
    }
  }

  // 3) Text-matched flags (always exact non-empty quote)
  for (const phrase of parsed.matchedPhrases) {
    if (phrase.tag === 'age_min_restriction' && typeof ageCtx.ageYearsOnWorkDate === 'number' && ageCtx.ageYearsOnWorkDate < 18) {
      flags.push({
        ruleId: 'AGE_MIN_RESTRICTION_MISMATCH',
        severity: 'review',
        quote: phrase.quote,
        reason: 'Offer mentions an 18+/adult age requirement, which conflicts with your entered age (<18).',
        appliesTo: ['all'],
        effectiveFrom: null,
        officialSourceUrl: null,
      });
    }

    if (
      phrase.tag === 'university_students_only' &&
      input.context.educationStatus !== 'university_student'
    ) {
      flags.push({
        ruleId: 'STUDENT_STATUS_MISMATCH',
        severity: 'review',
        quote: phrase.quote,
        reason: 'Offer appears to require university student status. Confirm whether high school / other status is accepted.',
        appliesTo: ['all'],
        effectiveFrom: null,
        officialSourceUrl: null,
      });
    }

    if (phrase.tag === 'night_work' && typeof ageCtx.ageYearsOnWorkDate === 'number' && ageCtx.ageYearsOnWorkDate < 18) {
      const note =
        effectiveOffer.contractType === 'uop'
          ? `Night work for minors (<18) on uop is generally prohibited (${rules.laborChecks.nightWorkMinor.legalRef}). Confirm exact shift hours and any exceptions.`
          : `Night work cue found for age <18. Labor Code art. 203 KP applies strictly to uop, not automatically to ${effectiveOffer.contractType} — verify exact hours and contract nature.`;
      flags.push({
        ruleId: rules.laborChecks.nightWorkMinor.ruleId,
        severity: 'review',
        quote: phrase.quote,
        reason: note,
        appliesTo: ['uop', 'zlecenie', 'dzielo', 'unknown'],
        effectiveFrom: null,
        officialSourceUrl: rules.laborChecks.nightWorkMinor.officialSourceUrl,
      });
    }

    if (phrase.tag === 'unpaid_trial') {
      flags.push({
        ruleId: 'UNPAID_TRIAL_CLAUSE',
        severity: 'review',
        quote: phrase.quote,
        reason: 'Offer mentions an unpaid trial period. Clarify whether trial hours are paid under a signed contract.',
        appliesTo: ['all'],
        effectiveFrom: null,
        officialSourceUrl: null,
      });
    }

    if (phrase.tag === 'upfront_fee') {
      flags.push({
        ruleId: 'UPFRONT_FEE_CLAUSE',
        severity: 'review',
        quote: phrase.quote,
        reason: 'Offer mentions an upfront/registration/starter-kit fee. Ask why a candidate must pay before earning.',
        appliesTo: ['all'],
        effectiveFrom: null,
        officialSourceUrl: null,
      });
    }

    if (
      phrase.tag === 'employer_control' &&
      (effectiveOffer.contractType === 'zlecenie' || effectiveOffer.contractType === 'dzielo')
    ) {
      flags.push({
        ruleId: rules.laborChecks.substanceOverTitle.ruleId,
        severity: 'review',
        quote: phrase.quote,
        reason: `Offer is titled ${effectiveOffer.contractType} but mentions fixed schedule/supervision. Substance can outweigh contract title (${rules.laborChecks.substanceOverTitle.legalRef}).`,
        appliesTo: ['zlecenie', 'dzielo'],
        effectiveFrom: null,
        officialSourceUrl: rules.laborChecks.substanceOverTitle.officialSourceUrl,
      });
    }
  }

  // 4) Separate ZUS & PIT evaluation
  const zus = evaluateZus(effectiveOffer, input.context, ageCtx, rules);
  const pit = evaluatePit(effectiveOffer, input.context, ageCtx, rules);

  // 5) Honest overall status. `no_flags_found` is reserved for an actually
  // empty flag list with no missing fields and no unknown ZUS/PIT result.
  // Informational flags are still flags, so they also require review.
  const hasUnknownDeduction = zus.status === 'unknown' || pit.status === 'unknown';
  let status = 'no_flags_found';
  if (flags.some((f) => f.severity === 'red_flag')) {
    status = 'red_flags';
  } else if (missingFields.length > 0 || flags.length > 0 || hasUnknownDeduction) {
    status = 'needs_review';
  }

  const deductionNotes = [
    'Even when ZUS and PIT Zero conditions appear met, final take-home pay can be affected by PPK, voluntary sickness insurance, tax-deductible costs, or other income titles.',
    'No flags found does NOT mean the offer is safe or legally verified — it only means no configured flag, missing field, or unknown ZUS/PIT result was found.',
    'Info flags are included in the findings and require review; they are notes to check, not legal verification.',
  ];

  return {
    ok: true,
    sourceMode: input.sourceMode || 'pasted',
    sourceUrl: input.sourceUrl ?? null,
    fetchedAt: input.fetchedAt ?? null,
    textTrimming: textTrimming.trimmed ? { relatedListingsRemoved: true } : null,
    status,
    missingFields,
    overriddenFields,
    flags,
    parsed,
    effectiveOffer,
    workDateContext: {
      mode: ageCtx.workDateMode,
      date: ageCtx.workDateMode === 'exact' ? input.context.workDate : null,
      range: ageCtx.workDateRange,
      note: approximateWageNote || null,
    },
    wagePeriodResults: approximateWageResults,
    statusBadges: buildStatusBadges(ageCtx, input.context.educationStatus, zus, pit),
    deductionSummary: {
      zus,
      pit,
      notes: deductionNotes,
    },
  };
}