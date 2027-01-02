import test from 'node:test';
import assert from 'node:assert/strict';

import { parseOfferText } from '../src/parser.js';
import { parseScholarshipText } from '../src/scholarshipParser.js';
import { classifySearchResults, parseDuckDuckGoResults } from '../src/web.js';

test('immediate negation does not create job phrase flags', () => {
  const negated = [
    'Praca nie tylko dla studentów',
    'Praca nie wymagana wpłata wpisowego',
    'Praca nie bezpłatny okres próbny',
    'Praca nie pod kierownictwem',
  ];
  for (const text of negated) {
    assert.deepEqual(parseOfferText(text).matchedPhrases, [], text);
  }

  const positive = [
    ['Praca tylko dla studentów', 'university_students_only'],
    ['Wymagana wpłata wpisowego', 'upfront_fee'],
    ['Bezpłatny okres próbny', 'unpaid_trial'],
    ['Pod kierownictwem', 'employer_control'],
  ];
  for (const [text, tag] of positive) {
    assert.ok(parseOfferText(text).matchedPhrases.some((phrase) => phrase.tag === tag), text);
  }
});

test('negated contract types are not treated as present', () => {
  assert.equal(parseOfferText('Praca nie umowa o pracę').contractType, 'unknown');
  assert.equal(parseOfferText('Bez umowy o pracę').contractType, 'unknown');
  assert.equal(parseOfferText('Nie umowa o pracę, tylko umowa zlecenie').contractType, 'zlecenie');
  assert.equal(parseOfferText('Nie B2B, tylko umowa zlecenie').contractType, 'zlecenie');
});

test('negated gross and net cues do not make pay ambiguous', () => {
  assert.equal(parseOfferText('Praca nie brutto, tylko netto').grossNetExplicit, 'net');
  assert.equal(parseOfferText('Praca nie netto, tylko brutto').grossNetExplicit, 'gross');
  assert.equal(parseOfferText('Praca bez brutto').grossNetExplicit, 'unknown');
});

test('negated pay and weekly hours are not treated as offered values', () => {
  for (const text of ['Praca nie 35 zł brutto/h', 'Praca bez 5 000 zł brutto miesięcznie']) {
    const parsed = parseOfferText(text);
    assert.equal(parsed.payType, 'unknown', text);
    assert.equal(parsed.payMin, null, text);
  }
  assert.equal(parseOfferText('Praca nie 20 godzin tygodniowo').weeklyHours, null);
});

test('reversed scholarship amount ranges are normalized', () => {
  const parsed = parseScholarshipText('Stypendium 600–500 zł miesięcznie. Apply by 2027-01-31.');
  assert.deepEqual(
    parsed.amounts.map(({ value, minValue, maxValue }) => ({ value, minValue, maxValue })),
    [{ value: 600, minValue: 500, maxValue: 600 }],
  );
});

test('scholarship period inference does not leak across coordinated amounts', () => {
  const parsed = parseScholarshipText('Stypendium 500 zł i 600 zł miesięcznie oraz 700 zł.');
  assert.deepEqual(
    parsed.amounts.map(({ value, period }) => ({ value, period })),
    [
      { value: 500, period: 'one_time_or_unspecified' },
      { value: 600, period: 'monthly' },
      { value: 700, period: 'one_time_or_unspecified' },
    ],
  );
});

test('negated scholarship deadlines are ignored', () => {
  for (const text of [
    'Stypendium nie 31 stycznia 2027. Apply by 2027-02-01.',
    'Stypendium bez terminu 31 stycznia 2027. Apply by 2027-02-01.',
  ]) {
    assert.deepEqual(
      parseScholarshipText(text).deadlines.map((entry) => entry.date),
      ['2027-02-01'],
      text,
    );
  }
});

test('negated scholarship amounts and GPA are ignored', () => {
  const amount = parseScholarshipText('Stypendium nie 500 zł. Apply by 2027-01-31.');
  assert.deepEqual(amount.amounts, []);
  const gpa = parseScholarshipText('Stypendium nie GPA 3.80. Apply by 2027-01-31.');
  assert.equal(gpa.minGpa, null);
});

test('negated scholarship eligibility cues are ignored', () => {
  for (const text of [
    'Stypendium nie tylko dla studentów. Apply by 2027-01-31.',
    'Stypendium nie tylko dla uczniów szkół średnich. Apply by 2027-01-31.',
    'Stypendium nie 18+. Apply by 2027-01-31.',
  ]) {
    assert.deepEqual(parseScholarshipText(text).eligibilityCues, [], text);
  }
  assert.equal(
    parseScholarshipText('Stypendium tylko dla studentów. Apply by 2027-01-31.').eligibilityCues[0].tag,
    'university_only',
  );
});

test('DuckDuckGo snippets stay with their own result when an ad has no snippet', () => {
  const html = `<html><body>
    <a class="result__a" href="https://duckduckgo.com/y.js?ad=1">Sponsored</a>
    <a class="result__a" href="https://example.com/organic">Organic</a>
    <div class="result__snippet">Organic snippet</div>
  </body></html>`;
  assert.deepEqual(parseDuckDuckGoResults(html), [
    {
      title: 'Organic',
      url: 'https://example.com/organic',
      description: 'Organic snippet',
    },
  ]);
});

test('DuckDuckGo parser rejects unsafe redirect targets', () => {
  const html = `<html><body>
    <a class="result__a" href="/l/?uddg=javascript:alert(1)">Unsafe</a>
  </body></html>`;
  assert.deepEqual(parseDuckDuckGoResults(html), []);
});

test('job search URLs are not mistaken for concrete offer IDs', () => {
  for (const url of [
    'https://example.com/job-search',
    'https://example.com/job-offers',
    'https://example.com/vacancy-search',
  ]) {
    const [result] = classifySearchResults([{
      title: 'Job search results for Warszawa',
      url,
      description: '25 ofert pracy',
    }], 'job');
    assert.equal(result.category, 'search_list', url);
  }
});