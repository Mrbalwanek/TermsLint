import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { evaluateOffer } from '../src/engine.js';

const rules = JSON.parse(fs.readFileSync(new URL('../rules/pl.json', import.meta.url), 'utf8'));

function baseContext(overrides = {}) {
  return {
    workDate: '2027-01-05',
    ageYearsOnWorkDate: 17,
    under26ForZus: true,
    under26ForPit: true,
    educationStatus: 'high_school',
    isOwnEmployerOrBeneficiary: false,
    annualQualifyingIncomeWithinLimit: true,
    singleContractUpTo200PLN: false,
    isNonEmployeeContractor: true,
    isNonResidentFlatTax: false,
    ...overrides,
  };
}

test('date-aware zlecenie minimum wage and live related-listing trimming', () => {
  const offerText = 'Umowa zlecenie, stawka 31,40 zł brutto/h';
  const in2026 = evaluateOffer({ rawText: offerText, context: baseContext({ workDate: '2026-12-20' }) }, rules);
  assert.equal(in2026.ok, true);
  assert.equal(in2026.status, 'no_flags_found');

  const in2027 = evaluateOffer({ rawText: offerText, context: baseContext({ workDate: '2027-01-05' }) }, rules);
  assert.equal(in2027.status, 'red_flags');
  const flag = in2027.flags.find((f) => f.ruleId === 'BELOW_MIN_WAGE_HOURLY');
  assert.ok(flag);
  assert.equal(flag.quote, '31,40 zł brutto/h');

  const withRelated = `${offerText}\n### Więcej od tego ogłoszeniodawcy\nUmowa o pracę, 4 000 zł miesięcznie`;
  const live = evaluateOffer(
    { rawText: withRelated, sourceMode: 'live', context: baseContext({ workDate: '2027-01-05' }) },
    rules,
  );
  assert.equal(live.effectiveOffer.contractType, 'zlecenie');
  assert.equal(live.effectiveOffer.payMin, 31.4);
  assert.deepEqual(live.textTrimming, { relatedListingsRemoved: true });

  const pasted = evaluateOffer(
    { rawText: withRelated, sourceMode: 'pasted', context: baseContext({ workDate: '2027-01-05' }) },
    rules,
  );
  assert.equal(pasted.effectiveOffer.contractType, 'unknown');
  assert.equal(pasted.textTrimming, null);
});

test('range crossing 2027 minimum wage gives needs_review, not red_flags', () => {
  const res = evaluateOffer(
    { rawText: 'Umowa zlecenie, 30-35 zł brutto/h', context: baseContext({ workDate: '2027-01-05' }) },
    rules,
  );
  assert.equal(res.status, 'needs_review');
  assert.ok(res.flags.some((f) => f.ruleId === 'RANGE_CROSSES_MIN_WAGE_HOURLY'));
});

test('date-aware uop FTE proration (0.5 FTE)', () => {
  const offerText = 'Umowa o pracę, 1/2 etatu, 2 403 zł brutto miesięcznie';
  const in2026 = evaluateOffer({ rawText: offerText, context: baseContext({ workDate: '2026-12-20' }) }, rules);
  assert.equal(in2026.status, 'no_flags_found');

  const in2027 = evaluateOffer({ rawText: offerText, context: baseContext({ workDate: '2027-01-05' }) }, rules);
  assert.equal(in2027.status, 'red_flags');
  assert.ok(in2027.flags.some((f) => f.ruleId === 'UOP_BELOW_MIN_WAGE_MONTHLY'));
});

