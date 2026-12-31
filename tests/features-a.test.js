import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LANG,
  TRANSLATIONS,
  getLang,
  translateDashboardText,
  translateReportLabel,
  translateReportText,
  translateRuleId,
  translateStatus,
} from '../public/languages.js';
import { generateEmployerMessage } from '../public/messageTemplates.js';
import { createOfferStorage, compareOffers } from '../public/compareStore.js';

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

test('languages has matching top-level keys and statusDescriptions in EN and PL', () => {
  assert.deepEqual(Object.keys(TRANSLATIONS.en).sort(), Object.keys(TRANSLATIONS.pl).sort());
  assert.deepEqual(
    Object.keys(TRANSLATIONS.en.statusDescriptions).sort(),
    Object.keys(TRANSLATIONS.pl.statusDescriptions).sort(),
  );
});

test('EN is the default and source quotes are not translated', () => {
  assert.equal(DEFAULT_LANG, 'en');
  assert.equal(getLang(), 'en');
  assert.equal(translateReportText('Night shift', 'pl'), 'Night shift');
});

test('employer message generator deduplicates flags and stays polite', () => {
  const flags = [
    { ruleId: 'MISSING_CONTRACT_TYPE' },
    { ruleId: 'AMBIGUOUS_GROSS_NET' },
    { ruleId: 'MISSING_CONTRACT_TYPE' },
    { ruleId: 'UPFRONT_FEE_CLAUSE' },
  ];
  const pl = generateEmployerMessage(flags, 'pl');
  assert.equal(pl.questions.length, 3);
  assert.doesNotMatch(pl.text, /oszust|scam|nielegal/i);

  const en = generateEmployerMessage(flags, 'en');
  assert.equal(en.questions.length, 3);
  assert.doesNotMatch(en.text, /fraud|scam|illegal/i);
});

test('employer message generator returns empty text when no relevant flags match', () => {
  const empty = generateEmployerMessage([{ ruleId: 'DZIELO_NO_HOURLY_MIN' }], 'en');
  assert.equal(empty.questions.length, 0);
  assert.equal(empty.text, '');
});

test('employer message generator defaults to EN and covers unsupported combinations', () => {
  const message = generateEmployerMessage([{ ruleId: 'UNSUPPORTED_CONTRACT_PAY_COMBINATION' }]);
  assert.match(message.text, /^Hello/);
  assert.doesNotMatch(message.text, /fraud|scam|illegal/i);
});

test('employer message asks for an exact work start date in EN and PL', () => {
  const flags = [{ ruleId: 'WORK_DATE_PERIOD_REVIEW' }, { ruleId: 'WORK_DATE_PERIOD_REVIEW' }];
  const pl = generateEmployerMessage(flags, 'pl');
  assert.equal(pl.questions.length, 1);
  assert.match(pl.questions[0], /dokładną datę rozpoczęcia pracy/);
  assert.match(pl.text, /1\. Czy mogą Państwo potwierdzić/);

  const en = generateEmployerMessage(flags, 'en');
  assert.equal(en.questions.length, 1);
  assert.match(en.questions[0], /exact work start date/);
  assert.match(en.text, /1\. Could you confirm/);
});

test('offer storage does nothing when saveEnabled is false and clears cleanly when true', () => {
  const storage = createOfferStorage(memoryStorage());
  const sample = { id: '1', label: 'Cafe', status: 'needs_review', contractType: 'zlecenie', payType: 'hourly', payMin: 31.4, payMax: 31.4, grossNetExplicit: 'gross', redFlagCount: 0, reviewFlagCount: 1, zusStatus: 'exempt_if_conditions_met', pitStatus: 'exempt_if_conditions_met' };

  const disabled = storage.saveOffer(sample, false);
  assert.equal(disabled.saved, false);
  assert.equal(disabled.items.length, 0);

  const enabled = storage.saveOffer(sample, true);
  assert.equal(enabled.saved, true);
  assert.equal(enabled.items.length, 1);

  assert.equal(storage.clearAll().length, 0);
  assert.equal(storage.loadAll().length, 0);
});

test('compareOffers returns factual rows without picking a winner', () => {
  const a = { status: 'red_flags', contractType: 'zlecenie', payType: 'hourly', payMin: 30, payMax: 30, grossNetExplicit: 'gross', redFlagCount: 1, reviewFlagCount: 0, zusStatus: 'exempt_if_conditions_met', pitStatus: 'exempt_if_conditions_met' };
  const b = { status: 'needs_review', contractType: 'zlecenie', payType: 'hourly', payMin: 33, payMax: 36, grossNetExplicit: 'unknown', redFlagCount: 0, reviewFlagCount: 1, zusStatus: 'unknown', pitStatus: 'unknown' };
  const diff = compareOffers(a, b);
  assert.equal(diff.rows.find((r) => r.field === 'pay').b, '33–36 PLN (hourly, unknown)');
  assert.equal(diff.winner, undefined);
});

