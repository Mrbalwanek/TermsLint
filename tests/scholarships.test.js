import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateScholarship } from '../src/scholarshipEngine.js';
import { parseScholarshipText } from '../src/scholarshipParser.js';

test('extracts Polish deadline, monthly amount, docs, and calculates local PLN simulation', () => {
  const res = evaluateScholarship({
    rawText:
      'Stypendium dla uczniów szkół średnich: 500 zł miesięcznie. Średnia ocen min. 4,50. Termin składania wniosków: 31 stycznia 2027. Wymagane dokumenty: wniosek, świadectwo oraz zaświadczenie ze szkoły.',
    context: {
      todayDate: '2026-12-28',
      ageYears: 17,
      educationStatus: 'high_school',
      gpa: 4.8,
      monthsCount: 10,
    },
  });

  assert.equal(res.ok, true);
  assert.equal(res.deadlineSummary.nextDeadline, '2027-01-31');
  assert.equal(res.deadlineSummary.daysLeft, 34);
  assert.equal(res.localSimulation.estimatedTotalPLN, 5000);
  assert.deepEqual(
    res.docsFound.map((d) => d.id).sort(),
    ['application_form', 'enrollment_cert', 'transcript'],
  );
  assert.equal(res.status, 'no_flags_found');
});

test('flags passed deadline, low GPA, and university-only mismatch', () => {
  const res = evaluateScholarship({
    rawText:
      'Scholarship for university students only. Minimum GPA 3.80. Apply by December 15, 2026.',
    context: {
      todayDate: '2026-12-28',
      ageYears: 17,
      educationStatus: 'high_school',
      gpa: 3.4,
    },
  });

  assert.equal(res.status, 'red_flags');
  assert.ok(res.flags.some((f) => f.ruleId === 'DEADLINE_PASSED'));
  assert.ok(res.flags.some((f) => f.ruleId === 'GPA_BELOW_REQUIREMENT'));
  assert.ok(res.flags.some((f) => f.ruleId === 'SCHOLARSHIP_UNIVERSITY_ONLY'));
});

test('missing deadline returns needs_review with quote: null', () => {
  const res = evaluateScholarship({
    rawText: 'Program stypendialny 2 000 zł dla młodzieży.',
    context: { todayDate: '2026-12-28', ageYears: 17, educationStatus: 'high_school' },
  });

  assert.equal(res.status, 'needs_review');
  const flag = res.flags.find((f) => f.ruleId === 'MISSING_DEADLINE');
  assert.ok(flag);
  assert.equal(flag.quote, null);
});

test('parses English day-month dates, prefix currency, and GPA scale quotes', () => {
  const parsed = parseScholarshipText(
    'Apply by 15 December 2026. Minimum GPA 3.80/4.75. $200 cash.',
  );
  assert.deepEqual(parsed.deadlines, [
    { date: '2026-12-15', quote: '15 December 2026' },
  ]);
  assert.equal(parsed.minGpa, 3.8);
  assert.equal(parsed.minGpaQuote, 'GPA 3.80/4.75');
  assert.equal(parseScholarshipText('Średnia miesięczna 5 zł. GPA 3.8').minGpa, 3.8);
  assert.deepEqual(parsed.amounts, [
    { value: 200, currency: 'USD', period: 'one_time_or_unspecified', quote: '$200 cash' },
  ]);
});

test('extracts single-digit and periodic amounts without mixing currencies', () => {
  const parsed = parseScholarshipText(
    '5 zł, 500 zł miesięcznie, 2 000 zł rocznie, 1 000,50 PLN na miesiąc, 200 EUR, 50 zł / month.',
  );
  assert.deepEqual(
    parsed.amounts.map(({ value, currency, period }) => ({ value, currency, period })),
    [
      { value: 5, currency: 'PLN', period: 'one_time_or_unspecified' },
      { value: 500, currency: 'PLN', period: 'monthly' },
      { value: 2000, currency: 'PLN', period: 'yearly' },
      { value: 1000.5, currency: 'PLN', period: 'monthly' },
      { value: 200, currency: 'EUR', period: 'one_time_or_unspecified' },
      { value: 50, currency: 'PLN', period: 'monthly' },
    ],
  );
  assert.deepEqual(parseScholarshipText('18+ 18 zł 18% 18+ EUR').amounts, [
    { value: 18, currency: 'PLN', period: 'one_time_or_unspecified', quote: '18 zł' },
  ]);
  assert.deepEqual(parseScholarshipText('Apply by 2026 $200').amounts, [
    { value: 200, currency: 'USD', period: 'one_time_or_unspecified', quote: '$200' },
  ]);
  assert.deepEqual(parseScholarshipText('2026 PLN 500').amounts, [
    { value: 500, currency: 'PLN', period: 'one_time_or_unspecified', quote: 'PLN 500' },
  ]);
});