test('commission exception requires BOTH commissionOnly and selfScheduled', () => {
  const onlyCommission = evaluateOffer(
    {
      rawText: 'Umowa zlecenie, 25 zł brutto/h, wynagrodzenie wyłącznie prowizyjne',
      context: baseContext({ workDate: '2027-01-05' }),
    },
    rules,
  );
  assert.equal(onlyCommission.status, 'red_flags');

  const bothTrue = evaluateOffer(
    {
      rawText: 'Umowa zlecenie, 25 zł brutto/h, wynagrodzenie wyłącznie prowizyjne, sam decydujesz o czasie pracy',
      context: baseContext({ workDate: '2027-01-05' }),
    },
    rules,
  );
  // Info flags are still flags: they must not produce a clean status.
  assert.equal(bothTrue.status, 'needs_review');
  assert.ok(bothTrue.flags.some((f) => f.ruleId === 'MIN_WAGE_COMMISSION_EXCEPTION'));
});

test('dzielo skips hourly min wage; incomplete text never gives no_flags_found', () => {
  const dzielo = evaluateOffer(
    { rawText: 'Umowa o dzieło, 20 zł brutto/h', context: baseContext() },
    rules,
  );
  const dzieloInfo = dzielo.flags.find((f) => f.ruleId === 'DZIELO_NO_HOURLY_MIN');
  assert.ok(dzieloInfo);
  assert.equal(dzielo.status, 'needs_review');
  assert.equal(dzieloInfo.officialSourceUrl, rules.exceptions.dzieloExcludedFromHourlyMin.officialSourceUrl);
  assert.ok(dzieloInfo.officialSourceUrl);
  assert.notEqual(dzieloInfo.officialSourceUrl, rules.exceptions.commissionOnly.officialSourceUrl);
  assert.equal(dzieloInfo.effectiveFrom, null);
  assert.equal(dzielo.flags.some((f) => f.ruleId === 'BELOW_MIN_WAGE_HOURLY'), false);

  const vague = evaluateOffer({ rawText: 'Szukam osoby do pomocy', context: baseContext() }, rules);
  assert.equal(vague.status, 'needs_review');
  assert.ok(vague.missingFields.includes('contractType'));
  assert.ok(vague.missingFields.includes('pay'));
});

test('age and education mismatches are checked independently', () => {
  const adultLimit = evaluateOffer(
    {
      rawText: 'Umowa zlecenie, 35 zł brutto/h, wymagane 18+',
      context: baseContext({ ageYearsOnWorkDate: 17, educationStatus: 'university_student' }),
    },
    rules,
  );
  assert.ok(adultLimit.flags.some((f) => f.ruleId === 'AGE_MIN_RESTRICTION_MISMATCH'));

  const studentMismatch = evaluateOffer(
    {
      rawText: 'Umowa zlecenie, 35 zł brutto/h, tylko dla studentów',
      context: baseContext({ ageYearsOnWorkDate: 19, educationStatus: 'high_school' }),
    },
    rules,
  );
  assert.ok(studentMismatch.flags.some((f) => f.ruleId === 'STUDENT_STATUS_MISMATCH'));

  const studentOk = evaluateOffer(
    {
      rawText: 'Umowa zlecenie, 35 zł brutto/h, tylko dla studentów',
      context: baseContext({ ageYearsOnWorkDate: 19, educationStatus: 'university_student' }),
    },
    rules,
  );
  assert.equal(studentOk.flags.some((f) => f.ruleId === 'STUDENT_STATUS_MISMATCH'), false);
});

test('night work gives needs_review with exact quote across uop, zlecenie, dzielo', () => {
  for (const contractPhrase of ['Umowa o pracę, pełny etat, 5000 zł brutto miesięcznie', 'Umowa zlecenie, 35 zł brutto/h', 'Umowa o dzieło, 35 zł brutto/h']) {
    const res = evaluateOffer(
      { rawText: `${contractPhrase}, nocne zmiany`, context: baseContext({ ageYearsOnWorkDate: 17 }) },
      rules,
    );
    const flag = res.flags.find((f) => f.ruleId === 'MINOR_NIGHT_WORK_REVIEW');
    assert.ok(flag);
    assert.equal(flag.severity, 'review');
    assert.match(flag.quote, /nocne zmiany/i);
  }
});