test('plain-language field help and payout unknown text are available in EN and PL', () => {
  const helpKeys = [
    'helpWorkDate',
    'helpOwnEmployer',
    'helpPayoutDate',
    'helpUnder26Zus',
    'helpUnder26Pit',
    'helpAnnualLimit',
    'helpSmallContract',
    'helpNonEmployee',
    'helpNonResident',
  ];
  for (const lang of ['en', 'pl']) {
    assert.ok(TRANSLATIONS[lang].payoutDateUnknown);
    assert.ok(TRANSLATIONS[lang].payoutDateHint);
    for (const key of helpKeys) {
      assert.ok(TRANSLATIONS[lang][key], `${lang}: missing ${key}`);
    }
  }
  assert.equal(TRANSLATIONS.en.workDateLabel, 'Work start date');
  assert.equal(TRANSLATIONS.pl.workDateLabel, 'Data rozpoczęcia pracy');
  assert.equal(TRANSLATIONS.pl.payoutDateUnknown, 'Nie wiem');
});

test('status and rule labels are readable in both UI languages', () => {
  assert.equal(translateStatus('red_flags', 'en'), 'Issues found');
  assert.equal(translateStatus('red_flags', 'pl'), 'Wykryto problemy');
  assert.equal(translateStatus('no_flags_found', 'pl'), 'Brak wykrytych flag — nie gwarantuje bezpieczeństwa');
  assert.equal(translateRuleId('GPA_BELOW_REQUIREMENT', 'en'), 'GPA below requirement');
  assert.equal(translateRuleId('GPA_BELOW_REQUIREMENT', 'pl'), 'Średnia poniżej wymaganej');
  assert.equal(translateReportLabel('red_flag', 'en'), 'Error');
  assert.equal(translateReportLabel('red_flag', 'pl'), 'błąd');
  assert.equal(translateReportLabel('exempt_if_conditions_met', 'en'), 'Exemption if conditions are met');
  assert.equal(
    translateReportText('Provide dateOfBirth or integer ageYearsOnWorkDate between 13 and 99.', 'en'),
    'Enter your age on the work date as a whole number from 13 to 99, or provide your date of birth.',
  );
  assert.equal(
    translateReportText('Provide dateOfBirth or integer ageYearsOnWorkDate between 13 and 99.', 'pl'),
    'Podaj wiek na dzień rozpoczęcia pracy jako całą liczbę od 13 do 99 albo datę urodzenia.',
  );
  assert.equal(
    translateReportText('ageYearsOnWorkDate (17) conflicts with dateOfBirth (26).', 'en'),
    'The entered age (17) does not match the age calculated from your date of birth (26).',
  );
});

test('dashboard templates and API errors translate without losing values', () => {
  assert.equal(
    translateDashboardText('5 result(s). Choose Load & check.', 'pl'),
    '5 wynik(ów). Wybierz „Załaduj i sprawdź”.',
  );
  assert.equal(
    translateDashboardText('Web search is temporarily unavailable. Try a public link or paste the offer text.', 'pl'),
    'Wyszukiwanie w sieci jest chwilowo niedostępne. Spróbuj publicznego linku albo wklej tekst oferty.',
  );
  assert.equal(
    translateDashboardText('GradBuddy request failed (429).', 'pl'),
    'Żądanie GradBuddy nie powiodło się (kod 429).',
  );
  assert.equal(
    translateDashboardText('Paying this back would take more than your budget', 'pl'),
    'Spłata pożyczki przekroczyłaby Twój budżet',
  );
  assert.equal(
    translateDashboardText("You'd borrow $95,247 for college, and paying it back takes at least $1,410 a month. That is more than your budget.", 'pl'),
    'Szacowana kwota kredytu na studia to $95,247. Minimalna miesięczna rata wynosi $1,410. Przekracza to Twój budżet.',
  );
  assert.equal(
    translateDashboardText('monthsCount must be a positive whole number when payoutPeriod is custom.', 'pl'),
    'Wpisz dodatnią liczbę całkowitą miesięcy dla opcji „Inna liczba miesięcy”.',
  );
  assert.equal(
    translateDashboardText('payoutPeriod is not supported.', 'pl'),
    'payoutPeriod nie jest obsługiwany.',
  );
});

test('scholarship engine messages have Polish UI translations and no raw status codes', () => {
  const deadline = translateReportText('Deadline (2027-01-10) is in 1 day(s).', 'pl');
  assert.equal(deadline, 'Termin (2027-01-10) upływa za 1 dzień.');
  const gpa = translateReportText('Your entered GPA/average (4) is below the mentioned requirement (4.5).', 'pl');
  assert.match(gpa, /Twoja podana średnia/);
  const note = translateReportText('No flags found does NOT guarantee eligibility or an award — always read the official regulations.', 'pl');
  assert.doesNotMatch(note, /no_flags_found|day\(s\)|Your entered/);
});