import test from 'node:test';
import assert from 'node:assert/strict';
import { parseOfferText } from '../src/parser.js';
test('full numbers', () => {
  const r = parseOfferText('Stawka 1350 zł/h brutto');
  assert.equal(r.payMin, 1350);
  assert.equal(r.grossNetExplicit, 'gross');

  const dottedThousands = parseOfferText('Umowa o pracę, 1/2 etatu, 2.403 zł brutto miesięcznie');
  assert.equal(dottedThousands.payType, 'monthly');
  assert.equal(dottedThousands.payMin, 2403);

  const dottedDecimal = parseOfferText('Umowa o pracę, 1/2 etatu, 2.403,50 zł brutto miesięcznie');
  assert.equal(dottedDecimal.payMin, 2403.5);

  const dottedHourly = parseOfferText('Umowa zlecenie, stawka 2.403 zł brutto/h');
  assert.equal(dottedHourly.payType, 'hourly');
  assert.equal(dottedHourly.payMin, 2403);
});
test('decimal hours and natural wording', () => { assert.equal(parseOfferText('Praca 10,25 h/tydzień').weeklyHours, 10.25); assert.equal(parseOfferText('Ok. 10 godzin tygodniowo').weeklyHours, 10); });
test('za phrasing', () => { const h = parseOfferText('Oferujemy 35 zł za godzinę netto'); assert.equal(h.payType, 'hourly'); assert.equal(h.payMin, 35); assert.equal(h.grossNetExplicit, 'net'); const m = parseOfferText('Wynagrodzenie 4 806 zł brutto za miesiąc'); assert.equal(m.payType, 'monthly'); assert.equal(m.payMin, 4806); assert.equal(m.grossNetExplicit, 'gross'); });
test('ranges', () => { const r = parseOfferText('30–35 zł brutto/h'); assert.equal(r.payMin, 30); assert.equal(r.payMax, 35); });
test('fte negation', () => { assert.equal(parseOfferText('Praca na niepełny etat').uopFte, null); assert.equal(parseOfferText('Pełny etat').uopFte, 1); assert.equal(parseOfferText('1/2 etatu').uopFte, 0.5); });
test('ambiguity', () => { const c = parseOfferText('Umowa o pracę lub umowa zlecenie'); assert.equal(c.contractType, 'unknown'); assert.equal(c.contractAmbiguous, true); assert.deepEqual(c.detectedContractTypes, ['uop', 'zlecenie']); const p = parseOfferText('35 zł/h lub 4800 zł miesięcznie'); assert.equal(p.payType, 'unknown'); assert.equal(p.payAmbiguous, true); assert.equal(p.detectedPayOptions.length, 2); });
test('false positives', () => { assert.equal(parseOfferText('Wymagane 20+ lat doświadczenia').matchedPhrases.some(p => p.tag === 'age_min_restriction'), false); assert.equal(parseOfferText('Status studenta nie jest wymagany').matchedPhrases.some(p => p.tag === 'university_students_only'), false); assert.equal(parseOfferText('Brak opłat wpisowych').matchedPhrases.some(p => p.tag === 'upfront_fee'), false); });
test('fee commission schedule', () => { const r = parseOfferText('Wymagana wpłata wpisowego 200 zł. Wynagrodzenie wyłącznie prowizyjne, sam decydujesz o czasie pracy.'); assert.equal(r.matchedPhrases.some(p => p.tag === 'upfront_fee'), true); assert.equal(r.commissionOnly, true); assert.equal(r.selfScheduled, true); });
test('later fee after negation', () => { assert.equal(parseOfferText('Brak opłat wpisowych, ale wymagana wpłata wpisowego 200 zł.').matchedPhrases.find(p => p.tag === 'upfront_fee').quote, 'wpłata wpisowego'); });
test('not full time and negated commission', () => { assert.equal(parseOfferText('Praca not full-time').uopFte, null); assert.equal(parseOfferText('Wynagrodzenie nie jest wyłącznie prowizyjne').commissionOnly, null); });
test('exact quotes', () => { const r = parseOfferText('Umowa zlecenie, stawka 32,30 zł brutto/h'); assert.equal(r.quotes.contract[0].quote, 'Umowa zlecenie'); assert.equal(r.quotes.pay, '32,30 zł brutto/h'); assert.equal(r.quotes.grossNet, 'brutto'); });

test('does not false-match "mieszanina" as monthly pay and keeps full Polish quotes', () => {
  assert.equal(parseOfferText('4 806 zł/mieszanina').payType, 'unknown');
  assert.equal(parseOfferText('35 zł za godzinę netto').quotes.pay, '35 zł za godzinę');
  assert.equal(parseOfferText('Praca 10 godzinę/tydzień').weeklyHours, 10);
});

test('handles negated FTE and self-scheduled clauses', () => {
  assert.equal(parseOfferText('Praca nie jest na pełny etat').uopFte, null);
  assert.equal(parseOfferText('Nie jest to full-time').uopFte, null);
  assert.equal(parseOfferText('You cannot set your own schedule').selfScheduled, null);
});