test('26th birthday boundary: ZUS ends on birthday, PIT Zero includes birthday', () => {
  const ctx = (date) => ({
    dateOfBirth: '2000-05-10',
    workDate: date,
    payoutDate: date,
    educationStatus: 'university_student',
    isOwnEmployerOrBeneficiary: false,
    annualQualifyingIncomeWithinLimit: true,
    singleContractUpTo200PLN: false,
    isNonEmployeeContractor: true,
    isNonResidentFlatTax: false,
  });

  const before = evaluateOffer({ rawText: 'Umowa zlecenie, 35 zł brutto/h', context: ctx('2026-05-09') }, rules);
  assert.equal(before.deductionSummary.zus.status, 'exempt_if_conditions_met');
  assert.equal(before.deductionSummary.pit.status, 'exempt_if_conditions_met');

  const onBirthday = evaluateOffer({ rawText: 'Umowa zlecenie, 35 zł brutto/h', context: ctx('2026-05-10') }, rules);
  assert.equal(onBirthday.deductionSummary.zus.status, 'typically_applies');
  assert.equal(onBirthday.deductionSummary.pit.status, 'exempt_if_conditions_met');

  const after = evaluateOffer({ rawText: 'Umowa zlecenie, 35 zł brutto/h', context: ctx('2026-05-11') }, rules);
  assert.equal(after.deductionSummary.zus.status, 'typically_applies');
  assert.equal(after.deductionSummary.pit.status, 'taxable_standard');
});

test('age validation keeps 13 and 99 inclusive and rejects only outside values', () => {
  for (const age of [13, 99]) {
    const result = evaluateOffer(
      { rawText: 'Umowa zlecenie, 35 zł brutto/h', context: baseContext({ ageYearsOnWorkDate: age }) },
      rules,
    );
    assert.equal(result.ok, true);
  }
  for (const age of [12, 100]) {
    const result = evaluateOffer(
      { rawText: 'Umowa zlecenie, 35 zł brutto/h', context: baseContext({ ageYearsOnWorkDate: age }) },
      rules,
    );
    assert.equal(result.ok, false);
    assert.deepEqual(result.errors, ['Provide dateOfBirth or integer ageYearsOnWorkDate between 13 and 99.']);
  }
});

test('validation rejects conflicting dateOfBirth vs manual age', () => {
  const res = evaluateOffer(
    {
      rawText: 'Umowa zlecenie, 35 zł brutto/h',
      context: baseContext({ dateOfBirth: '2000-05-10', workDate: '2026-05-10', ageYearsOnWorkDate: 17 }),
    },
    rules,
  );
  assert.equal(res.ok, false);
});

test('ZUS/PIT priority and unknown handling', () => {
  const missingPit = evaluateOffer(
    {
      rawText: 'Umowa zlecenie, 35 zł brutto/h',
      context: baseContext({ annualQualifyingIncomeWithinLimit: null }),
    },
    rules,
  );
  assert.equal(missingPit.deductionSummary.pit.status, 'unknown');
  assert.equal(missingPit.status, 'needs_review');

  const smallNoFlag = evaluateOffer(
    {
      rawText: 'Umowa zlecenie, 35 zł brutto/h',
      context: baseContext({ singleContractUpTo200PLN: true, isNonEmployeeContractor: null }),
    },
    rules,
  );
  assert.equal(smallNoFlag.deductionSummary.pit.status, 'unknown');

  const smallNonEmp = evaluateOffer(
    {
      rawText: 'Umowa zlecenie, 35 zł brutto/h',
      context: baseContext({ singleContractUpTo200PLN: true, isNonEmployeeContractor: true }),
    },
    rules,
  );
  assert.equal(smallNonEmp.deductionSummary.pit.status, 'flat_12_small_contract');

  const ownEmp = evaluateOffer(
    {
      rawText: 'Umowa zlecenie, 35 zł brutto/h',
      context: baseContext({ isOwnEmployerOrBeneficiary: true }),
    },
    rules,
  );
  assert.equal(ownEmp.deductionSummary.zus.status, 'typically_applies');
  assert.equal(ownEmp.deductionSummary.pit.status, 'exempt_if_conditions_met');

  const b2b = evaluateOffer({ rawText: 'B2B, 50 zł brutto/h', context: baseContext() }, rules);
  assert.equal(b2b.deductionSummary.pit.status, 'excluded_b2b');
});

