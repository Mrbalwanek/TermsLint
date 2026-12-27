// Deterministic rule engine for TermsLint (browser- and Node-compatible).
// Evaluates parsed/overridden job offer data against rules/pl.json.
// Never uses AI and never claims "no_flags_found" means "safe" or legally verified.

import { parseOfferText } from './parser.js';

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

function resolveAgeContext(context) {
  const errors = [];
  if (!isValidIsoDate(context.workDate)) {
    errors.push('workDate is required in YYYY-MM-DD format.');
  }

  const hasPayoutDate = context.payoutDate !== undefined && context.payoutDate !== null && context.payoutDate !== '';
  if (hasPayoutDate && !isValidIsoDate(context.payoutDate)) {
    errors.push('payoutDate must be in YYYY-MM-DD format.');
  }

  const hasDob = context.dateOfBirth !== undefined && context.dateOfBirth !== null && context.dateOfBirth !== '';
  if (hasDob && !isValidIsoDate(context.dateOfBirth)) {
    errors.push('dateOfBirth must be in YYYY-MM-DD format.');
  }

  if (errors.length > 0) return { ok: false, errors };

  if (hasDob) {
    const computedAge = computeAgeYears(context.dateOfBirth, context.workDate);
    if (computedAge < 13 || computedAge > 99) {
      return { ok: false, errors: ['Computed age on workDate must be between 13 and 99.'] };
    }
    const birthday26 = nthBirthdayIso(context.dateOfBirth, 26);
    // ZUS (art. 112 KC): ends at the start of the 26th birthday (<)
    const computedZus = context.workDate < birthday26;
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
  };
}

function findMinWageRule(rules, workDate) {
  return (
    rules.minimumWage.find(
      (entry) => workDate >= entry.effectiveFrom && workDate <= entry.effectiveTo,
    ) || null
  );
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
  const badges = [
    ageCtx.ageYearsOnWorkDate < 18 ? 'Minor (<18)' : 'Adult (18+)',
  ];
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

  const ageCtx = resolveAgeContext(input.context);
  if (!ageCtx.ok) return { ok: false, errors: ageCtx.errors };

  const parsed = parseOfferText(input.rawText);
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

  // 3) Text-matched flags (always exact non-empty quote)
  for (const phrase of parsed.matchedPhrases) {
    if (phrase.tag === 'age_min_restriction' && ageCtx.ageYearsOnWorkDate < 18) {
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

    if (phrase.tag === 'night_work' && ageCtx.ageYearsOnWorkDate < 18) {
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
    'no_flags_found does NOT mean an offer is safe or legally verified — it only means no configured flag, missing field, or unknown ZUS/PIT result was found.',
    'Info flags are included in flags and produce needs_review; they are notes to check, not legal verification.',
  ];

  return {
    ok: true,
    sourceMode: input.sourceMode || 'pasted',
    sourceUrl: input.sourceUrl ?? null,
    fetchedAt: input.fetchedAt ?? null,
    status,
    missingFields,
    overriddenFields,
    flags,
    parsed,
    effectiveOffer,
    statusBadges: buildStatusBadges(ageCtx, input.context.educationStatus, zus, pit),
    deductionSummary: {
      zus,
      pit,
      notes: deductionNotes,
    },
  };
}
