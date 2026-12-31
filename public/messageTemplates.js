// Deterministic, polite follow-up questions built from triggered flag ruleIds.
// Never uses AI and never accuses an employer of fraud or illegality.

const QUESTION_TEMPLATES = {
  MISSING_CONTRACT_TYPE: {
    pl: 'Jaki dokładnie rodzaj umowy planują Państwo zawrzeć (np. umowa o pracę, zlecenie, o dzieło)?',
    en: 'What exact type of contract will be signed (e.g., uop employment, zlecenie mandate, or dzielo)?',
  },
  AMBIGUOUS_CONTRACT_TYPE: {
    pl: 'W ogłoszeniu pojawiło się kilka typów umów — która z nich dotyczy mojego przypadku?',
    en: 'The listing mentions multiple contract types — which one would apply to this role?',
  },
  MISSING_PAY: {
    pl: 'Czy mogą Państwo podać konkretną stawkę godzinową lub miesięczną?',
    en: 'Could you share the exact hourly or monthly pay rate?',
  },
  AMBIGUOUS_PAY_TYPE: {
    pl: 'W ogłoszeniu podano stawkę godzinową i miesięczną — jak dokładnie będzie rozliczane wynagrodzenie?',
    en: 'Both hourly and monthly rates are mentioned — how will pay be calculated in practice?',
  },
  AMBIGUOUS_GROSS_NET: {
    pl: 'Czy podana stawka jest kwotą brutto czy netto?',
    en: 'Is the listed pay rate gross (brutto) or net (netto)?',
  },
  NET_RATE_CANNOT_COMPARE_DIRECTLY: {
    pl: 'Czy mogą Państwo podać równowartość podanej stawki w kwocie brutto?',
    en: 'Could you share the gross (brutto) equivalent of the listed net rate?',
  },
  MISSING_UOP_FTE: {
    pl: 'O jaki wymiar etatu chodzi (np. pełny etat, 1/2 etatu)?',
    en: 'What FTE / fraction of full-time work does this salary cover (e.g., full-time, 0.5 FTE)?',
  },
  BELOW_MIN_WAGE_HOURLY: {
    pl: 'Czy podana stawka brutto za godzinę będzie dostosowana do minimalnej stawki godzinowej obowiązującej w dacie wykonywania pracy?',
    en: 'Will the gross hourly rate be adjusted to meet the statutory minimum hourly rate effective on the work date?',
  },
  RANGE_CROSSES_MIN_WAGE_HOURLY: {
    pl: 'Od czego zależy konkretna stawka z podanych widełek i czy kwota w umowie będzie co najmniej równa ustawowej stawce minimalnej?',
    en: 'What determines the final rate within the listed range, and will the contract rate meet the statutory minimum?',
  },
  UOP_BELOW_MIN_WAGE_MONTHLY: {
    pl: 'Czy wynagrodzenie brutto będzie dostosowane do minimalnego wynagrodzenia dla wskazanego wymiaru etatu w dacie rozpoczęcia pracy?',
    en: 'Will the gross monthly pay match the statutory minimum prorated for this FTE on the start date?',
  },
  UOP_RANGE_CROSSES_MIN_WAGE: {
    pl: 'Od czego zależy ostateczna kwota wynagrodzenia z widełek?',
    en: 'What determines the exact salary within the listed range?',
  },
  AGE_MIN_RESTRICTION_MISMATCH: {
    pl: 'W ogłoszeniu jest wzmianka o wieku 18+ — czy przyjmują Państwo również osoby w wieku poniżej 18 lat (np. za zgodą rodzica)?',
    en: 'The post mentions an 18+ requirement — do you also accept applicants under 18 (e.g., with parental consent)?',
  },
  STUDENT_STATUS_MISMATCH: {
    pl: 'Czy akceptują Państwo także uczniów szkoły średniej, czy wyłącznie studentów uczelni wyższej?',
    en: 'Do you accept high school pupils as well, or only university students?',
  },
  MINOR_NIGHT_WORK_REVIEW: {
    pl: 'W jakich dokładnie godzinach odbywają się zmiany (czy obejmują porę nocną 22:00–6:00)?',
    en: 'What are the exact shift hours (do they include night hours such as 22:00–06:00)?',
  },
  UNPAID_TRIAL_CLAUSE: {
    pl: 'Czy dzień/okres próbny jest płatny na podstawie podpisanej umowy?',
    en: 'Is the trial day/period paid under a signed contract?',
  },
  UPFRONT_FEE_CLAUSE: {
    pl: 'W ogłoszeniu wspomniano o opłacie/wpłacie — za co dokładnie jest ta kwota i czy można zacząć bez żadnych opłat z góry?',
    en: 'The post mentions a fee/deposit — what is it for, and is it possible to start without paying upfront?',
  },
  SUBSTANCE_OVER_TITLE_REVIEW: {
    pl: 'Jak dokładnie wygląda organizacja pracy — czy grafik i miejsce są narzucone z góry?',
    en: 'How is work organized in practice — are the schedule and workplace fixed by the employer?',
  },
  UNSUPPORTED_CONTRACT_PAY_COMBINATION: {
    pl: 'Czy mogą Państwo potwierdzić typ umowy i sposób obliczania wynagrodzenia dla tej kombinacji?',
    en: 'Could you confirm the contract type and how pay is calculated for this combination?',
  },
  UNKNOWN_WAGE_PERIOD: {
    pl: 'Czy mogą Państwo potwierdzić datę rozpoczęcia pracy i stawkę obowiązującą w tym okresie?',
    en: 'Could you confirm the work start date and the rate applicable for this period?',
  },
  WORK_DATE_PERIOD_REVIEW: {
    pl: 'Czy mogą Państwo potwierdzić dokładną datę rozpoczęcia pracy oraz obowiązywanie podanych warunków od tej daty?',
    en: 'Could you confirm the exact work start date and that the listed terms apply from that date?',
  },
};

export function generateEmployerMessage(flags = [], lang = 'en') {
  const safeLang = lang === 'en' ? 'en' : 'pl';
  const seen = new Set();
  const questions = [];

  for (const flag of flags) {
    const id = flag?.ruleId;
    if (!id || seen.has(id)) continue;
    const template = QUESTION_TEMPLATES[id];
    if (!template) continue;
    seen.add(id);
    questions.push(template[safeLang]);
  }

  if (questions.length === 0) {
    return { questions: [], text: '' };
  }

  const lines =
    safeLang === 'pl'
      ? [
          'Dzień dobry, jestem zainteresowany/a Państwa ofertą pracy. Zanim umówimy się na rozmowę lub podpisanie umowy, chciałbym/chciałabym krótko dopytać o kilka szczegółów:',
          '',
          ...questions.map((q, i) => `${i + 1}. ${q}`),
          '',
          'Z góry dziękuję za odpowiedź i pozdrawiam serdecznie!',
        ]
      : [
          'Hello, I am interested in this job offer. Before moving forward or signing a contract, could you please clarify a few details?',
          '',
          ...questions.map((q, i) => `${i + 1}. ${q}`),
          '',
          'Thank you in advance for your reply!',
        ];

  return { questions, text: lines.join('\n') };
}