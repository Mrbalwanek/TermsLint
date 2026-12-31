import { parseScholarshipText } from './scholarshipParser.js';

const EDUCATION_STATUSES = new Set([
  'high_school',
  'university_student',
  'phd_or_postgrad',
  'gap_between_degrees',
  'not_a_student',
  'unknown',
]);

const PAYOUT_PERIODS = new Set([
  'none',
  'one_time',
  'school_year',
  'calendar_year',
  'custom',
]);
const FIXED_PAYOUT_MONTHS = {
  school_year: 10,
  calendar_year: 12,
};

function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

function daysBetweenIso(fromIso, toIso) {
  const [y1, m1, d1] = fromIso.split('-').map(Number);
  const [y2, m2, d2] = toIso.split('-').map(Number);
  const a = Date.UTC(y1, m1 - 1, d1);
  const b = Date.UTC(y2, m2 - 1, d2);
  return Math.round((b - a) / 86400000);
}

function isMissingEducation(value) {
  return value === undefined || value === null || value === '' || value === 'unknown';
}

function isValidAge(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isValidGpa(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function addMissing(missingFields, field) {
  if (!missingFields.includes(field)) missingFields.push(field);
}

function addFlag(flags, seenRules, flag) {
  if (seenRules.has(flag.ruleId)) return;
  seenRules.add(flag.ruleId);
  flags.push(flag);
}

export function evaluateScholarship(input) {
  if (!input || typeof input.rawText !== 'string' || !input.rawText.trim()) {
    return { ok: false, errors: ['rawText must be a non-empty string.'] };
  }
  const todayDate = input.context?.todayDate;
  if (!isValidIsoDate(todayDate)) {
    return { ok: false, errors: ['todayDate is required in YYYY-MM-DD format.'] };
  }

  const ctx = input.context || {};
  const errors = [];
  if (ctx.ageYears !== undefined && ctx.ageYears !== null && !isValidAge(ctx.ageYears)) {
    errors.push('ageYears must be a finite non-negative number or null.');
  }
  if (ctx.gpa !== undefined && ctx.gpa !== null && !isValidGpa(ctx.gpa)) {
    errors.push('gpa must be a finite non-negative number or null.');
  }
  if (
    ctx.educationStatus !== undefined
    && ctx.educationStatus !== null
    && !EDUCATION_STATUSES.has(ctx.educationStatus)
  ) {
    errors.push('educationStatus is not supported.');
  }
  const payoutPeriod = ctx.payoutPeriod === undefined ? 'none' : ctx.payoutPeriod;
  if (!PAYOUT_PERIODS.has(payoutPeriod)) {
    errors.push('payoutPeriod is not supported.');
  }
  if (
    payoutPeriod === 'custom'
    && (typeof ctx.monthsCount !== 'number'
      || !Number.isFinite(ctx.monthsCount)
      || !Number.isInteger(ctx.monthsCount)
      || ctx.monthsCount <= 0)
  ) {
    errors.push('monthsCount must be a positive whole number when payoutPeriod is custom.');
  }
  if (errors.length > 0) return { ok: false, errors };

  const parsed = parseScholarshipText(input.rawText);
  const flags = [];
  const seenRules = new Set();
  const missingFields = [];
  const pushFlag = (flag) => addFlag(flags, seenRules, flag);

  // Deadline check. Dates are heuristic evidence from the text, not a legal verdict.
  let deadlineSummary = { nextDeadline: null, daysLeft: null };
  if (parsed.deadlines.length === 0) {
    addMissing(missingFields, 'deadline');
    pushFlag({
      ruleId: 'MISSING_DEADLINE',
      severity: 'review',
      quote: null,
      reason: 'No application deadline found in the text. Confirm the closing date directly.',
    });
  } else {
    const sorted = [...parsed.deadlines].sort((a, b) => a.date.localeCompare(b.date));
    const upcoming = sorted.find((d) => d.date >= todayDate) || sorted[sorted.length - 1];
    const daysLeft = daysBetweenIso(todayDate, upcoming.date);
    deadlineSummary = { nextDeadline: upcoming.date, daysLeft };

    if (daysLeft < 0) {
      pushFlag({
        ruleId: 'DEADLINE_PASSED',
        severity: 'red_flag',
        quote: upcoming.quote,
        reason: `Latest listed deadline (${upcoming.date}) passed ${Math.abs(daysLeft)} day(s) ago.`,
      });
    } else if (daysLeft <= 7) {
      pushFlag({
        ruleId: 'DEADLINE_SOON',
        severity: 'review',
        quote: upcoming.quote,
        reason: `Deadline (${upcoming.date}) is in ${daysLeft} day(s).`,
      });
    }
  }

  // Min GPA check. The quote retains any scale written in the source (for example /4.75).
  if (parsed.minGpa !== null) {
    if (isValidGpa(ctx.gpa)) {
      if (ctx.gpa < parsed.minGpa) {
        pushFlag({
          ruleId: 'GPA_BELOW_REQUIREMENT',
          severity: 'red_flag',
          quote: parsed.minGpaQuote,
          reason: `Your entered GPA/average (${ctx.gpa}) is below the mentioned requirement (${parsed.minGpa}).`,
        });
      }
    } else {
      addMissing(missingFields, 'gpa');
      pushFlag({
        ruleId: 'MISSING_USER_GPA',
        severity: 'review',
        quote: parsed.minGpaQuote,
        reason: `Scholarship mentions a minimum GPA/average of ${parsed.minGpa}. Enter yours to compare.`,
      });
    }
  }

  // Eligibility cues. Unknown profile values require review, not an invented mismatch.
  for (const cue of parsed.eligibilityCues) {
    if (cue.tag === 'university_only') {
      if (ctx.educationStatus === 'university_student') continue;
      if (isMissingEducation(ctx.educationStatus)) {
        addMissing(missingFields, 'educationStatus');
        pushFlag({
          ruleId: 'MISSING_EDUCATION_STATUS',
          severity: 'review',
          quote: cue.quote,
          reason: 'Text has an education-status requirement. Enter educationStatus to compare.',
        });
      } else {
        pushFlag({
          ruleId: 'SCHOLARSHIP_UNIVERSITY_ONLY',
          severity: 'review',
          quote: cue.quote,
          reason: 'Text appears to restrict this scholarship to university students.',
        });
      }
    }

    if (cue.tag === 'high_school_only') {
      if (ctx.educationStatus === 'high_school') continue;
      if (isMissingEducation(ctx.educationStatus)) {
        addMissing(missingFields, 'educationStatus');
        pushFlag({
          ruleId: 'MISSING_EDUCATION_STATUS',
          severity: 'review',
          quote: cue.quote,
          reason: 'Text has an education-status requirement. Enter educationStatus to compare.',
        });
      } else {
        pushFlag({
          ruleId: 'SCHOLARSHIP_HIGH_SCHOOL_ONLY',
          severity: 'review',
          quote: cue.quote,
          reason: 'Text appears aimed at high school pupils.',
        });
      }
    }

    if (cue.tag === 'education_status_required') {
      if (isMissingEducation(ctx.educationStatus)) {
        addMissing(missingFields, 'educationStatus');
        pushFlag({
          ruleId: 'MISSING_EDUCATION_STATUS',
          severity: 'review',
          quote: cue.quote,
          reason: 'Text has an education-status requirement. Enter educationStatus to compare.',
        });
      } else if (ctx.educationStatus === 'not_a_student') {
        pushFlag({
          ruleId: 'SCHOLARSHIP_STUDENT_ONLY',
          severity: 'review',
          quote: cue.quote,
          reason: 'Text is aimed at pupils or students.',
        });
      }
    }

    if (cue.tag === 'age_18_plus') {
      if (!isValidAge(ctx.ageYears)) {
        addMissing(missingFields, 'ageYears');
        pushFlag({
          ruleId: 'MISSING_AGE',
          severity: 'review',
          quote: cue.quote,
          reason: 'Text mentions an 18+ requirement. Enter ageYears to compare.',
        });
      } else if (ctx.ageYears < 18) {
        pushFlag({
          ruleId: 'SCHOLARSHIP_AGE_18_PLUS',
          severity: 'review',
          quote: cue.quote,
          reason: 'Text mentions an 18+ requirement while your entered age is under 18.',
        });
      }
    }

    if (cue.tag === 'income_limit_mentioned') {
      pushFlag({
        ruleId: 'INCOME_CRITERIA_CHECK',
        severity: 'review',
        quote: cue.quote,
        reason: 'Income criterion mentioned — verify the exact PLN/person limit in official regulations.',
      });
    }
  }

  let status = 'no_flags_found';
  if (flags.some((f) => f.severity === 'red_flag')) {
    status = 'red_flags';
  } else if (missingFields.length > 0 || flags.some((f) => f.severity === 'review')) {
    status = 'needs_review';
  }

  // Only the explicit school-year, full-year, or custom period multiplies an amount.
  // With no period selected, show the amount found in the text and do not infer a
  // monthly salary, official scholarship duration, or guaranteed payout schedule.
  const multipliesMonthly = payoutPeriod === 'school_year'
    || payoutPeriod === 'calendar_year'
    || payoutPeriod === 'custom';
  const monthlyPlnAmounts = parsed.amounts.filter(
    (amount) => amount.currency === 'PLN' && amount.period === 'monthly',
  );
  const plnAmounts = parsed.amounts.filter((amount) => amount.currency === 'PLN');
  const sourceAmounts = multipliesMonthly && monthlyPlnAmounts.length > 0
    ? monthlyPlnAmounts
    : plnAmounts;
  const canMultiply = multipliesMonthly
    && monthlyPlnAmounts.length === 1
    && !monthlyPlnAmounts[0].isRange;
  const months = payoutPeriod === 'custom'
    ? ctx.monthsCount
    : FIXED_PAYOUT_MONTHS[payoutPeriod];
  const sourceAmount = sourceAmounts[0];
  const localSimulation = sourceAmount
    ? {
        label: 'Local PLN Simulation (estimate only, separate from US college comparisons)',
        payoutPeriod,
        amountPLN: sourceAmount.value,
        sourcePeriod: sourceAmount.period,
        amountsPLN: sourceAmounts.map((amount) => ({
          value: amount.value,
          period: amount.period,
          ...(amount.isRange
            ? { isRange: true, minValue: amount.minValue, maxValue: amount.maxValue }
            : {}),
        })),
        ...(canMultiply
          ? {
              monthlyPLN: sourceAmount.value,
              months,
              estimatedTotalPLN: Math.round(sourceAmount.value * months * 100) / 100,
            }
          : {}),
      }
    : null;

  return {
    ok: true,
    sourceMode: input.sourceMode || 'pasted',
    sourceUrl: input.sourceUrl ?? null,
    fetchedAt: input.fetchedAt ?? null,
    status,
    missingFields,
    flags,
    parsed,
    docsFound: parsed.requiredDocs,
    documentsToCollect: parsed.requiredDocs,
    deadlineSummary,
    localSimulation,
    notes: [
      'No flags found does NOT guarantee eligibility or an award — always read the official regulations.',
    ],
  };
}