test('rejects impossible dates and accepts a valid leap day', () => {
  const parsed = parseScholarshipText(
    'Invalid 31 February 2027; valid 29 February 2028; ISO 2027-02-30.',
  );
  assert.deepEqual(parsed.deadlines.map((entry) => entry.date), ['2028-02-29']);
});

test('alarms at seven days but not at eight', () => {
  const soon = evaluateScholarship({
    rawText: 'Apply by 2027-01-04.',
    context: { todayDate: '2026-12-28' },
  });
  assert.equal(soon.deadlineSummary.daysLeft, 7);
  assert.ok(soon.flags.some((flag) => flag.ruleId === 'DEADLINE_SOON'));

  const later = evaluateScholarship({
    rawText: 'Apply by 2027-01-05.',
    context: { todayDate: '2026-12-28' },
  });
  assert.equal(later.deadlineSummary.daysLeft, 8);
  assert.equal(later.flags.some((flag) => flag.ruleId === 'DEADLINE_SOON'), false);
});

test('unknown profile fields produce review instead of invented mismatches', () => {
  const res = evaluateScholarship({
    rawText:
      'Scholarship for university students only. Minimum GPA 3.80. Applicants 18+. Apply by 2027-01-31.',
    context: { todayDate: '2026-12-28' },
  });
  assert.equal(res.status, 'needs_review');
  assert.deepEqual(
    [...res.missingFields].sort(),
    ['ageYears', 'educationStatus', 'gpa'],
  );
  assert.ok(res.flags.some((flag) => flag.ruleId === 'MISSING_USER_GPA'));
  assert.ok(res.flags.some((flag) => flag.ruleId === 'MISSING_EDUCATION_STATUS'));
  assert.ok(res.flags.some((flag) => flag.ruleId === 'MISSING_AGE'));
  assert.equal(res.flags.some((flag) => flag.ruleId === 'SCHOLARSHIP_UNIVERSITY_ONLY'), false);
  assert.equal(res.flags.some((flag) => flag.ruleId === 'SCHOLARSHIP_AGE_18_PLUS'), false);
});

test('deduplicates repeated eligibility evidence', () => {
  const res = evaluateScholarship({
    rawText: 'Only applicants 18+ and pełnoletni. Apply by 2027-01-31.',
    context: {
      todayDate: '2026-12-28',
      ageYears: 17,
      educationStatus: 'high_school',
    },
  });
  assert.equal(
    res.flags.filter((flag) => flag.ruleId === 'SCHOLARSHIP_AGE_18_PLUS').length,
    1,
  );
});

test('extracts all six document types and preserves full evidence quotes', () => {
  const parsed = parseScholarshipText(
    'Documents: application form, income proof, transcript, motivation letter, recommendation letter, enrollment certificate.',
  );
  assert.deepEqual(
    parsed.requiredDocs.map((doc) => doc.id).sort(),
    [
      'application_form',
      'enrollment_cert',
      'income_proof',
      'motivation_letter',
      'recommendation',
      'transcript',
    ],
  );
  const polish = parseScholarshipText('Wymagane: zaświadczenie o dochodach.');
  assert.equal(polish.requiredDocs[0].quote, 'zaświadczenie o dochodach');
});

test('keeps source metadata and excludes USD from local PLN simulation', () => {
  const res = evaluateScholarship({
    rawText: 'Apply by 2027-01-31. $200 cash and 500 USD monthly.',
    sourceMode: 'live',
    sourceUrl: 'https://example.com/scholarship',
    fetchedAt: '2026-12-28T12:00:00.000Z',
    context: { todayDate: '2026-12-28', monthsCount: 10 },
  });
  assert.equal(res.sourceMode, 'live');
  assert.equal(res.sourceUrl, 'https://example.com/scholarship');
  assert.equal(res.fetchedAt, '2026-12-28T12:00:00.000Z');
  assert.equal(res.localSimulation, null);
  assert.deepEqual(res.documentsToCollect, res.docsFound);
});

test('rejects invalid profile input instead of returning a clean result', () => {
  const base = {
    rawText: 'Apply by 2027-01-31.',
    context: { todayDate: '2026-12-28' },
  };
  assert.equal(evaluateScholarship({ ...base, rawText: '' }).ok, false);
  assert.equal(
    evaluateScholarship({ ...base, context: { todayDate: '2026-02-30' } }).ok,
    false,
  );
  assert.equal(
    evaluateScholarship({ ...base, context: { ...base.context, ageYears: -1 } }).ok,
    false,
  );
  assert.equal(
    evaluateScholarship({ ...base, context: { ...base.context, gpa: Number.NaN } }).ok,
    false,
  );
  assert.equal(
    evaluateScholarship({ ...base, context: { ...base.context, educationStatus: 'college' } }).ok,
    false,
  );
});