test('missing-field flags have quote: null; substance-over-title triggers review only on controlled zlecenie', () => {
  const noGross = evaluateOffer({ rawText: 'Umowa zlecenie, 35 zł/h', context: baseContext() }, rules);
  const ambig = noGross.flags.find((f) => f.ruleId === 'AMBIGUOUS_GROSS_NET');
  assert.ok(ambig);
  assert.equal(ambig.quote, null);

  const controlled = evaluateOffer(
    { rawText: 'Umowa zlecenie, 35 zł brutto/h, praca pod kierownictwem', context: baseContext() },
    rules,
  );
  assert.ok(controlled.flags.some((f) => f.ruleId === 'SUBSTANCE_OVER_TITLE_REVIEW'));

  const autonomous = evaluateOffer(
    { rawText: 'Umowa zlecenie, 35 zł brutto/h, sam decydujesz o czasie pracy', context: baseContext() },
    rules,
  );
  assert.equal(autonomous.flags.some((f) => f.ruleId === 'SUBSTANCE_OVER_TITLE_REVIEW'), false);
});

test('invalid overrides are validation errors instead of a clean result', () => {
  const res = evaluateOffer(
    {
      rawText: 'Umowa zlecenie, 35 zł brutto/h',
      context: baseContext(),
      overrides: { contractType: 'foo' },
    },
    rules,
  );
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((error) => error.includes('contractType')));
});

test('explicit null overrides clear parsed values and produce review flags', () => {
  const res = evaluateOffer(
    {
      rawText: 'Umowa zlecenie, 35 zł brutto/h, wynagrodzenie wyłącznie prowizyjne, sam decydujesz o czasie pracy',
      context: baseContext(),
      overrides: {
        contractType: null,
        payType: null,
        payMin: null,
        commissionOnly: null,
        selfScheduled: null,
      },
    },
    rules,
  );
  assert.equal(res.ok, true);
  assert.equal(res.effectiveOffer.contractType, 'unknown');
  assert.equal(res.effectiveOffer.payType, 'unknown');
  assert.equal(res.effectiveOffer.payMin, null);
  assert.equal(res.effectiveOffer.commissionOnly, null);
  assert.equal(res.effectiveOffer.selfScheduled, null);
  assert.ok(res.missingFields.includes('contractType'));
  assert.ok(res.missingFields.includes('pay'));
  assert.ok(res.flags.some((f) => f.ruleId === 'MISSING_CONTRACT_TYPE'));
  assert.ok(res.flags.some((f) => f.ruleId === 'MISSING_PAY'));
  assert.equal(res.status, 'needs_review');
});

test('deprecated gross pay names are aliases for payMin and payMax', () => {
  const res = evaluateOffer(
    {
      rawText: 'Umowa zlecenie, 35 zł brutto/h',
      context: baseContext({ workDate: '2026-12-20' }),
      overrides: { grossMinPay: 31.4, grossMaxPay: 35 },
    },
    rules,
  );
  assert.equal(res.ok, true);
  assert.equal(res.effectiveOffer.payMin, 31.4);
  assert.equal(res.effectiveOffer.payMax, 35);
  assert.ok(res.overriddenFields.includes('payMin'));
  assert.ok(res.overriddenFields.includes('payMax'));
  assert.equal(res.status, 'no_flags_found');
});

test('unknown ZUS makes the overall status needs_review even without offer flags', () => {
  const res = evaluateOffer(
    {
      rawText: 'Umowa zlecenie, 35 zł brutto/h',
      context: baseContext({ educationStatus: 'unknown' }),
    },
    rules,
  );
  assert.equal(res.deductionSummary.zus.status, 'unknown');
  assert.equal(res.flags.length, 0);
  assert.equal(res.status, 'needs_review');
});

test('unsupported contract and pay combinations are explicit review flags', () => {
  const offers = [
    'Umowa o pracę, 35 zł brutto/h',
    'Umowa zlecenie, 4 950 zł brutto miesięcznie',
    'Umowa o dzieło, 5 000 zł brutto miesięcznie',
    'B2B, 35 zł brutto/h',
  ];

  for (const rawText of offers) {
    const res = evaluateOffer({ rawText, context: baseContext() }, rules);
    assert.equal(res.ok, true, rawText);
    assert.ok(
      res.flags.some((f) => f.ruleId === 'UNSUPPORTED_CONTRACT_PAY_COMBINATION'),
      rawText,
    );
    assert.notEqual(res.status, 'no_flags_found', rawText);
  }
});

test('relative start week checks both 2026 and 2027 and mixed rates need review', () => {
  const result = evaluateOffer(
    {
      rawText: 'Umowa zlecenie, 31,50 zł brutto/h',
      context: baseContext({
        workDate: null,
        workDateMode: 'this_week',
        today: '2026-12-28',
      }),
    },
    rules,
  );

  assert.equal(result.ok, true);
  assert.equal(result.status, 'needs_review');
  assert.equal(result.workDateContext.date, null);
  assert.deepEqual(result.workDateContext.range, {
    start: '2026-12-28',
    end: '2027-01-03',
    openEnded: false,
  });
  assert.deepEqual(
    result.wagePeriodResults.map((item) => [item.ruleId, item.outcome, item.required]),
    [
      ['min-wage-2026', 'ok', 31.4],
      ['min-wage-2027', 'below', 32.3],
    ],
  );
  const flag = result.flags.find((item) => item.ruleId === 'WAGE_PERIOD_RESULTS_DIFFER');
  assert.ok(flag);
  assert.equal(flag.severity, 'review');
  assert.match(flag.reason, /2026-01-01 to 2026-12-31/);
  assert.match(flag.reason, /2027-01-01 to 2027-12-31/);
  assert.match(flag.reason, /31\.40/);
  assert.match(flag.reason, /32\.30/);
  assert.equal(result.flags.some((item) => item.severity === 'red_flag'), false);
  assert.match(result.workDateContext.note, /results differ/);

  // The same rate keeps the original exact-date behavior on either side of
  // the boundary; only the relative period is allowed to require review.
  const exact2026 = evaluateOffer(
    { rawText: 'Umowa zlecenie, 31,50 zł brutto/h', context: baseContext({ workDate: '2026-12-28' }) },
    rules,
  );
  const exact2027 = evaluateOffer(
    { rawText: 'Umowa zlecenie, 31,50 zł brutto/h', context: baseContext({ workDate: '2027-01-03' }) },
    rules,
  );
  assert.equal(exact2026.status, 'no_flags_found');
  assert.equal(exact2027.status, 'red_flags');
});

test('calendar and earlier-relative choices resolve ranges without a workDate', () => {
  const cases = [
    ['this_month', { start: '2026-12-01', end: '2026-12-31', openEnded: false }],
    ['next_month', { start: '2027-01-01', end: '2027-01-31', openEnded: false }],
    ['earlier', { start: '2026-01-01', end: '2026-12-27', openEnded: false }],
  ];
  for (const [workDateMode, expectedRange] of cases) {
    const result = evaluateOffer(
      {
        rawText: 'Umowa zlecenie, 35 zł brutto/h',
        context: baseContext({ workDate: null, workDateMode, today: '2026-12-28' }),
      },
      rules,
    );
    assert.equal(result.ok, true, workDateMode);
    assert.equal(result.workDateContext.date, null, workDateMode);
    assert.deepEqual(result.workDateContext.range, expectedRange, workDateMode);
  }
});

test('not sure yet and open future periods never return a clean result', () => {
  const notSure = evaluateOffer(
    {
      rawText: 'Umowa zlecenie, 35 zł brutto/h',
      context: baseContext({ workDate: null, workDateMode: 'not_sure' }),
    },
    rules,
  );
  assert.equal(notSure.ok, true);
  assert.equal(notSure.status, 'needs_review');
  assert.ok(notSure.flags.some((item) => item.ruleId === 'WORK_DATE_PERIOD_REVIEW'));
  assert.equal(notSure.workDateContext.date, null);

  const later = evaluateOffer(
    {
      rawText: 'Umowa zlecenie, 35 zł brutto/h',
      context: baseContext({ workDate: null, workDateMode: 'later', today: '2026-12-28' }),
    },
    rules,
  );
  assert.equal(later.ok, true);
  assert.equal(later.status, 'needs_review');
  assert.equal(later.workDateContext.range.start, '2028-01-01');
  assert.equal(later.workDateContext.range.end, null);
  assert.equal(later.workDateContext.range.openEnded, true);
  assert.ok(later.flags.some((item) => item.ruleId === 'UNKNOWN_WAGE_PERIOD'));
  assert.equal(later.flags.some((item) => item.severity === 'red_flag'), false);
});

test('an approximate period crossing the 26th birthday keeps ZUS and PIT boundaries honest', () => {
  const context = {
    dateOfBirth: '2000-05-10',
    payoutDate: '2026-05-10',
    workDateMode: 'range',
    workDateRange: { start: '2026-05-09', end: '2026-05-11' },
    educationStatus: 'university_student',
    isOwnEmployerOrBeneficiary: false,
    annualQualifyingIncomeWithinLimit: true,
    singleContractUpTo200PLN: false,
    isNonEmployeeContractor: true,
    isNonResidentFlatTax: false,
  };
  const approximate = evaluateOffer(
    { rawText: 'Umowa zlecenie, 35 zł brutto/h', context },
    rules,
  );
  assert.equal(approximate.ok, true);
  assert.equal(approximate.status, 'needs_review');
  assert.equal(approximate.workDateContext.range.start, '2026-05-09');
  assert.equal(approximate.deductionSummary.zus.status, 'unknown');
  // PIT uses the exact payout date and includes the 26th birthday.
  assert.equal(approximate.deductionSummary.pit.status, 'exempt_if_conditions_met');
  assert.ok(approximate.flags.some((item) => item.ruleId === 'WORK_DATE_AGE_REVIEW'));

  const exact = evaluateOffer(
    {
      rawText: 'Umowa zlecenie, 35 zł brutto/h',
      context: { ...context, workDateMode: 'exact', workDate: '2026-05-10', workDateRange: null },
    },
    rules,
  );
  assert.equal(exact.deductionSummary.zus.status, 'typically_applies');
  assert.equal(exact.deductionSummary.pit.status, 'exempt_if_conditions_met');
});

test('invalid context booleans and reversed pay ranges are rejected', () => {
  const invalidContext = evaluateOffer(
    {
      rawText: 'Umowa zlecenie, 35 zł brutto/h',
      context: baseContext({ isNonEmployeeContractor: 'yes' }),
    },
    rules,
  );
  assert.equal(invalidContext.ok, false);

  const reversedRange = evaluateOffer(
    {
      rawText: 'Umowa zlecenie, 35 zł brutto/h',
      context: baseContext(),
      overrides: { payMin: 40, payMax: 30 },
    },
    rules,
  );
  assert.equal(reversedRange.ok, false);
  assert.ok(reversedRange.errors.some((error) => error.includes('payMin')));
});