// Quotes from the pasted offer always stay in their original language.
export const DEFAULT_LANG = 'en';

export const TRANSLATIONS = {
  en: {
    appTag: 'PL · 2026/2027',
    disclaimer: 'Decision support for everyday use — not legal, tax, or financial advice.',
    pageTitle: 'TermsLint — Job Offers',
    metaDescription: 'TermsLint — review job offers in Poland. Decision support, not legal advice.',
    homeLabel: 'TermsLint — home',
    edition: 'Job Offers / PL',
    kicker: 'Job offers / decision support',
    pageHeading: 'Job Offers',
    introLede: 'Search the web, paste a public link, or enter offer text to review the terms.',
    rulesNote: 'Rules are explicit. Quotes come from your text, and unknown information is not guessed.',
    inputTitle: 'Job offer',
    inputSubtitle: 'Choose web search, a public link, or paste offer text manually.',
    rawTextLabel: 'Job offer text (Polish or English)',
    rawTextPlaceholder: 'Paste the job listing text here...',
    samplesLabel: 'Synthetic test examples:',
    sampleRate2026: '2026 rate',
    sampleRange: 'Rate range / review',
    sampleMinor: 'Minor / review',
    sampleVague: 'Incomplete / unknown',
    samplesHint: 'These examples include incomplete and ambiguous cases. Unknown values are not guessed; the report is decision support, not legal verification.',
    demoExamplesSummary: 'DEMO — test data (examples)',
    demoOfferNote: 'Synthetic demo data only — not a real job offer or legal advice.',
    demoScholarshipNote: 'Synthetic demo data only — not real scholarship regulations or an eligibility guarantee.',
    demoCollegeNote: 'Synthetic demo form values only. GradBuddy is contacted only when you submit the form.',
    demoDataLoaded: 'Synthetic demo data loaded. Review it before running the check.',
    sampleScholarshipComplete: 'Complete / clean demo',
    sampleScholarshipIncomplete: 'Incomplete / unknown demo',
    sampleScholarshipGpa: 'GPA below requirement demo',
    sampleCollegeEconomics: 'Economics / MN demo',
    sampleCollegeComputerScience: 'Computer Science / MN demo',
    workDateLabel: 'Work start date',
    ageLabel: 'Age on work date',
    ageRequirementLabel: 'Age requirement in offer',
    educationLabel: 'Education status',
    ownEmployerLabel: 'Is the contractor the same as your employer?',
    runCheck: 'Run check',
    clear: 'Clear',
    reportTitle: 'Offer report',
    reportReady: 'Ready',
    emptyState: 'Paste an offer or load a synthetic test example, enter your context, and click Run check.',
    emptyTitle: 'The report will appear here',
    emptyStateClean: 'Paste an offer, enter your context, and click Run check.',
    findingsLabel: 'Findings',
    deductionsLabel: 'Deductions (separate checks)',
    messageTitle: 'Polite message to employer (copy & paste)',
    messageHint: 'Built from templates — no AI used. Always read before sending.',
    messageEmpty: 'No matching clarification questions for these findings.',
    copyMessage: 'Copy message',
    copied: 'Copied',
    copyError: 'Could not copy. Select the text and copy it manually.',
    saveToggleLabel: 'Save checked offers in this browser (optional, localStorage only)',
    clearSaved: 'Clear saved offers',
    compareTitle: 'Compare two saved offers (A vs B)',
    compareHint: 'Factual comparison only — does not declare a winner or guarantee safety.',
    compareA: 'Offer A',
    compareB: 'Offer B',
    compareButton: 'Compare A vs B',
    compareEmpty: 'Select two saved offers to compare.',
    compareNoSaved: 'No saved offers yet. Enable saving and run a check.',
    languageLabel: 'Language',
    educationUnknown: 'Not selected',
    educationHighSchool: 'High school / technical school student',
    educationUniversity: 'University student',
    educationPhd: 'PhD / postgraduate studies',
    educationGap: 'Break between degrees',
    educationNotStudent: 'Not studying',
    notProvided: 'Not provided',
    noOtherEntity: 'No — another entity',
    yesSameEmployer: 'Yes — the same employer',
    yes: 'Yes',
    no: 'No',
    optionalBirthPit: 'Optional: date of birth and PIT Zero details',
    dateOfBirthLabel: 'Date of birth',
    payoutDateLabel: 'Expected payout date (if known)',
    under26ZusLabel: 'Under 26 on the work start date (ZUS)',
    under26PitLabel: 'Under 26 on the expected payout date (PIT)',
    annualLimitLabel: 'Is your qualifying annual income within PLN 85,528?',
    smallContractLabel: 'Is this a single contract of PLN 200 gross or less?',
    nonEmployeeLabel: 'Are you a contractor, not an employee?',
    nonResidentLabel: 'Does flat-rate tax for non-residents apply?',
    manualOverrides: 'Manual corrections to parsed fields',
    overrideNote: 'An empty field means the parsed value. Enter null to explicitly clear the field.',
    contractTypeLabel: 'Contract type',
    payTypeLabel: 'Pay unit',
    payMinLabel: 'Minimum pay (PLN)',
    payMaxLabel: 'Maximum pay (PLN)',
    grossNetLabel: 'Gross / net',
    weeklyHoursLabel: 'Hours per week',
    fteLabel: 'FTE (uop)',
    commissionLabel: 'Commission only?',
    selfScheduledLabel: 'Self-scheduled time and place?',
    useParsed: 'Use parsed',
    clearNull: 'Clear (null)',
    contractUop: 'uop — employment contract',
    contractZlecenie: 'zlecenie',
    contractDzielo: 'dzielo',
    contractB2b: 'b2b',
    contractUnknown: 'unknown',
    payHourly: 'hourly',
    payMonthly: 'monthly',
    payUnknown: 'unknown',
    gross: 'gross',
    net: 'net',
    grossNetUnknown: 'unknown',
    sourceWaiting: 'Waiting for data',
    sourceValidationError: 'Validation error',
    sourceSynthetic: 'Synthetic example',
    sourceLive: 'Live source',
    sourceRelatedListingsTrimmed: 'Related listings omitted for analysis; original text is preserved.',
    sourcePasted: 'Pasted text',
    sourceSampleLoaded: 'Synthetic example loaded',
    validationErrorTitle: 'The check could not be completed:',
    rulesLoadError: 'Could not load rules/pl.json.',
    missingFieldsTitle: 'Missing fields to complete:',
    noFlagsMessage: 'No textual flags. The report still requires ZUS or PIT context.',
    noFlagsContextMessage: 'The configured checks found no issues for the provided data.',
    officialSource: 'Official source',
    source: 'Source',
    effectiveFrom: 'Effective from',
    parsedFieldsTitle: 'Parsed and effective fields',
    parsedFieldsHint: 'Effective values after overrides. null or unknown means the offer or context does not provide them.',
    footerStrong: 'TermsLint supports decisions but does not replace legal, tax, or financial verification.',
    footerSpan: ' Always confirm the terms with the employer and in official sources.',
    boardEyebrow: 'Optional report tools',
    boardTitle: 'Decision board',
    boardStagesTitle: 'Decision stages',
    boardDetailsTitle: 'Optional decision board',
    boardHelp: 'Drag a card between columns or use the Change stage button.',
    resetBoard: 'Reset board',
    boardEmptyStatus: 'The board is empty.',
    boardEmptyLane: 'Drag a card here.',
    boardNoFlags: 'No flags to move.',
    boardCardsCount: '{count} cards on the board. You can move them freely.',
    quoteContext: 'Quote in context',
    close: 'Close',
    changeStage: 'Change stage',
    quoteButton: 'Show in text',
    quoteMissing: 'This quote was not found literally in the current text.',
    filterAll: 'All',
    filterRedFlag: 'Errors',
    filterReview: 'Needs review',
    filterInfo: 'Info',
    filterStatusEmpty: 'Run a check to populate the board.',
    filterStatusCount: 'Visible findings: {visible} of {total}. Shortcuts 1–4 change the filter.',
    stageReview: 'To review',
    stageDiscuss: 'To discuss',
    stageDone: 'Closed',
    cardAria: '{ruleId}. Drag the card or use the button to change stage.',
    statusDescriptions: {
      no_flags_found: 'No configured rules matched. This does NOT mean the offer is safe or legally verified — always confirm details directly.',
      needs_review: 'Some fields are missing, ambiguous, or need manual verification before signing.',
      red_flags: 'One or more confirmed values conflict with a statutory threshold for the selected contract type and work date.',
    },
  },
  pl: {
    appTag: 'PL · 2026/2027',
    disclaimer: 'Wsparcie codziennych decyzji — nie jest to porada prawna, podatkowa ani finansowa.',
    pageTitle: 'TermsLint — Oferty pracy',
    metaDescription: 'TermsLint — kontrola ofert pracy w Polsce. Wsparcie decyzji, nie porada prawna.',
    homeLabel: 'TermsLint — strona główna',
    edition: 'Oferty pracy / PL',
    kicker: 'Oferty pracy / wsparcie decyzji',
    pageHeading: 'Oferty pracy',
    introLede: 'Wyszukaj w sieci, wklej publiczny link albo wpisz treść ogłoszenia, aby sprawdzić warunki.',
    rulesNote: 'Reguły są zapisane jawnie. Cytaty pochodzą z Twojego tekstu, a nieznane informacje nie są zgadywane.',
    inputTitle: 'Oferta pracy',
    inputSubtitle: 'Wybierz wyszukiwanie w sieci, publiczny link albo ręczne wklejenie tekstu.',
    rawTextLabel: 'Tekst ogłoszenia (polski lub angielski)',
    rawTextPlaceholder: 'Wklej tutaj treść ogłoszenia...',
    samplesLabel: 'Syntetyczne przykłady testowe:',
    sampleRate2026: 'Stawka 2026',
    sampleRange: 'Widełki / do sprawdzenia',
    sampleMinor: 'Niepełnoletni / do sprawdzenia',
    sampleVague: 'Niekompletna / nieznana',
    samplesHint: 'Przykłady obejmują też niekompletne i niejednoznaczne przypadki. Nieznanych wartości nie zgadujemy; raport wspiera decyzję, ale nie zastępuje weryfikacji prawnej.',
    demoExamplesSummary: 'DEMO — dane testowe (przykłady)',
    demoOfferNote: 'Tylko syntetyczne dane demo — nie są prawdziwą ofertą pracy ani poradą prawną.',
    demoScholarshipNote: 'Tylko syntetyczne dane demo — nie są prawdziwym regulaminem stypendium ani gwarancją kwalifikacji.',
    demoCollegeNote: 'Tylko syntetyczne dane formularza demo. GradBuddy jest kontaktowany tylko po wysłaniu formularza.',
    demoDataLoaded: 'Załadowano syntetyczne dane demo. Przejrzyj je przed sprawdzeniem.',
    sampleScholarshipComplete: 'Kompletne / czyste demo',
    sampleScholarshipIncomplete: 'Niekompletne / nieznane demo',
    sampleScholarshipGpa: 'GPA poniżej wymagania — demo',
    sampleCollegeEconomics: 'Ekonomia / MN — demo',
    sampleCollegeComputerScience: 'Informatyka / MN — demo',
    workDateLabel: 'Data rozpoczęcia pracy',
    ageLabel: 'Wiek w dniu pracy',
    ageRequirementLabel: 'Wymóg wieku w ogłoszeniu',
    educationLabel: 'Status edukacji',
    ownEmployerLabel: 'Czy zleceniodawca jest tym samym pracodawcą?',
    runCheck: 'Sprawdź ofertę',
    clear: 'Wyczyść',
    reportTitle: 'Raport oferty',
    reportReady: 'Gotowe',
    emptyState: 'Wklej ofertę lub wybierz przykład testowy, uzupełnij dane i kliknij Sprawdź ofertę.',
    emptyTitle: 'Tu pojawi się raport',
    emptyStateClean: 'Wklej ofertę, uzupełnij kontekst i kliknij Sprawdź ofertę.',
    findingsLabel: 'Wykryte uwagi',
    deductionsLabel: 'Składki i podatek (osobne sprawdzenie)',
    messageTitle: 'Grzeczna wiadomość do pracodawcy (kopiuj i wklej)',
    messageHint: 'Składane z gotowych szablonów — bez AI. Przeczytaj przed wysłaniem.',
    messageEmpty: 'Brak dopasowanych pytań do tych ustaleń.',
    copyMessage: 'Kopiuj wiadomość',
    copied: 'Skopiowano',
    copyError: 'Nie udało się skopiować. Zaznacz tekst i skopiuj go ręcznie.',
    saveToggleLabel: 'Zapisuj sprawdzone oferty w tej przeglądarce (opcjonalnie, tylko localStorage)',
    clearSaved: 'Usuń zapisane oferty',
    compareTitle: 'Porównaj dwie zapisane oferty (A vs B)',
    compareHint: 'Tylko zestawienie faktów — nie wskazuje „zwycięzcy” ani nie gwarantuje bezpieczeństwa.',
    compareA: 'Oferta A',
    compareB: 'Oferta B',
    compareButton: 'Porównaj A vs B',
    compareEmpty: 'Wybierz dwie zapisane oferty do porównania.',
    compareNoSaved: 'Nie ma jeszcze zapisanych ofert. Włącz zapisywanie i wykonaj sprawdzenie.',
    languageLabel: 'Język',
    educationUnknown: 'Nie wybrano',
    educationHighSchool: 'Uczeń liceum / technikum',
    educationUniversity: 'Student studiów',
    educationPhd: 'Doktorat / studia podyplomowe',
    educationGap: 'Przerwa między etapami nauki',
    educationNotStudent: 'Nie uczę się',
    notProvided: 'Nie podano',
    noOtherEntity: 'Nie — inny podmiot',
    yesSameEmployer: 'Tak — ten sam pracodawca',
    yes: 'Tak',
    no: 'Nie',
    optionalBirthPit: 'Opcjonalnie: data urodzenia i szczegóły PIT Zero',
    dateOfBirthLabel: 'Data urodzenia',
    payoutDateLabel: 'Przewidywana data wypłaty (jeśli znasz)',
    under26ZusLabel: 'Poniżej 26 lat na dzień rozpoczęcia pracy (ZUS)',
    under26PitLabel: 'Poniżej 26 lat na dzień wypłaty (PIT)',
    annualLimitLabel: 'Czy roczny dochód objęty ulgą mieści się w limicie 85 528 zł?',
    smallContractLabel: 'Czy to pojedyncza umowa zlecenie do 200 zł brutto?',
    nonEmployeeLabel: 'Czy jesteś wykonawcą, nie pracownikiem?',
    nonResidentLabel: 'Czy dotyczy Cię podatek zryczałtowany dla nierezydenta?',
    manualOverrides: 'Ręczne poprawki pól sparsowanych',
    overrideNote: 'Puste pole oznacza wartość z tekstu. Wpisz null, aby jawnie wyczyścić pole.',
    contractTypeLabel: 'Typ umowy',
    payTypeLabel: 'Jednostka wynagrodzenia',
    payMinLabel: 'Wynagrodzenie min. (PLN)',
    payMaxLabel: 'Wynagrodzenie max. (PLN)',
    grossNetLabel: 'Brutto / netto',
    weeklyHoursLabel: 'Godziny tygodniowo',
    fteLabel: 'Wymiar etatu (uop)',
    commissionLabel: 'Tylko prowizja?',
    selfScheduledLabel: 'Samodzielny czas i miejsce?',
    useParsed: 'Użyj parsowanego',
    clearNull: 'Wyczyść (null)',
    contractUop: 'uop — umowa o pracę',
    contractZlecenie: 'zlecenie',
    contractDzielo: 'dzielo',
    contractB2b: 'b2b',
    contractUnknown: 'unknown',
    payHourly: 'godzinowa',
    payMonthly: 'miesięczna',
    payUnknown: 'unknown',
    gross: 'brutto',
    net: 'netto',
    grossNetUnknown: 'unknown',
    sourceWaiting: 'Oczekuje na dane',
    sourceValidationError: 'Błąd walidacji',
    sourceSynthetic: 'Przykład syntetyczny',
    sourceLive: 'Źródło live',
    sourceRelatedListingsTrimmed: 'Pominięto sekcję powiązanych ofert w analizie; oryginalny tekst pozostał bez zmian.',
    sourcePasted: 'Wklejony tekst',
    sourceSampleLoaded: 'Przykład syntetyczny załadowany',
    validationErrorTitle: 'Nie udało się wykonać sprawdzenia:',
    rulesLoadError: 'Nie udało się wczytać rules/pl.json.',
    missingFieldsTitle: 'Braki do uzupełnienia:',
    noFlagsMessage: 'Nie ma flag tekstowych. Raport wymaga jednak uzupełnienia kontekstu ZUS lub PIT.',
    noFlagsContextMessage: 'Skonfigurowane sprawdzenia nie znalazły problemów dla podanych danych.',
    officialSource: 'Oficjalne źródło',
    source: 'Źródło',
    effectiveFrom: 'Obowiązuje od',
    parsedFieldsTitle: 'Rozpoznane i efektywne pola',
    parsedFieldsHint: 'Wartości efektywne po nadpisaniach. null lub „nieznany” oznacza, że ogłoszenie lub kontekst nie podają tych danych.',
    footerStrong: 'TermsLint wspiera decyzje, ale nie zastępuje weryfikacji prawnej, podatkowej ani finansowej.',
    footerSpan: ' Zawsze potwierdź warunki u pracodawcy i w oficjalnych źródłach.',
    boardEyebrow: 'Opcjonalne narzędzia raportu',
    boardTitle: 'Tablica decyzji',
    boardStagesTitle: 'Etapy decyzji',
    boardDetailsTitle: 'Opcjonalna tablica decyzyjna',
    boardHelp: 'Przeciągnij kartę między kolumnami albo użyj przycisku „Zmień etap”.',
    resetBoard: 'Reset tablicy',
    boardEmptyStatus: 'Tablica jest pusta.',
    boardEmptyLane: 'Przeciągnij tutaj kartę.',
    boardNoFlags: 'Brak flag do przeniesienia.',
    boardCardsCount: '{count} kart na tablicy. Możesz je swobodnie przenosić.',
    quoteContext: 'Cytat w kontekście',
    close: 'Zamknij',
    changeStage: 'Zmień etap',
    quoteButton: 'Pokaż w tekście',
    quoteMissing: 'Ten cytat nie został znaleziony dosłownie w obecnym tekście.',
    filterAll: 'Wszystkie',
    filterRedFlag: 'Błędy',
    filterReview: 'Do weryfikacji',
    filterInfo: 'Info',
    filterStatusEmpty: 'Wykonaj sprawdzenie, aby zapełnić tablicę.',
    filterStatusCount: 'Widoczne ustalenia: {visible} z {total}. Skróty 1–4 zmieniają filtr.',
    stageReview: 'Do sprawdzenia',
    stageDiscuss: 'Do omówienia',
    stageDone: 'Zamknięte',
    cardAria: '{ruleId}. Przeciągnij kartę lub użyj przycisku, aby zmienić etap.',
    statusDescriptions: {
      no_flags_found: 'Żadna z zapisanych reguł nie wyłapała problemu. To NIE oznacza, że oferta jest bezpieczna lub w pełni zgodna z prawem — potwierdź szczegóły bezpośrednio.',
      needs_review: 'Brakuje części danych albo pojawiły się kwestie do ręcznego sprawdzenia przed podpisaniem.',
      red_flags: 'Co najmniej jedna potwierdzona wartość jest poniżej progu ustawowego dla wybranego typu umowy i daty.',
    },
  },
};

// Additional UI labels used by the integrated report and comparison controls.
Object.assign(TRANSLATIONS.en, {
  rulesAria: 'How the rules work',
  workStartPeriodLabel: 'When would work start?',
  workStartPeriodValueLabel: 'Selected work start period',
  workStartPeriodHint: 'Choose a period if you do not know the exact day.',
  workStartThisWeek: 'This week',
  workStartThisMonth: 'This month',
  workStartNextMonth: 'Next month',
  workStartEarlier: 'Earlier (2026)',
  workStartLater: 'Later (2028+)',
  workStartNotSure: 'Not sure yet',
  workStartExact: 'Exact date',
  ageHint: 'Or enter your date of birth below.',
  overrideNoteBefore: 'An empty field means the parsed value. Enter ',
  overrideNoteAfter: ' to explicitly clear the field.',
  fteFull: '1.0 — full-time',
  fteThreeQuarter: '0.75',
  fteHalf: '0.5',
  fteQuarter: '0.25',
  maxNull: 'max: null',
  none: 'none',
  compareNote: 'Factual side-by-side comparison only — review each finding directly before choosing.',
  storageError: 'The browser could not save this offer. Your report is still available.',
  compareError: 'Select two different saved offers to compare.',
  invalidNumber: '{label} must be a non-negative number or null.',
  fieldContractType: 'Contract type',
  fieldPay: 'Pay',
  fieldGrossNetExplicit: 'Gross / net',
  fieldUopFte: 'FTE (uop)',
  fieldWeeklyHours: 'Hours per week',
  fieldOverriddenFields: 'Overridden fields',
  severityRedFlag: 'Error',
  severityReview: 'Needs review',
  severityInfo: 'Info',
  sourceGuideTitle: 'Choose one source',
  sourceGuideText: 'Choose a step. Only the selected form will be shown.',
  sourceGroupAria: 'Choose a source',
  sourceStepSearch: 'Search',
  sourceStepLink: 'Link',
  sourceStepText: 'Text',
  sourceSearchTitle: 'Search the web',
  offerSearchTitle: 'Find job offers',
  sourceLinkTitle: 'Paste a public link',
  sourceTextTitle: 'Paste text manually',
  sourceLinkHint: 'Use the address of a page you already have.',
  offerSearchHint: 'Search public job offers and load the selected offer.',
  offerSearchQueryPlaceholder: 'e.g. cashier Warsaw',
  scholarshipSearchHint: 'Find a scholarship online and load its text.',
  offerTextHint: 'Paste the offer content directly below.',
  scholarshipTextHint: 'Paste the scholarship content directly below.',
  sourceSearchQueryLabel: 'Search query',
  sourcePublicUrlLabel: 'Public URL',
  sourceSearchButton: 'Search',
  clearSearchResults: 'Clear search results',
  sourceFetchLink: 'Fetch link',
  scholarshipTextLabel: 'Scholarship text',
});

Object.assign(TRANSLATIONS.pl, {
  rulesAria: 'Zasady działania',
  workStartPeriodLabel: 'Kiedy planujesz rozpocząć pracę?',
  workStartPeriodValueLabel: 'Wybrany okres rozpoczęcia pracy',
  workStartPeriodHint: 'Wybierz okres, jeśli nie znasz dokładnego dnia.',
  workStartThisWeek: 'Ten tydzień',
  workStartThisMonth: 'Ten miesiąc',
  workStartNextMonth: 'Następny miesiąc',
  workStartEarlier: 'Wcześniej (2026)',
  workStartLater: 'Później (2028+)',
  workStartNotSure: 'Nie wiem jeszcze',
  workStartExact: 'Dokładna data',
  ageHint: 'Albo podaj datę urodzenia niżej.',
  overrideNoteBefore: 'Puste pole oznacza wartość z tekstu. Wpisz ',
  overrideNoteAfter: ', aby jawnie wyczyścić pole.',
  fteFull: '1,0 — pełny etat',
  fteThreeQuarter: '0,75',
  fteHalf: '0,5',
  fteQuarter: '0,25',
  maxNull: 'maks.: null',
  none: 'brak',
  compareNote: 'Tylko zestawienie faktów — każde ustalenie sprawdź bezpośrednio przed wyborem.',
  storageError: 'Przeglądarka nie zapisała oferty. Raport nadal jest dostępny.',
  compareError: 'Wybierz dwie różne zapisane oferty do porównania.',
  invalidNumber: '{label} musi być nieujemną liczbą albo null.',
  fieldContractType: 'Typ umowy',
  fieldPay: 'Wynagrodzenie',
  fieldGrossNetExplicit: 'Brutto / netto',
  fieldUopFte: 'Wymiar etatu (uop)',
  fieldWeeklyHours: 'Godziny tygodniowo',
  fieldOverriddenFields: 'Nadpisane pola',
  severityRedFlag: 'Błąd',
  severityReview: 'Do weryfikacji',
  severityInfo: 'Info',
  sourceGuideTitle: 'Wybierz jedno źródło',
  sourceGuideText: 'Wybierz krok. Pokaże się tylko jego formularz.',
  sourceGroupAria: 'Wybierz źródło',
  sourceStepSearch: 'Szukaj',
  sourceStepLink: 'Link',
  sourceStepText: 'Tekst',
  sourceSearchTitle: 'Wyszukaj w sieci',
  offerSearchTitle: 'Znajdź oferty pracy',
  sourceLinkTitle: 'Wklej publiczny link',
  sourceTextTitle: 'Wklej tekst ręcznie',
  sourceLinkHint: 'Użyj adresu strony, którą już masz.',
  offerSearchHint: 'Wyszukaj publiczne oferty pracy i pobierz wybraną ofertę.',
  offerSearchQueryPlaceholder: 'e.g. kasjer Warszawa',
  scholarshipSearchHint: 'Znajdź stypendium w sieci i pobierz jego tekst.',
  offerTextHint: 'Wklej treść oferty bezpośrednio poniżej.',
  scholarshipTextHint: 'Wklej treść stypendium bezpośrednio poniżej.',
  sourceSearchQueryLabel: 'Fraza wyszukiwania',
  sourcePublicUrlLabel: 'Publiczny URL',
  sourceSearchButton: 'Szukaj',
  clearSearchResults: 'Wyczyść wyniki wyszukiwania',
  sourceFetchLink: 'Pobierz link',
  scholarshipTextLabel: 'Tekst stypendium',
});

// Labels and messages shared by the dashboard modules. Keep the English
// values as keys for the browser-side dashboard text translator below.
Object.assign(TRANSLATIONS.en, {
  modulesAria: 'TermsLint modules',
  tabOffer: 'Job Offers',
  tabScholarships: 'Scholarships',
  tabCollege: 'US College Plan',
  useInJobOffers: 'Use in Job Offers',
  useInScholarships: 'Use in Scholarships',
  fetchedTextLabel: 'Fetched text',
  openOfficialSource: 'Open official source',
  scholarshipsTitle: 'Scholarships',
  scholarshipsIntro: 'Search, paste a public link, or enter the regulations. You’ll see the deadline, required documents and a separate Local PLN Simulation.',
  scholarshipTextPlaceholder: 'Paste the scholarship regulations or announcement here...',
  scholarshipTodayLabel: 'Today (YYYY-MM-DD)',
  scholarshipAgeLabel: 'Your age (optional)',
  scholarshipGpaLabel: 'Your GPA / average (optional)',
  scholarshipEducationLabel: 'Education status',
  scholarshipMonthsLabel: 'Payout period (optional estimate)',
  scholarshipCustomMonthsLabel: 'Other number of months',
  payoutPeriodNone: 'Not provided / do not multiply',
  payoutPeriodOneTime: 'One-time',
  payoutPeriodSchoolYear: 'School year (10 months)',
  payoutPeriodCalendarYear: 'Full year (12 months)',
  payoutPeriodCustom: 'Other number of months',
  evaluateScholarship: 'Evaluate scholarship',
  collegeTitle: 'US College Plan',
  collegeSeparation: 'A separate US college comparison with GradBuddy. It does not use Polish pay or scholarship data.',
  collegeChoose: 'Choose an example university or enter your own details.',
  exampleUniversities: 'Example universities',
  otherUniversity: 'Other university / custom ID',
  collegeIdLabel: 'College ID',
  collegeIdHint: 'University identifier. Choose an example or enter your own ID.',
  majorLabel: 'Major',
  degreeTypeLabel: 'Degree type',
  stateLabel: 'State',
  familyIncomeLabel: 'Family income (USD)',
  parentContributionLabel: 'Parent contribution (USD)',
  getCollegePlan: 'Get US college plan',
  additionalDetails: 'Additional details',
  yourCollegePlan: 'Your US college plan',
  noSafeResults: 'No safe results found.',
  noJobOffersFound: 'No job offers found. Try a broader search.',
  noConcreteOffers: 'No individual offers found — refine the role and city.',
  searchListSuggestion: 'Try “cashier Warsaw”, “barista”, or “weekend work”.',
  showSearchLists: 'Show aggregate pages',
  hideSearchLists: 'Hide aggregate pages',
  searchingJobOffers: 'Searching for job offers…',
  loadAndCheck: 'Load & check',
  likelyListing: 'Likely listing or document',
  articleOrInfo: 'Article or information',
  searchList: 'Multiple offers on one page — not a single offer',
  searchListHint: 'Do not load this page as one offer. Open it, choose one specific offer, then paste that offer’s link or text.',
  searchListOpen: 'Open page & choose one offer',
  hideArticleOrInfo: 'Hide articles/info',
  noVisibleResults: 'No results match this filter.',
  searchPaginationAria: 'Search results pages',
  searchPageStatus: 'Page {page} / {total}',
  searchPreviousPage: 'Previous',
  searchNextPage: 'Next',
  searchGoToPage: 'Go to page {page}',
  fetchManualHint: 'Open the page yourself or paste its text manually.',
  openPage: 'Open page',
  pasteTextManually: 'Paste text manually',
  loadingSelectedResult: 'Loading the selected result…',
  couldNotLoadSelectedResult: 'Could not load the selected result.',
  enterSearchQuery: 'Enter a search query.',
  searchingWeb: 'Searching the web…',
  couldNotSearchWeb: 'Could not search the web.',
  fetchingPublicPage: 'Fetching the public page through the server…',
  textFetchedCopy: 'Text fetched. Copy it or send it to the Scholarships tab.',
  couldNotFetchPublicUrl: 'Could not fetch the public URL.',
  timeoutFetchingUrl: 'Timed out fetching URL.',
  textLoadedOffers: 'Text loaded into Job Offers. Click Run check to review it.',
  fetchedTextLoadedScholarships: 'Fetched text loaded into Scholarships. Add your context and evaluate.',
  fetchingPublicLink: 'Fetching the public link…',
  linkFetchedScholarships: 'Link fetched and loaded into Scholarships.',
  addContextEvaluate: 'Add your context and evaluate the scholarship.',
  couldNotFetchPublicLink: 'Could not fetch the public link.',
  pageNoReadableText: 'The page returned no readable text. Paste it manually instead.',
  invalidSearchResponse: 'The search returned an invalid response.',
  evaluationCouldNotComplete: 'Evaluation could not be completed.',
  couldNotEvaluateCheckInput: 'Could not evaluate the scholarship. Check the highlighted input.',
  statusLabel: 'Status',
  nextDeadlineLabel: 'Next deadline',
  daysLeftLabel: 'Days left',
  missingContextLabel: 'Missing context',
  notFound: 'Not found',
  noneLabel: 'None',
  localSimulationTitle: 'Local PLN Simulation (estimate only)',
  flagsEvidence: 'Flags and evidence',
  noTextualFlags: 'No textual flags found. This does not guarantee eligibility.',
  evidenceFromText: 'Evidence from the text',
  evidenceDeadlines: 'Deadlines',
  evidenceMinimumGpa: 'Minimum GPA / average',
  evidenceRequiredDocuments: 'Required documents',
  evidenceAmounts: 'Amounts mentioned',
  evidenceEligibility: 'Eligibility criteria mentioned',
  evidenceNone: 'No additional evidence was detected.',
  documentApplicationForm: 'Application form',
  documentIncomeProof: 'Proof of income',
  documentTranscript: 'Transcript / grade record',
  documentMotivationLetter: 'Motivation letter / essay',
  documentRecommendation: 'Recommendation letter',
  documentEnrollmentCert: 'Enrollment certificate',
  cueUniversityOnly: 'University students only',
  cueHighSchoolOnly: 'High school pupils only',
  cueAge18Plus: '18+ requirement',
  cueIncomeLimit: 'Income criterion mentioned',
  periodMonthly: 'monthly',
  periodYearly: 'yearly',
  periodOneTime: 'one-time / unspecified',
  evaluationComplete: 'Evaluation complete. Always confirm the official regulations.',
  pasteScholarshipFirst: 'Paste scholarship text first.',
  chooseReferenceDate: 'Choose the reference date.',
  ageShort: 'Age',
  gpaShort: 'GPA',
  scholarshipCustomMonthsError: 'Enter a positive whole number of months when “Other number of months” is selected.',
  scholarshipCustomMonthsEngineError: 'monthsCount must be a positive whole number when payoutPeriod is custom.',
  scholarshipPayoutPeriodUnsupported: 'payoutPeriod is not supported.',
  couldNotEvaluate: 'Could not evaluate the scholarship.',
  noSafeHttpsLink: 'No safe HTTPS link was returned.',
  contactingGradbuddy: 'Contacting GradBuddy…',
  collegePlanReady: 'Your US college plan is ready. Review the result and the official link.',
  couldNotFetchGradbuddy: 'Could not fetch a GradBuddy plan.',
  openUsCollegePlan: 'Open US college plan',
  estimatedTotalBorrowed: 'Estimated total borrowed',
  suggestedMonthlyPayment: 'Suggested monthly payment',
  reviewPlanOfficialLink: 'Review the plan and open the official link.',
  noMatchingPlan: 'No matching plan found',
  yourUsCollegePlanReady: 'Your US college plan is ready',
  collegeNoPlanReady: 'No matching plan was found. Review the explanation and the official link.',
  gradbuddyPlanExplanation: 'The plan was calculated by GradBuddy. Review the readable details below and the official link.',
  gradbuddyNoPlanExplanation: 'The minimum payment exceeds the budget for this plan. The amount needed and minimum budget are shown below.',
  collegeNameLabel: 'University',
  collegeHousingLabel: 'Housing',
  collegeDetailsSchool: 'University and program',
  collegeDetailsCosts: 'Study costs',
  collegeDetailsFunding: 'Financial aid and income',
  collegeDetailsOutcome: 'Plan outcome',
  collegeTuitionLabel: 'Tuition',
  collegeRoomAndBoardLabel: 'Room and board',
  collegeOtherExpensesLabel: 'Other expenses',
  collegeTotalCostLabel: 'Total study cost',
  collegeYearsLabel: 'Study duration (years)',
  collegeGrantsLabel: 'Grants and scholarships',
  collegeStartingIncomeLabel: 'Starting salary',
  collegeSalaryYearLabel: 'Salary projection year',
  collegeOutcomeLabel: 'Plan status',
  collegeOutcomePlan: 'A plan fits the budget',
  collegeOutcomeNoPlan: 'No plan fits the budget',
  collegeOutcomeOverBudget: 'Monthly payments exceed the budget',
  collegeEstimatedNeedLabel: 'Estimated amount needed',
  collegeAmountBorrowedLabel: 'Estimated amount borrowed',
  collegeMinimumPaymentLabel: 'Minimum monthly payment',
  collegeMinimumBudgetLabel: 'Minimum feasible monthly budget',
  collegeTotalRepaymentLabel: 'Total repayment cost',
  degreeBachelors: 'Bachelor’s degree',
  degreeMasters: 'Master’s degree',
  degreeAssociate: 'Associate degree',
  degreeDoctorate: 'Doctorate',
  housingOnCampus: 'On campus',
  housingOffCampus: 'Off campus',
  housingCommuter: 'Commuter',
  unknownError: 'Unknown error.',
  resultCount: '{count} result(s). Choose Load & check.',
  resultCountSearchList: '{count} search-list result(s). Open a page and choose one specific offer.',
  fetchPublicLinkStatusError: 'Could not fetch the public link ({status}).',
  fetchWebSearchStatusError: 'Could not search the web ({status}).',
  apiUnavailable: 'The web API is not available in this preview. Open the TermsLint live preview served by server.js, not a static file preview.',
  scholarshipReportTitle: 'Scholarship report: {status}',
  localSimulationSummary: '{monthlyPLN} PLN/month × {months} months = {estimatedTotalPLN} PLN. Separate from US college comparisons.',
  localSimulationAmount: 'Amount found in the text: {amountPLN} PLN ({period}). No multiplication applied; this is not a guaranteed payout.',
  nonNegativeNumberError: '{label} must be a non-negative number.',
  gradbuddyRequestError: 'GradBuddy request failed ({status}).',
  scholarshipRawTextRequired: 'rawText must be a non-empty string.',
  scholarshipTodayRequired: 'todayDate is required in YYYY-MM-DD format.',
  scholarshipAgeInvalid: 'ageYears must be a finite non-negative number or null.',
  scholarshipGpaInvalid: 'gpa must be a finite non-negative number or null.',
  scholarshipEducationUnsupported: 'educationStatus is not supported.',
  statusNoFlags: 'no_flags_found',
  statusNeedsReview: 'needs_review',
  statusRedFlags: 'red_flags',
  statusLabelNoFlags: 'No flags found — not a safety guarantee',
  statusLabelNeedsReview: 'Needs review',
  statusLabelRedFlags: 'Issues found',
  fieldDeadline: 'deadline',
  fieldGpa: 'gpa',
  fieldEducationStatus: 'educationStatus',
  fieldAgeYears: 'ageYears',
  collegeIdPositiveError: 'College ID must be a positive integer.',
  majorDegreeRequired: 'Major and degree type are required.',
  stateCodeError: 'State must be a two-letter code.',
});

Object.assign(TRANSLATIONS.pl, {
  modulesAria: 'Moduły TermsLint',
  tabOffer: 'Oferty pracy',
  tabScholarships: 'Stypendia',
  tabCollege: 'Plan studiów w USA',
  useInJobOffers: 'Użyj w ofertach pracy',
  useInScholarships: 'Użyj w stypendiach',
  fetchedTextLabel: 'Pobrany tekst',
  openOfficialSource: 'Otwórz oficjalne źródło',
  scholarshipsTitle: 'Stypendia',
  scholarshipsIntro: 'Wyszukaj, wklej publiczny link lub wpisz regulamin. Zobaczysz termin, wymagane dokumenty i osobną symulację lokalnych wpłat w PLN.',
  scholarshipTextPlaceholder: 'Wklej tutaj regulamin lub ogłoszenie stypendium...',
  scholarshipTodayLabel: 'Data (RRRR-MM-DD)',
  scholarshipAgeLabel: 'Twój wiek (opcjonalnie)',
  scholarshipGpaLabel: 'Twoja średnia / GPA (opcjonalnie)',
  scholarshipEducationLabel: 'Status edukacji',
  scholarshipMonthsLabel: 'Okres wypłaty (opcjonalny szacunek w zł)',
  scholarshipCustomMonthsLabel: 'Inna liczba miesięcy',
  payoutPeriodNone: 'Nie podano / nie mnożyć',
  payoutPeriodOneTime: 'Jednorazowe',
  payoutPeriodSchoolYear: 'Rok szkolny (10 mies.)',
  payoutPeriodCalendarYear: 'Cały rok (12 mies.)',
  payoutPeriodCustom: 'Inna liczba miesięcy',
  evaluateScholarship: 'Sprawdź stypendium',
  collegeTitle: 'Plan studiów w USA',
  collegeSeparation: 'Osobne porównanie studiów w USA z GradBuddy. Nie korzysta z polskich danych o wynagrodzeniach ani stypendiach.',
  collegeChoose: 'Wybierz przykładową uczelnię lub wprowadź własne dane.',
  exampleUniversities: 'Przykładowe uczelnie',
  otherUniversity: 'Inna uczelnia / własne ID',
  collegeIdLabel: 'ID uczelni',
  collegeIdHint: 'Identyfikator uczelni. Wybierz przykład lub wpisz własne ID.',
  majorLabel: 'Kierunek',
  degreeTypeLabel: 'Typ studiów',
  stateLabel: 'Stan',
  familyIncomeLabel: 'Dochód rodziny (USD)',
  parentContributionLabel: 'Wkład rodziców (USD)',
  getCollegePlan: 'Pobierz plan studiów w USA',
  additionalDetails: 'Dodatkowe szczegóły',
  yourCollegePlan: 'Twój plan studiów w USA',
  noSafeResults: 'Nie znaleziono bezpiecznych wyników.',
  noJobOffersFound: 'Nie znaleziono ofert pracy. Spróbuj szerszego zapytania.',
  noConcreteOffers: 'Nie znaleziono pojedynczych ofert — doprecyzuj rolę i miasto.',
  searchListSuggestion: 'Spróbuj np. „kasjer Warszawa”, „barista” lub „praca weekendowa”.',
  showSearchLists: 'Pokaż strony zbiorcze',
  hideSearchLists: 'Ukryj strony zbiorcze',
  searchingJobOffers: 'Wyszukiwanie ofert pracy…',
  loadAndCheck: 'Załaduj i sprawdź',
  likelyListing: 'Prawdopodobna oferta lub dokument',
  articleOrInfo: 'Artykuł lub informacja',
  searchList: 'Strona zbiorcza — wiele ofert, nie jedna oferta',
  searchListHint: 'Nie ładuj tej strony jako jednej oferty. Otwórz ją, wybierz jedno konkretne ogłoszenie, a potem wklej link lub tekst tej oferty.',
  searchListOpen: 'Otwórz stronę i wybierz jedną ofertę',
  hideArticleOrInfo: 'Ukryj artykuły/informacje',
  noVisibleResults: 'Żaden wynik nie pasuje do tego filtru.',
  searchPaginationAria: 'Strony wyników wyszukiwania',
  searchPageStatus: 'Strona {page} / {total}',
  searchPreviousPage: 'Poprzednia',
  searchNextPage: 'Następna',
  searchGoToPage: 'Przejdź do strony {page}',
  fetchManualHint: 'Otwórz stronę samodzielnie lub wklej jej tekst ręcznie.',
  openPage: 'Otwórz stronę',
  pasteTextManually: 'Wklej tekst ręcznie',
  loadingSelectedResult: 'Ładowanie wybranego wyniku…',
  couldNotLoadSelectedResult: 'Nie udało się załadować wybranego wyniku.',
  enterSearchQuery: 'Wpisz frazę wyszukiwania.',
  searchingWeb: 'Wyszukiwanie w sieci…',
  couldNotSearchWeb: 'Nie udało się przeszukać sieci.',
  fetchingPublicPage: 'Pobieranie publicznej strony przez serwer…',
  textFetchedCopy: 'Tekst pobrany. Skopiuj go lub prześlij do zakładki Stypendia.',
  couldNotFetchPublicUrl: 'Nie udało się pobrać publicznego adresu URL.',
  timeoutFetchingUrl: 'Pobieranie adresu URL przekroczyło czas odpowiedzi.',
  textLoadedOffers: 'Tekst załadowany do Ofert pracy. Kliknij „Sprawdź ofertę”.',
  fetchedTextLoadedScholarships: 'Pobrany tekst załadowany do Stypendiów. Uzupełnij kontekst i sprawdź.',
  fetchingPublicLink: 'Pobieranie publicznego linku…',
  linkFetchedScholarships: 'Link pobrany i załadowany do Stypendiów.',
  addContextEvaluate: 'Uzupełnij kontekst i sprawdź stypendium.',
  couldNotFetchPublicLink: 'Nie udało się pobrać publicznego linku.',
  pageNoReadableText: 'Strona nie zawiera czytelnego tekstu. Wklej go ręcznie.',
  invalidSearchResponse: 'Wyszukiwanie zwróciło nieprawidłową odpowiedź.',
  evaluationCouldNotComplete: 'Nie udało się wykonać oceny.',
  couldNotEvaluateCheckInput: 'Nie udało się ocenić stypendium. Sprawdź zaznaczone pole.',
  statusLabel: 'Status',
  nextDeadlineLabel: 'Następny termin',
  daysLeftLabel: 'Pozostało dni',
  missingContextLabel: 'Braki kontekstu',
  notFound: 'Nie znaleziono',
  noneLabel: 'Brak',
  localSimulationTitle: 'Lokalna symulacja PLN (szacunkowo)',
  flagsEvidence: 'Flagi i dowody',
  noTextualFlags: 'Nie znaleziono flag tekstowych. Nie gwarantuje to kwalifikowalności.',
  evidenceFromText: 'Dowody z tekstu',
  evidenceDeadlines: 'Terminy',
  evidenceMinimumGpa: 'Minimalna średnia / GPA',
  evidenceRequiredDocuments: 'Wymagane dokumenty',
  evidenceAmounts: 'Wspomniane kwoty',
  evidenceEligibility: 'Wspomniane kryteria kwalifikacji',
  evidenceNone: 'Nie wykryto dodatkowych dowodów.',
  documentApplicationForm: 'Wniosek',
  documentIncomeProof: 'Zaświadczenie o dochodach',
  documentTranscript: 'Świadectwo / wykaz ocen',
  documentMotivationLetter: 'List motywacyjny / esej',
  documentRecommendation: 'List rekomendacyjny',
  documentEnrollmentCert: 'Zaświadczenie o statusie ucznia/studenta',
  cueUniversityOnly: 'Tylko studenci studiów',
  cueHighSchoolOnly: 'Tylko uczniowie szkół średnich',
  cueAge18Plus: 'Wymóg 18+',
  cueIncomeLimit: 'Wspomniano kryterium dochodowe',
  periodMonthly: 'miesięcznie',
  periodYearly: 'rocznie',
  periodOneTime: 'jednorazowo lub nieokreślony',
  evaluationComplete: 'Ocena zakończona. Zawsze potwierdź oficjalny regulamin.',
  pasteScholarshipFirst: 'Najpierw wklej tekst stypendium.',
  chooseReferenceDate: 'Wybierz datę odniesienia.',
  ageShort: 'Wiek',
  gpaShort: 'Średnia',
  scholarshipCustomMonthsError: 'Wpisz dodatnią liczbę całkowitą miesięcy, gdy wybrano „Inna liczba miesięcy”.',
  scholarshipCustomMonthsEngineError: 'Wpisz dodatnią liczbę całkowitą miesięcy dla opcji „Inna liczba miesięcy”.',
  scholarshipPayoutPeriodUnsupported: 'payoutPeriod nie jest obsługiwany.',
  couldNotEvaluate: 'Nie udało się ocenić stypendium.',
  noSafeHttpsLink: 'Nie zwrócono bezpiecznego linku HTTPS.',
  contactingGradbuddy: 'Łączenie z GradBuddy…',
  collegePlanReady: 'Twój plan studiów w USA jest gotowy. Sprawdź wynik i oficjalny link.',
  couldNotFetchGradbuddy: 'Nie udało się pobrać planu GradBuddy.',
  openUsCollegePlan: 'Otwórz plan studiów w USA',
  estimatedTotalBorrowed: 'Szacunkowa łączna kwota pożyczki',
  suggestedMonthlyPayment: 'Sugerowana miesięczna rata',
  reviewPlanOfficialLink: 'Sprawdź plan i otwórz oficjalny link.',
  noMatchingPlan: 'Nie znaleziono pasującego planu',
  yourUsCollegePlanReady: 'Twój plan studiów w USA jest gotowy',
  collegeNoPlanReady: 'Nie znaleziono pasującego planu. Sprawdź wyjaśnienie i oficjalny link.',
  gradbuddyPlanExplanation: 'Plan został obliczony przez GradBuddy. Sprawdź czytelne szczegóły poniżej i oficjalny link.',
  gradbuddyNoPlanExplanation: 'Minimalna rata przekracza budżet dla tego planu. Poniżej pokazujemy kwotę potrzebną i minimalny budżet.',
  collegeNameLabel: 'Uczelnia',
  collegeHousingLabel: 'Zakwaterowanie',
  collegeDetailsSchool: 'Uczelnia i kierunek',
  collegeDetailsCosts: 'Koszty studiów',
  collegeDetailsFunding: 'Pomoc finansowa i dochód',
  collegeDetailsOutcome: 'Wynik planu',
  collegeTuitionLabel: 'Czesne',
  collegeRoomAndBoardLabel: 'Zakwaterowanie i wyżywienie',
  collegeOtherExpensesLabel: 'Pozostałe koszty',
  collegeTotalCostLabel: 'Łączny koszt studiów',
  collegeYearsLabel: 'Czas studiów (lata)',
  collegeGrantsLabel: 'Dotacje i stypendia',
  collegeStartingIncomeLabel: 'Wynagrodzenie początkowe',
  collegeSalaryYearLabel: 'Rok prognozy wynagrodzenia',
  collegeOutcomeLabel: 'Status planu',
  collegeOutcomePlan: 'Znaleziono plan mieszczący się w budżecie',
  collegeOutcomeNoPlan: 'Żaden plan nie mieści się w budżecie',
  collegeOutcomeOverBudget: 'Miesięczne raty przekraczają budżet',
  collegeEstimatedNeedLabel: 'Szacowana kwota potrzebna',
  collegeAmountBorrowedLabel: 'Szacowana kwota pożyczki',
  collegeMinimumPaymentLabel: 'Minimalna miesięczna rata',
  collegeMinimumBudgetLabel: 'Minimalny możliwy budżet miesięczny',
  collegeTotalRepaymentLabel: 'Łączny koszt spłaty',
  degreeBachelors: 'Studia licencjackie',
  degreeMasters: 'Studia magisterskie',
  degreeAssociate: 'Studia associate',
  degreeDoctorate: 'Studia doktoranckie',
  housingOnCampus: 'Na kampusie',
  housingOffCampus: 'Poza kampusem',
  housingCommuter: 'Dojazdy',
  unknownError: 'Nieznany błąd.',
  resultCount: '{count} wynik(ów). Wybierz „Załaduj i sprawdź”.',
  resultCountSearchList: '{count} wynik(ów) na stronach zbiorczych. Otwórz stronę i wybierz jedną ofertę.',
  fetchPublicLinkStatusError: 'Nie udało się pobrać publicznego linku ({status}).',
  fetchWebSearchStatusError: 'Nie udało się przeszukać sieci ({status}).',
  apiUnavailable: 'API sieci nie jest dostępne w tym podglądzie. Otwórz podgląd TermsLint uruchomiony przez server.js, a nie statyczny podgląd pliku.',
  scholarshipReportTitle: 'Raport stypendium: {status}',
  localSimulationSummary: '{monthlyPLN} PLN/mies. × {months} mies. = {estimatedTotalPLN} PLN. Osobno od porównań studiów w USA.',
  localSimulationAmount: 'Kwota znaleziona w tekście: {amountPLN} zł ({period}). Nie mnożono; to nie jest gwarantowana wypłata.',
  nonNegativeNumberError: '{label} musi być liczbą nieujemną.',
  gradbuddyRequestError: 'Żądanie GradBuddy nie powiodło się (kod {status}).',
  scholarshipRawTextRequired: 'rawText musi być niepustym tekstem.',
  scholarshipTodayRequired: 'todayDate jest wymagany w formacie RRRR-MM-DD.',
  scholarshipAgeInvalid: 'ageYears musi być skończoną liczbą nieujemną albo null.',
  scholarshipGpaInvalid: 'gpa musi być skończoną liczbą nieujemną albo null.',
  scholarshipEducationUnsupported: 'educationStatus nie jest obsługiwany.',
  statusNoFlags: 'brak flag',
  statusNeedsReview: 'wymaga weryfikacji',
  statusRedFlags: 'wykryto błędy',
  statusLabelNoFlags: 'Brak wykrytych flag — nie gwarantuje bezpieczeństwa',
  statusLabelNeedsReview: 'Wymaga weryfikacji',
  statusLabelRedFlags: 'Wykryto problemy',
  fieldDeadline: 'termin',
  fieldGpa: 'średnia/GPA',
  fieldEducationStatus: 'status edukacji',
  fieldAgeYears: 'wiek',
  collegeIdPositiveError: 'ID uczelni musi być dodatnią liczbą całkowitą.',
  majorDegreeRequired: 'Kierunek i typ studiów są wymagane.',
  stateCodeError: 'Stan musi być dwuliterowym kodem.',
});

Object.assign(TRANSLATIONS.en, {
  collegeCompareActionsAria: 'Save this result for comparison',
  collegeCompareActionsTitle: 'Save the current result for comparison',
  collegeSaveVariantA: 'Save current as Variant A',
  collegeSaveVariantB: 'Save current as Variant B',
  collegeCompareTitle: 'Compare two US college plans',
  collegeCompareIntro: 'Save the current result as Variant A, then change the form and save another result as Variant B.',
  collegeClearComparison: 'Clear comparison',
  collegeCompareMetric: 'Metric',
  collegeVariantA: 'Variant A',
  collegeVariantB: 'Variant B',
  collegeCompareNeedBoth: 'Save both results to see the side-by-side comparison.',
  collegeVariantSaved: 'Variant {variant} saved.',
  collegeCompareBorrowedLabel: 'Amount borrowed / needed',
  collegeComparePaymentLabel: 'Monthly payment / minimum payment',
  collegeCompareOfficialLink: 'Official plan link',
  collegeCompareNote: 'Values are from GradBuddy; TermsLint does not choose a winner or optimize the plan.',
  collegeFormChanged: 'Form changed. Get a new plan before saving it as a comparison variant.',
});

Object.assign(TRANSLATIONS.pl, {
  collegeCompareActionsAria: 'Zapisz ten wynik do porównania',
  collegeCompareActionsTitle: 'Zapisz bieżący wynik do porównania',
  collegeSaveVariantA: 'Zapisz bieżący jako wariant A',
  collegeSaveVariantB: 'Zapisz bieżący jako wariant B',
  collegeCompareTitle: 'Porównaj dwa plany studiów w USA',
  collegeCompareIntro: 'Zapisz bieżący wynik jako wariant A, zmień formularz i zapisz kolejny wynik jako wariant B.',
  collegeClearComparison: 'Wyczyść porównanie',
  collegeCompareMetric: 'Parametr',
  collegeVariantA: 'Wariant A',
  collegeVariantB: 'Wariant B',
  collegeCompareNeedBoth: 'Zapisz oba wyniki, aby zobaczyć porównanie obok siebie.',
  collegeVariantSaved: 'Zapisano wariant {variant}.',
  collegeCompareBorrowedLabel: 'Kwota pożyczki / potrzebna',
  collegeComparePaymentLabel: 'Miesięczna rata / minimalna rata',
  collegeCompareOfficialLink: 'Oficjalny link do planu',
  collegeCompareNote: 'Wartości pochodzą z GradBuddy; TermsLint nie wskazuje zwycięzcy ani nie optymalizuje planu.',
  collegeFormChanged: 'Formularz został zmieniony. Pobierz nowy plan przed zapisaniem go jako wariantu porównania.',
});

const FIELD_HELP_TRANSLATIONS = {
  en: {
    payoutDateUnknown: "I don't know",
    payoutDateHint: "Job ads usually do not include this date. Leave it blank or choose “I don't know”.",
    fieldHelpAria: 'Show an explanation for this field',
    helpWorkDate: 'Choose the period you know. This week means the next 7 days; This month and Next month mean calendar months. Earlier (2026) covers earlier dates in 2026, and Later (2028+) is open-ended. TermsLint checks every applicable wage period. Choose Exact date to enter the day. We never guess a date for a relative or unknown choice.',
    helpOwnEmployer: 'Example: you have an employment contract with Company A. If this offer also comes from Company A, choose Yes. If it comes from Company B, choose No.',
    helpPayoutDate: 'This is the date you expect to receive the money. Job ads usually do not include it. Leave it blank or choose “I don\'t know” if you do not know.',
    helpUnder26Zus: 'Check whether you are under 26 on the work start date. This is used for the specific ZUS check.',
    helpUnder26Pit: 'Check whether you are under 26 on the expected payout date. This is different from your age on the work start date.',
    helpAnnualLimit: 'This concerns the annual income limit for the specific young worker relief (PIT Zero), not one payment. If you do not know your qualifying income, choose “Not provided”.',
    helpSmallContract: 'This asks about one contract of up to PLN 200 gross, not your monthly salary. Special tax conditions apply; this is not a general tax exemption.',
    helpNonEmployee: 'Choose Yes if you perform the work as a contractor rather than an employee. This is needed for the specific small-contract check.',
    helpNonResident: 'Flat-rate tax and tax residency are special rules. “Non-resident” does not simply mean a foreign citizen. If you are unsure, choose “Not provided”.',
    helpScholarshipMonths: 'Choose whether TermsLint should multiply a monthly PLN amount. “Not provided” and “One-time” show the amount found in the text without multiplying it. School year and Full year are optional estimates using 10 or 12 months; they do not describe an official scholarship duration or guaranteed payments. Choose “Other number of months” only to enter your own positive whole number.',
  },
  pl: {
    payoutDateUnknown: 'Nie wiem',
    payoutDateHint: 'Ogłoszenia zwykle nie podają tej daty. Zostaw pole puste lub wybierz „Nie wiem”.',
    fieldHelpAria: 'Pokaż wyjaśnienie tego pola',
    helpWorkDate: 'Wybierz okres, o którym wiesz. „Ten tydzień” oznacza kolejnych 7 dni; „Ten miesiąc” i „Następny miesiąc” oznaczają miesiące kalendarzowe. „Wcześniej (2026)” obejmuje wcześniejsze dni 2026 r., a „Później (2028+)” jest okresem otwartym. Sprawdzamy wszystkie obowiązujące okresy minimalnego wynagrodzenia. Wybierz „Dokładna data”, aby wpisać dzień. Nigdy nie zgadujemy daty dla wyboru względnego lub nieznanego.',
    helpOwnEmployer: 'Przykład: masz umowę o pracę w Firmie A. Jeśli ta oferta dotyczy również Firmy A, wybierz „Tak”. Jeśli dotyczy Firmy B, wybierz „Nie”.',
    helpPayoutDate: 'To data, kiedy spodziewasz się otrzymać pieniądze. Ogłoszenia zwykle jej nie podają. Jeśli jej nie znasz, zostaw pole puste lub wybierz „Nie wiem”.',
    helpUnder26Zus: 'Sprawdź, czy na dzień rozpoczęcia pracy masz poniżej 26 lat. To dane do konkretnego sprawdzenia ZUS.',
    helpUnder26Pit: 'Sprawdź, czy na przewidywaną datę wypłaty masz poniżej 26 lat. To inne pytanie niż wiek na dzień rozpoczęcia pracy.',
    helpAnnualLimit: 'Chodzi o roczny limit dochodu dla konkretnej ulgi dla młodych (PIT Zero), nie o jedną wypłatę. Jeśli nie znasz kwalifikującego się dochodu, wybierz „Nie podano”.',
    helpSmallContract: 'To pytanie o jedną umowę do 200 zł brutto, nie o miesięczną pensję. Obowiązują szczególne warunki podatkowe; nie jest to ogólne zwolnienie z podatku.',
    helpNonEmployee: 'Wybierz „Tak”, jeśli wykonujesz pracę jako wykonawca, a nie jako pracownik. To potrzebne do konkretnego sprawdzenia małej umowy.',
    helpNonResident: 'Zryczałtowany podatek i rezydencja podatkowa to specjalne zasady. „Nierezydent” nie oznacza tylko obcokrajowca. Jeśli masz wątpliwości, wybierz „Nie podano”.',
    helpScholarshipMonths: 'Wybierz, czy TermsLint ma pomnożyć kwotę zł/mies. „Nie podano” i „Jednorazowe” pokazują kwotę z tekstu bez mnożenia. „Rok szkolny” i „Cały rok” są opcjonalnymi szacunkami dla 10 lub 12 miesięcy; nie opisują oficjalnego czasu trwania stypendium ani gwarantowanych wypłat. Wybierz „Inna liczba miesięcy”, tylko aby wpisać własną dodatnią liczbę całkowitą.',
  },
};

for (const [lang, entries] of Object.entries(FIELD_HELP_TRANSLATIONS)) {
  Object.assign(TRANSLATIONS[lang], entries);
}

// Engine messages are translated at the presentation layer. The engine and its
// rules remain language-neutral, and flag.quote is never passed through here.
const EN_REPORT_TEXT = new Map(Object.entries({
  'Computed age on workDate must be between 13 and 99.':
    'Age on the work date must be between 13 and 99.',
  'Provide dateOfBirth or integer ageYearsOnWorkDate between 13 and 99.':
    'Enter your age on the work date as a whole number from 13 to 99, or provide your date of birth.',
}));

const PL_REPORT_TEXT = new Map(Object.entries({
  'rawText must be a non-empty string.': 'Tekst oferty musi być niepustym tekstem.',
  'Web search is temporarily unavailable. Try a public link or paste the offer text.':
    'Wyszukiwanie w sieci jest chwilowo niedostępne. Spróbuj publicznego linku albo wklej tekst oferty.',
  'The search provider returned an unreadable response. Try again or paste the offer text.':
    'Dostawca wyszukiwania zwrócił nieczytelną odpowiedź. Spróbuj ponownie albo wklej tekst oferty.',
  'The search provider is showing a verification challenge. Try again later or paste the text manually.':
    'Dostawca wyszukiwania wyświetla weryfikację. Spróbuj ponownie później albo wklej tekst oferty.',
  'The web service timed out. Try again or paste the text manually.':
    'Usługa sieciowa przekroczyła czas odpowiedzi. Spróbuj ponownie albo wklej tekst ręcznie.',
  'The web service returned too much data. Paste the relevant text manually.':
    'Usługa sieciowa zwróciła zbyt dużo danych. Wklej ręcznie odpowiedni fragment tekstu.',
  'Could not fetch the public page. Check the link or paste the offer text manually.':
    'Nie udało się pobrać publicznej strony. Sprawdź link albo wklej tekst oferty ręcznie.',
  'The page returned no readable text. Paste the offer text manually instead.':
    'Strona nie zawiera czytelnego tekstu. Wklej tekst oferty ręcznie.',
  'The page returned no readable text. Paste it manually instead.':
    'Strona nie zawiera czytelnego tekstu. Wklej go ręcznie.',
  'The page returned too much text. Paste the relevant offer text manually.':
    'Strona zawiera zbyt dużo tekstu. Wklej ręcznie odpowiedni fragment oferty.',
  'The public address is not allowed.': 'Podany adres nie jest dozwolony.',
  'URL is required.': 'Podaj adres URL.',
  'Invalid URL format.': 'Nieprawidłowy format adresu URL.',
  'Only http:// and https:// URLs are allowed.': 'Dozwolone są wyłącznie adresy HTTP i HTTPS.',
  'URLs containing credentials are not allowed.': 'Adresy zawierające dane logowania nie są dozwolone.',
  'Private or local addresses are not allowed.': 'Adresy prywatne i lokalne nie są dozwolone.',
  'Login-walled sites are not fetched automatically. Please paste the offer text manually.':
    'Stron wymagających logowania nie pobieramy automatycznie. Wklej tekst oferty ręcznie.',
  'Search query is required.': 'Wpisz frazę wyszukiwania.',
  'The public hostname could not be resolved.': 'Nie udało się rozwiązać publicznej nazwy hosta.',
  'The search returned an invalid response.': 'Wyszukiwanie zwróciło nieprawidłową odpowiedź.',
  'Firecrawl search returned an invalid response.': 'Firecrawl zwrócił nieprawidłową odpowiedź wyszukiwania.',
  'Timed out searching the web.': 'Wyszukiwanie w sieci przekroczyło czas odpowiedzi.',
  'Firecrawl search response was too large.': 'Odpowiedź wyszukiwania Firecrawl jest zbyt duża.',
  'Could not search the web via Firecrawl.': 'Nie udało się przeszukać sieci przez Firecrawl.',
  'Page returned no readable text. Paste offer text manually.': 'Strona nie zwróciła czytelnego tekstu. Wklej tekst oferty ręcznie.',
  'Page returned too much text. Paste the relevant offer text manually.': 'Strona zwróciła zbyt dużo tekstu. Wklej odpowiedni fragment oferty ręcznie.',
  'Timed out fetching URL.': 'Pobieranie adresu URL przekroczyło czas odpowiedzi.',
  'Firecrawl response was too large.': 'Odpowiedź Firecrawl jest zbyt duża.',
  'Could not fetch URL via Firecrawl.': 'Nie udało się pobrać adresu URL przez Firecrawl.',
  'Could not fetch plan via GradBuddy.': 'Nie udało się pobrać planu przez GradBuddy.',
  'Timed out fetching plan via GradBuddy.': 'Pobieranie planu przez GradBuddy przekroczyło czas odpowiedzi.',
  'GradBuddy response was too large.': 'Odpowiedź GradBuddy jest zbyt duża.',
  'GradBuddy returned an invalid response.': 'GradBuddy zwrócił nieprawidłową odpowiedź.',
  'GradBuddy returned an error response.': 'GradBuddy zwrócił odpowiedź błędu.',
  'Request body too large.': 'Treść żądania jest zbyt duża.',
  'Invalid JSON body.': 'Nieprawidłowa treść JSON żądania.',
  'FIRECRAWL_API_KEY is not configured on the server. Search is unavailable.':
    'Konfiguracja Firecrawl nie jest dostępna na serwerze. Wyszukiwanie jest niedostępne.',
  'FIRECRAWL_API_KEY is not configured on the server. Paste offer text manually instead.':
    'Konfiguracja Firecrawl nie jest dostępna na serwerze. Wklej tekst oferty ręcznie.',
  'context must be an object.': 'context musi być obiektem.',
  'rules object (from rules/pl.json) is required.': 'Obiekt rules z rules/pl.json jest wymagany.',
  'workDate is required in YYYY-MM-DD format.': 'workDate jest wymagany w formacie YYYY-MM-DD.',
  'workDateRange must contain valid start and end dates in YYYY-MM-DD format, or an open end.':
    'workDateRange musi zawierać poprawne daty rozpoczęcia i zakończenia w formacie YYYY-MM-DD albo otwarty koniec.',
  'workDateRange is required for an approximate work start period.':
    'workDateRange jest wymagany dla przybliżonego okresu rozpoczęcia pracy.',
  'A valid today date or workDateRange is required for this work start period.':
    'Poprawna data today albo workDateRange jest wymagana dla tego okresu rozpoczęcia pracy.',
  'payoutDate must be in YYYY-MM-DD format.': 'payoutDate musi być w formacie YYYY-MM-DD.',
  'dateOfBirth must be in YYYY-MM-DD format.': 'dateOfBirth musi być w formacie YYYY-MM-DD.',
  'Computed age on workDate must be between 13 and 99.': 'Wiek na dzień rozpoczęcia pracy musi mieścić się w zakresie od 13 do 99.',
  'Provide dateOfBirth or integer ageYearsOnWorkDate between 13 and 99.': 'Podaj wiek na dzień rozpoczęcia pracy jako całą liczbę od 13 do 99 albo datę urodzenia.',
  'payMin cannot be greater than payMax.': 'payMin nie może być większe niż payMax.',
  'overrides must be an object.': 'overrides musi być obiektem.',
  'under26ForZus conflicts with dateOfBirth and workDate.': 'under26ForZus jest sprzeczne z dateOfBirth i workDate.',
  'under26ForPit conflicts with dateOfBirth and payoutDate.': 'under26ForPit jest sprzeczne z dateOfBirth i payoutDate.',
  'uopFte override must be 0.25, 0.5, 0.75, 1, or null.': 'uopFte musi wynosić 0,25, 0,5, 0,75, 1 albo null.',
  'Contract type is missing, ambiguous, or explicitly cleared by an override.':
    'Typ umowy jest niepodany, niejednoznaczny albo został wyczyszczony ręczną poprawką.',
  'Both hourly and monthly rates appear in the offer. Confirm which applies.':
    'W ogłoszeniu pojawiły się stawka godzinowa i miesięczna. Potwierdź, która dotyczy tej pracy.',
  'Pay amount, unit, or one pay bound is missing or was explicitly cleared by an override.':
    'Brakuje kwoty, jednostki albo jednej granicy wynagrodzenia, lub pole zostało wyczyszczone poprawką.',
  'The offer does not state whether the rate is gross (brutto) or net (netto), or the value was cleared by an override.':
    'Ogłoszenie nie podaje, czy stawka jest brutto, czy netto, albo wartość została wyczyszczona poprawką.',
  'Employment contract (uop) monthly pay requires FTE (e.g., full-time, 0.5) to check minimum wage.':
    'Przy umowie o pracę i wynagrodzeniu miesięcznym wymiar etatu jest potrzebny do sprawdzenia minimalnego wynagrodzenia.',
  'Statutory minimum wages are defined as gross (brutto). Confirm the gross amount.':
    'Ustawowe minimalne wynagrodzenia podaje się w kwocie brutto. Potwierdź kwotę brutto.',
  'No work start period was supplied, so minimum wage rules cannot be selected. Confirm the exact start date.':
    'Nie podano okresu rozpoczęcia pracy, dlatego nie można wybrać reguły minimalnego wynagrodzenia. Potwierdź dokładną datę rozpoczęcia.',
  'No work start period was supplied; confirm the exact start date.':
    'Nie podano okresu rozpoczęcia pracy; potwierdź dokładną datę rozpoczęcia.',
  'Work start is not specified. Confirm the exact start date; age and minimum-wage rules cannot be checked for one date.':
    'Data rozpoczęcia pracy nie jest podana. Potwierdź dokładną datę; reguły wiekowe i minimalnego wynagrodzenia nie mogą być sprawdzone dla jednej daty.',
  'The selected work start period does not establish one age. Confirm the exact start date for age-related checks.':
    'Wybrany okres rozpoczęcia pracy nie określa jednego wieku. Potwierdź dokładną datę rozpoczęcia dla sprawdzeń związanych z wiekiem.',
  'Offer mentions an 18+/adult age requirement, which conflicts with your entered age (<18).':
    'Ogłoszenie zawiera wymóg 18+/pełnoletniości, co jest sprzeczne z podanym przez Ciebie wiekiem (<18).',
  'Offer appears to require university student status. Confirm whether high school / other status is accepted.':
    'Ogłoszenie może wymagać statusu studenta. Potwierdź, czy akceptowani są także uczniowie lub inne osoby.',
  'Offer mentions an unpaid trial period. Clarify whether trial hours are paid under a signed contract.':
    'Ogłoszenie wspomina o niepłatnym okresie próbnym. Potwierdź, czy godziny próbne są płatne na podstawie umowy.',
  'Offer mentions an upfront/registration/starter-kit fee. Ask why a candidate must pay before earning.':
    'Ogłoszenie wspomina o opłacie, wpisowym lub zestawie startowym. Zapytaj, dlaczego kandydat ma płacić przed zarobieniem.',
  'PIP describes umowa o dzielo as having no guaranteed minimum remuneration; this engine does not apply its zlecenie hourly-minimum check to dzielo. This is a review note, not legal verification.':
    'PIP opisuje umowę o dzieło jako bez gwarantowanego minimalnego wynagrodzenia; silnik nie stosuje do niej sprawdzenia minimalnej stawki godzinowej dla zlecenia. To uwaga do sprawdzenia, nie weryfikacja prawna.',
  'Contract type is missing or ambiguous.': 'Typ umowy jest niepodany albo niejednoznaczny.',
  'Student/under-26 ZUS exemption applies to zlecenie, not standard uop employment.':
    'Zwolnienie ZUS dla ucznia/studenta poniżej 26 lat dotyczy zlecenia, nie standardowej umowy o pracę.',
  'Contract with/for your own uop employer can trigger ZUS (art. 8 ust. 2a).':
    'Umowa z własnym pracodawcą z etatu lub na jego rzecz może powodować obowiązek ZUS (art. 8 ust. 2a).',
  'Standalone umowa o dzielo with a non-employer generally does not trigger standard ZUS.':
    'Samodzielna umowa o dzieło z podmiotem niebędącym pracodawcą zazwyczaj nie powoduje standardowego ZUS.',
  'Confirm whether this dzielo is signed with or performed for your own uop employer.':
    'Potwierdź, czy to dzieło jest zawarte z własnym pracodawcą z etatu lub wykonywane na jego rzecz.',
  'B2B ZUS depends on business reliefs and other insurance titles outside this MVP.':
    'ZUS przy B2B zależy od ulg i innych tytułów ubezpieczenia poza zakresem tego MVP.',
  'Under-26 ZUS exemption ends at the start of the 26th birthday (art. 112 KC).':
    'Zwolnienie ZUS dla osób poniżej 26 lat kończy się na początku 26. urodzin (art. 112 KC).',
  'Own employer or work performed for own employer is not ZUS-exempt (art. 8 ust. 2a).':
    'Praca dla własnego pracodawcy lub na jego rzecz nie korzysta ze zwolnienia ZUS (art. 8 ust. 2a).',
  'Active pupil/student status, under 26 on workDate, and non-own employer appear met — verify active status & other titles.':
    'Aktywny status ucznia/studenta, wiek poniżej 26 lat i inny pracodawca wydają się spełnione — zweryfikuj status i inne tytuły ubezpieczenia.',
  'B2B income is excluded from PIT Zero (ulga dla młodych).':
    'Dochód z B2B jest wyłączony z PIT Zero (ulga dla młodych).',
  'Umowa o dzielo is outside standard PIT Zero relief; tax rules depend on cost type and contract details.':
    'Umowa o dzieło jest poza standardową ulgą PIT Zero; zasady podatkowe zależą od kosztów i szczegółów umowy.',
  'Confirm whether the contractor is NOT your employer (required for art. 30 ust. 1 pkt 5a).':
    'Potwierdź, czy wykonawca NIE jest Twoim pracodawcą (wymagane dla art. 30 ust. 1 pkt 5a).',
  'Non-resident lump-sum taxation has separate rules outside this MVP check.':
    'Zryczałtowany podatek nierezydenta ma osobne zasady poza zakresem tego MVP.',
  'Payout is after the 26th birthday, so PIT Zero does not apply.':
    'Wypłata jest po 26. urodzinach, więc PIT Zero nie przysługuje.',
  'Under-26 on payout date (including 26th birthday), within 85528 PLN annual limit, non-lump-sum — student status is NOT required for PIT Zero.':
    'Poniżej 26 lat na datę wypłaty (włącznie z 26. urodzinami), w limicie 85 528 zł rocznie i bez opodatkowania ryczałtem — status studenta NIE jest wymagany dla PIT Zero.',
  'Even when ZUS and PIT Zero conditions appear met, final take-home pay can be affected by PPK, voluntary sickness insurance, tax-deductible costs, or other income titles.':
    'Nawet gdy warunki ZUS i PIT Zero wydają się spełnione, na wynagrodzenie netto mogą wpływać PPK, dobrowolne ubezpieczenie chorobowe, koszty uzyskania przychodu lub inne tytuły dochodu.',
  'No flags found does NOT mean the offer is safe or legally verified — it only means no configured flag, missing field, or unknown ZUS/PIT result was found.':
    'Brak wykrytych flag NIE oznacza, że oferta jest bezpieczna lub zweryfikowana prawnie — oznacza jedynie brak skonfigurowanej flagi, braku pola lub nieznanego wyniku ZUS/PIT.',
  'Info flags are included in the findings and require review; they are notes to check, not legal verification.':
    'Flagi informacyjne są uwzględnione w ustaleniach i wymagają weryfikacji; są to uwagi do sprawdzenia, nie weryfikacja prawna.',
  'Age at work: needs review': 'Wiek na dzień rozpoczęcia pracy: do weryfikacji',
  'Minor (<18)': 'Osoba niepełnoletnia (<18)',
  'Adult (18+)': 'Osoba pełnoletnia (18+)',
  'High school pupil': 'Uczeń szkoły średniej',
  'University student': 'Student studiów',
  'PhD / postgrad': 'Doktorat / studia podyplomowe',
  'Gap between degrees': 'Przerwa między etapami nauki',
  'Not a student': 'Nie uczę się',
  'Education status unknown': 'Status edukacji nieznany',
  'ZUS: exempt if conditions met': 'ZUS: zwolnienie przy spełnionych warunkach',
  'ZUS: typically applies': 'ZUS: zazwyczaj dotyczy',
  'ZUS: usually N/A standalone': 'ZUS: zazwyczaj nie dotyczy samodzielnie',
  'ZUS: needs more info': 'ZUS: potrzebne więcej informacji',
  'PIT Zero: eligible if conditions met': 'PIT Zero: przysługuje przy spełnionych warunkach',
  'PIT: standard applies': 'PIT: standardowe opodatkowanie',
  'PIT: flat 12% (small contract)': 'PIT: ryczałt 12% (mała umowa)',
  'PIT Zero: excluded (B2B)': 'PIT Zero: wyłączone dla B2B',
  'PIT: needs more info': 'PIT: potrzebne więcej informacji',
}));

const PL_REPORT_LABELS = {
  contractType: 'Typ umowy',
  pay: 'Wynagrodzenie',
  payType: 'Jednostka wynagrodzenia',
  grossNetExplicit: 'Brutto / netto',
  redFlags: 'Błędy',
  reviewFlags: 'Do weryfikacji',
  zusStatus: 'Status ZUS',
  pitStatus: 'Status PIT',
  status: 'Status',
  uop: 'umowa o pracę',
  zlecenie: 'zlecenie',
  dzielo: 'umowa o dzieło',
  b2b: 'B2B',
  unknown: 'nieznany',
  hourly: 'godzinowa',
  monthly: 'miesięczna',
  gross: 'brutto',
  net: 'netto',
  no_flags_found: 'nie znaleziono flag',
  needs_review: 'wymaga weryfikacji',
  red_flags: 'wykryto błędy',
  typically_applies: 'zazwyczaj dotyczy',
  not_applicable_standalone: 'zazwyczaj nie dotyczy samodzielnie',
  exempt_if_conditions_met: 'zwolnienie przy spełnionych warunkach',
  excluded_b2b: 'wyłączone dla B2B',
  taxable_standard: 'standardowe opodatkowanie',
  flat_12_small_contract: 'ryczałt 12% (mała umowa)',
  red_flag: 'błąd',
  review: 'do weryfikacji',
  info: 'info',
  payMin: 'Wynagrodzenie min.',
  payMax: 'Wynagrodzenie max.',
  weeklyHours: 'Godziny tygodniowo',
  uopFte: 'Wymiar etatu (uop)',
  commissionOnly: 'Tylko prowizja',
  selfScheduled: 'Samodzielny czas i miejsce',
  overriddenFields: 'Nadpisane pola',
  educationStatus: 'Status edukacji',
  ageYearsOnWorkDate: 'Wiek na dzień rozpoczęcia pracy',
  workDate: 'Data rozpoczęcia pracy',
  workDateMode: 'Sposób podania daty rozpoczęcia pracy',
  workDateRange: 'Okres rozpoczęcia pracy',
  dateOfBirth: 'Data urodzenia',
  payoutDate: 'Przewidywana data wypłaty',
  under26ForZus: 'Poniżej 26 lat na dzień rozpoczęcia pracy (ZUS)',
  under26ForPit: 'Poniżej 26 lat na dzień wypłaty (PIT)',
  annualQualifyingIncomeWithinLimit: 'Roczny dochód objęty ulgą w limicie 85 528 zł',
  singleContractUpTo200PLN: 'Pojedyncza umowa zlecenie do 200 zł brutto',
  isOwnEmployerOrBeneficiary: 'Czy zleceniodawca jest tym samym pracodawcą?',
  isNonEmployeeContractor: 'Wykonawca, nie pracownik',
  isNonResidentFlatTax: 'Podatek zryczałtowany dla nierezydenta',
};

// Scholarship engine messages stay in English in the deterministic engine.
// Translate them only at the UI boundary; source quotes never pass through
// these maps or patterns.
const PL_SCHOLARSHIP_TEXT = new Map(Object.entries({
  'No application deadline found in the text. Confirm the closing date directly.':
    'Nie znaleziono terminu składania wniosków w tekście. Potwierdź datę zamknięcia bezpośrednio w oficjalnym regulaminie.',
  'Text has an education-status requirement. Enter educationStatus to compare.':
    'Tekst zawiera wymóg dotyczący statusu edukacji. Podaj status edukacji, aby porównać.',
  'Text appears to restrict this scholarship to university students.':
    'Tekst wskazuje, że stypendium jest przeznaczone dla studentów studiów.',
  'Text appears aimed at high school pupils.':
    'Tekst jest skierowany do uczniów szkół średnich.',
  'Text is aimed at pupils or students.':
    'Tekst jest skierowany do uczniów lub studentów.',
  'Text mentions an 18+ requirement. Enter ageYears to compare.':
    'Tekst zawiera wymóg 18+. Podaj swój wiek, aby porównać.',
  'Text mentions an 18+ requirement while your entered age is under 18.':
    'Tekst zawiera wymóg 18+, a podany przez Ciebie wiek jest poniżej 18 lat.',
  'Income criterion mentioned — verify the exact PLN/person limit in official regulations.':
    'Wspomniano kryterium dochodowe — zweryfikuj dokładny limit PLN na osobę w oficjalnym regulaminie.',
  'No flags found does NOT guarantee eligibility or an award — always read the official regulations.':
    'Brak wykrytych flag NIE gwarantuje kwalifikowalności ani przyznania stypendium — zawsze przeczytaj oficjalny regulamin.',
  'Local PLN Simulation (estimate only, separate from US college comparisons)':
    'Lokalna symulacja PLN (szacunkowo, osobno od porównań studiów w USA)',
}));

function polishDayCount(value) {
  const count = Number(value);
  return count === 1 ? '1 dzień' : `${count} dni`;
}

const PL_SCHOLARSHIP_PATTERNS = [
  [
    /^Latest listed deadline \((\d{4}-\d{2}-\d{2})\) passed (\d+) day\(s\) ago\.$/,
    (match) => `Ostatni wymieniony termin (${match[1]}) minął ${polishDayCount(match[2])} temu.`,
  ],
  [
    /^Deadline \((\d{4}-\d{2}-\d{2})\) is in (\d+) day\(s\)\.$/,
    (match) => {
      const count = Number(match[2]);
      if (count === 0) return `Termin (${match[1]}) upływa dziś.`;
      return `Termin (${match[1]}) upływa za ${polishDayCount(match[2])}.`;
    },
  ],
  [
    /^Your entered GPA\/average \(([^)]+)\) is below the mentioned requirement \(([^)]+)\)\.$/,
    (match) => `Twoja podana średnia/GPA (${match[1]}) jest niższa od wymaganej (${match[2]}).`,
  ],
  [
    /^Scholarship mentions a minimum GPA\/average of ([^)]+)\. Enter yours to compare\.$/,
    (match) => `Stypendium wymaga minimalnej średniej/GPA ${match[1]}. Podaj swoją średnią, aby porównać.`,
  ],
];

function translateContextList(value, lang) {
  return value.split(', ').map((part) => {
    const match = part.match(/^([^(]+?)(?:\s+\((.*)\))?$/);
    if (!match) return translateReportLabel(part, lang);
    const name = translateReportLabel(match[1].trim(), lang);
    if (!match[2]) return name;
    const detail = match[2]
      .replace(/\bor\b/g, 'lub')
      .split(' + ')
      .map((token) => {
        const trimmed = token.trim();
        const prefix = trimmed.startsWith('lub ') ? 'lub ' : '';
        return `${prefix}${translateReportLabel(trimmed.replace(/^lub\s+/, ''), lang)}`;
      })
      .join(' + ');
    return `${name} (${detail})`;
  }).join(', ');
}

function translatePeriodLabel(value) {
  return value.replace(/ to /g, ' do ').replace(/ onward$/, ' i później');
}

function translatePeriodDescriptions(value) {
  const unitText = (unit) => unit === 'PLN/h' ? 'zł/h' : 'zł/mies.';
  return value
    .replace(
      /(\d{4}-\d{2}-\d{2}) to (\d{4}-\d{2}-\d{2}): OK \(minimum ([0-9.]+) (PLN\/h|PLN\/month)\)\./g,
      (match, from, to, amount, unit) => `${from} do ${to}: OK (minimum ${amount} ${unitText(unit)}).`,
    )
    .replace(
      /(\d{4}-\d{2}-\d{2}) to (\d{4}-\d{2}-\d{2}): below minimum \(([0-9.]+) (PLN\/h|PLN\/month)\)\./g,
      (match, from, to, amount, unit) => `${from} do ${to}: poniżej minimum (${amount} ${unitText(unit)}).`,
    )
    .replace(
      /(\d{4}-\d{2}-\d{2}) to (\d{4}-\d{2}-\d{2}): rate range crosses minimum \(([0-9.]+) (PLN\/h|PLN\/month)\)\./g,
      (match, from, to, amount, unit) => `${from} do ${to}: zakres stawki przekracza minimum (${amount} ${unitText(unit)}).`,
    )
    .replace(
      /(\d{4}-\d{2}-\d{2}) onward: OK \(minimum ([0-9.]+) (PLN\/h|PLN\/month)\)\./g,
      (match, from, amount, unit) => `${from} i później: OK (minimum ${amount} ${unitText(unit)}).`,
    )
    .replace(
      /(\d{4}-\d{2}-\d{2}) onward: below minimum \(([0-9.]+) (PLN\/h|PLN\/month)\)\./g,
      (match, from, amount, unit) => `${from} i później: poniżej minimum (${amount} ${unitText(unit)}).`,
    )
    .replace(
      /(\d{4}-\d{2}-\d{2}) onward: rate range crosses minimum \(([0-9.]+) (PLN\/h|PLN\/month)\)\./g,
      (match, from, amount, unit) => `${from} i później: zakres stawki przekracza minimum (${amount} ${unitText(unit)}).`,
    );
}

const PERIOD_LABEL = String.raw`(\d{4}-\d{2}-\d{2}(?: to \d{4}-\d{2}-\d{2}| onward)?)`;
const PL_PERIOD_REPORT_PATTERNS = [
  [
    new RegExp(`^No minimum wage rule configured for work start period ${PERIOD_LABEL}\\. Future or unavailable rates must be confirmed\\.$`),
    (m) => `Nie skonfigurowano reguły minimalnego wynagrodzenia dla okresu rozpoczęcia pracy ${m[1]}. Należy potwierdzić przyszłe lub niedostępne stawki.`,
  ],
  [
    new RegExp(`^No minimum wage rule configured for work start period ${PERIOD_LABEL}; future or unavailable rates must be confirmed\\.$`),
    (m) => `Nie skonfigurowano reguły minimalnego wynagrodzenia dla okresu rozpoczęcia pracy ${m[1]}; należy potwierdzić przyszłe lub niedostępne stawki.`,
  ],
  [
    new RegExp(`^Minimum-wage rules do not cover the whole work start period ${PERIOD_LABEL}\\. Confirm missing or future rates and the exact start date\\.$`),
    (m) => `Reguły minimalnego wynagrodzenia nie obejmują całego okresu rozpoczęcia pracy ${m[1]}. Potwierdź brakujące lub przyszłe stawki i dokładną datę rozpoczęcia.`,
  ],
  [
    new RegExp(`^Minimum-wage rules do not cover the whole work start period ${PERIOD_LABEL}\\. Confirm future rates\\.$`),
    (m) => `Reguły minimalnego wynagrodzenia nie obejmują całego okresu rozpoczęcia pracy ${m[1]}. Potwierdź przyszłe stawki.`,
  ],
  [
    new RegExp(`^Minimum-wage results differ for work start period ${PERIOD_LABEL}\\. (.*) Confirm the exact start date\\.$`),
    (m) => `Wyniki sprawdzenia minimalnego wynagrodzenia różnią się dla okresu rozpoczęcia pracy ${m[1]}. ${translatePeriodDescriptions(m[2])} Potwierdź dokładną datę rozpoczęcia.`,
  ],
  [
    new RegExp(`^The offered pay range crosses a minimum-wage threshold for work start period ${PERIOD_LABEL}\\. (.*) Confirm the actual rate and exact start date\\.$`),
    (m) => `Oferowany zakres wynagrodzenia przekracza próg minimalnego wynagrodzenia dla okresu rozpoczęcia pracy ${m[1]}. ${translatePeriodDescriptions(m[2])} Potwierdź rzeczywistą stawkę i dokładną datę rozpoczęcia.`,
  ],
  [
    new RegExp(`^Offered gross pay is below the configured minimum in part of work start period ${PERIOD_LABEL}, but the whole period is not covered\\. (.*) Confirm future rates and the exact start date\\.$`),
    (m) => `Oferowane wynagrodzenie brutto jest poniżej skonfigurowanego minimum w części okresu rozpoczęcia pracy ${m[1]}, ale cały okres nie jest objęty regułami. ${translatePeriodDescriptions(m[2])} Potwierdź przyszłe stawki i dokładną datę rozpoczęcia.`,
  ],
  [
    new RegExp(`^Offered gross pay is below the minimum throughout work start period ${PERIOD_LABEL}\\. (.*)$`),
    (m) => `Oferowane wynagrodzenie brutto jest poniżej minimum przez cały okres rozpoczęcia pracy ${m[1]}. ${translatePeriodDescriptions(m[2])}`,
  ],
  [
    new RegExp(`^Minimum-wage result is consistent for work start period ${PERIOD_LABEL}\\. (.*)$`),
    (m) => `Wynik sprawdzenia minimalnego wynagrodzenia jest spójny dla okresu rozpoczęcia pracy ${m[1]}. ${translatePeriodDescriptions(m[2])}`,
  ],
  [
    new RegExp(`^Work start period ${PERIOD_LABEL} extends beyond the configured wage rules or needs exact-date confirmation\\. Confirm future rates and the exact start date\\.$`),
    (m) => `Okres rozpoczęcia pracy ${m[1]} wykracza poza skonfigurowane reguły wynagrodzenia lub wymaga potwierdzenia dokładnej daty. Potwierdź przyszłe stawki i dokładną datę rozpoczęcia.`,
  ],
];

const PL_DYNAMIC_PATTERNS = [
  [/^Search query must be at most (\d+) characters\.$/, (m) => `Fraza wyszukiwania może mieć najwyżej ${m[1]} znaków.`],
  [/^GradBuddy request failed \((\d+)\)\.$/, (m) => `Żądanie GradBuddy nie powiodło się (kod ${m[1]}).`],
  [/^Firecrawl (?:search )?request failed \((\d+)\)\.$/, (m) => `Żądanie do Firecrawl nie powiodło się (kod ${m[1]}).`],
  [/^Invalid workDateMode: (.+)\.$/, (m) => `Nieprawidłowy workDateMode: ${m[1]}.`],
  [/ageYearsOnWorkDate \(([^)]+)\) conflicts with dateOfBirth \(([^)]+)\)\./, (m) =>
    `Wiek podany (${m[1]}) nie zgadza się z wiekiem obliczonym z daty urodzenia (${m[2]}).`],
  [/Invalid educationStatus: (.+)\./, (m) => `Nieprawidłowy educationStatus: ${m[1]}.`],
  [/Unknown override field: (.+)\./, (m) => `Nieznane pole nadpisania: ${m[1]}.`],
  [/(.+) override must be omitted or null, not undefined\./, (m) =>
    `Pole ${m[1]} można pominąć albo ustawić na null, nie undefined.`],
  [/Invalid contractType override: (.+)\./, (m) => `Nieprawidłowy contractType: ${m[1]}.`],
  [/Invalid payType override: (.+)\./, (m) => `Nieprawidłowy payType: ${m[1]}.`],
  [/Invalid grossNetExplicit override: (.+)\./, (m) => `Nieprawidłowy grossNetExplicit: ${m[1]}.`],
  [/(.+) override must be a finite non-negative number or null\./, (m) =>
    `${m[1]} musi być skończoną nieujemną liczbą albo null.`],
  [/(.+) override must be a boolean or null\./, (m) => `${m[1]} musi być wartością logiczną albo null.`],
  [/Use only (.+); (.+) is a deprecated alias\./, (m) =>
    `Użyj tylko ${m[1]}; ${m[2]} jest przestarzałym aliasem.`],
  [/Multiple contract types detected \(([^)]+)\)\. Confirm which applies\./, (m) =>
    `Wykryto kilka typów umowy (${m[1]}). Potwierdź, który dotyczy Twojej sytuacji.`],
  [/Education status \(([^)]+)\) does not qualify for pupil\/student ZUS exemption\./, (m) =>
    `Status edukacji (${m[1]}) nie kwalifikuje do zwolnienia ZUS dla ucznia/studenta.`],
  [/Missing required context for ZUS check: (.+)\./, (m, lang) =>
    `Brakuje wymaganego kontekstu do sprawdzenia ZUS: ${translateContextList(m[1], lang)}.`],
  [/Single contract <= (\d+) PLN gross with a non-employee uses flat (\d+)% tax \(this contract only; does not disable PIT Zero on other income\)\./, (m) =>
    `Pojedyncza umowa do ${m[1]} zł brutto z wykonawcą niebędącym pracodawcą używa stawki ${m[2]}% (tylko ta umowa; nie wyłącza PIT Zero dla innych dochodów).`],
  [/Annual qualifying income exceeds (\d+) PLN limit\./, (m) =>
    `Kwalifikujący się roczny dochód przekracza limit ${m[1]} zł.`],
  [/Missing required context for PIT check: (.+)\./, (m, lang) =>
    `Brakuje wymaganego kontekstu do sprawdzenia PIT: ${translateContextList(m[1], lang)}.`],
  [/No configured minimum-wage evaluation for (.+) \+ (.+)\. Verify this combination manually\./, (m, lang) =>
    `Brak skonfigurowanego sprawdzenia minimalnego wynagrodzenia dla ${translateReportLabel(m[1], lang)} + ${translateReportLabel(m[2], lang)}. Sprawdź tę kombinację ręcznie.`],
  [/No minimum wage rule configured for workDate (.+)\./, (m) =>
    `Nie skonfigurowano reguły minimalnego wynagrodzenia dla daty pracy ${m[1]}.`],
  [/Both commission-only and self-scheduled conditions are set — hourly minimum wage exception may apply \((.+)\)\./, (m) =>
    `Ustawiono oba warunki: tylko prowizja i samodzielny czas — możliwe jest wyłączenie minimalnej stawki godzinowej (${m[1]}).`],
  [/Offered gross hourly rate \(([^)]+)\) is below ([0-9.]+) PLN\/h effective ([^ ]+) \((.+)\)\./, (m) =>
    `Oferowana stawka brutto (${m[1]}) jest poniżej ${m[2]} zł/h obowiązującej od ${m[3]} (${m[4]}).`],
  [/Lower bound \(([^)]+) PLN\/h\) is below ([0-9.]+) PLN\/h while upper bound \(([^)]+) PLN\/h\) meets it\. Confirm the actual contract rate\./, (m) =>
    `Dolna granica (${m[1]} zł/h) jest poniżej ${m[2]} zł/h, a górna (${m[3]} zł/h) ją spełnia. Potwierdź rzeczywistą stawkę w umowie.`],
  [/Offered gross monthly pay \(([^)]+) PLN\) is below prorated minimum ([0-9.]+) PLN for ([0-9.]+) FTE effective ([^ ]+) \((.+)\)\./, (m) =>
    `Oferowane wynagrodzenie brutto (${m[1]} zł) jest poniżej proporcjonalnego minimum ${m[2]} zł dla ${m[3]} etatu obowiązującego od ${m[4]} (${m[5]}).`],
  [/Lower bound \(([^)]+) PLN\) is below prorated minimum ([0-9.]+) PLN for ([0-9.]+) FTE\. Confirm actual salary\./, (m) =>
    `Dolna granica (${m[1]} zł) jest poniżej proporcjonalnego minimum ${m[2]} zł dla ${m[3]} etatu. Potwierdź rzeczywiste wynagrodzenie.`],
  [/Night work for minors \(<18\) on uop is generally prohibited \((.+)\)\. Confirm exact shift hours and any exceptions\./, (m) =>
    `Praca w nocy osób poniżej 18 lat przy umowie o pracę jest co do zasady zakazana (${m[1]}). Potwierdź dokładne godziny i ewentualne wyjątki.`],
  [/Night work cue found for age <18\. Labor Code art\. 203 KP applies strictly to uop, not automatically to (.+) — verify exact hours and contract nature\./, (m, lang) =>
    `Wykryto wzmiankę o pracy nocnej dla osoby poniżej 18 lat. Art. 203 KP dotyczy ściśle umowy o pracę, nie automatycznie ${translateReportLabel(m[1], lang)} — zweryfikuj godziny i charakter umowy.`],
  [/Offer is titled (.+) but mentions fixed schedule\/supervision\. Substance can outweigh contract title \((.+)\)\./, (m, lang) =>
    `Ogłoszenie nazywa umowę ${translateReportLabel(m[1], lang)}, ale wspomina o stałym grafiku/nadzorze. Faktyczna organizacja pracy może przeważać nad nazwą umowy (${m[2]}).`],
];

const STATUS_LABEL_KEYS = {
  no_flags_found: 'statusLabelNoFlags',
  needs_review: 'statusLabelNeedsReview',
  red_flags: 'statusLabelRedFlags',
};

const PL_RULE_ID_LABELS = {
  AGE_MIN_RESTRICTION_MISMATCH: 'Nieprawidłowy wymóg wieku',
  AMBIGUOUS_CONTRACT_TYPE: 'Niejednoznaczny typ umowy',
  MISSING_CONTRACT_TYPE: 'Brakuje typu umowy',
  AMBIGUOUS_PAY_TYPE: 'Niejednoznaczny sposób wynagrodzenia',
  MISSING_PAY: 'Brakuje wynagrodzenia',
  AMBIGUOUS_GROSS_NET: 'Nieokreślone brutto/netto',
  NET_RATE_CANNOT_COMPARE_DIRECTLY: 'Stawka netto wymaga przeliczenia',
  MISSING_UOP_FTE: 'Brakuje wymiaru etatu',
  BELOW_MIN_WAGE_HOURLY: 'Poniżej minimalnej stawki godzinowej',
  RANGE_CROSSES_MIN_WAGE_HOURLY: 'Widełki przekraczają minimum godzinowe',
  UOP_BELOW_MIN_WAGE_MONTHLY: 'Poniżej minimalnego wynagrodzenia miesięcznego',
  UOP_RANGE_CROSSES_MIN_WAGE: 'Widełki wynagrodzenia przekraczają minimum',
  UNSUPPORTED_CONTRACT_PAY_COMBINATION: 'Nieobsługiwana kombinacja umowy i wynagrodzenia',
  UNKNOWN_WAGE_PERIOD: 'Nieznany okres wynagrodzenia',
  WAGE_PERIOD_RESULTS_DIFFER: 'Różne wyniki dla okresów',
  WORK_DATE_PERIOD_REVIEW: 'Data pracy wymaga weryfikacji',
  WORK_DATE_AGE_REVIEW: 'Wiek wymaga weryfikacji',
  DZIELO_NO_HOURLY_MIN: 'Umowa o dzieło — osobna zasada',
  MIN_WAGE_COMMISSION_EXCEPTION: 'Wyjątek dla wynagrodzenia prowizyjnego',
  STUDENT_STATUS_MISMATCH: 'Niezgodność statusu studenta',
  MINOR_NIGHT_WORK_REVIEW: 'Praca nocna osoby niepełnoletniej',
  UNPAID_TRIAL_CLAUSE: 'Niepłatny okres próbny',
  UPFRONT_FEE_CLAUSE: 'Opłata przed rozpoczęciem pracy',
  SUBSTANCE_OVER_TITLE_REVIEW: 'Rzeczywista organizacja pracy',
  MISSING_DEADLINE: 'Brakuje terminu składania',
  DEADLINE_PASSED: 'Termin minął',
  DEADLINE_SOON: 'Termin zbliża się',
  GPA_BELOW_REQUIREMENT: 'Średnia poniżej wymaganej',
  INCOME_CRITERIA_CHECK: 'Sprawdź kryterium dochodowe',
  MISSING_AGE: 'Brakuje wieku',
  MISSING_EDUCATION_STATUS: 'Brakuje statusu edukacji',
  MISSING_USER_GPA: 'Brakuje Twojej średniej',
  SCHOLARSHIP_AGE_18_PLUS: 'Wymóg 18+',
  SCHOLARSHIP_HIGH_SCHOOL_ONLY: 'Stypendium dla uczniów',
  SCHOLARSHIP_STUDENT_ONLY: 'Stypendium dla uczniów/studentów',
  SCHOLARSHIP_UNIVERSITY_ONLY: 'Stypendium dla studentów',
};

const EN_RULE_ID_LABELS = {
  AGE_MIN_RESTRICTION_MISMATCH: 'Age requirement mismatch',
  AMBIGUOUS_CONTRACT_TYPE: 'Ambiguous contract type',
  MISSING_CONTRACT_TYPE: 'Missing contract type',
  AMBIGUOUS_PAY_TYPE: 'Ambiguous pay type',
  MISSING_PAY: 'Missing pay',
  AMBIGUOUS_GROSS_NET: 'Gross/net not specified',
  NET_RATE_CANNOT_COMPARE_DIRECTLY: 'Net rate needs conversion',
  MISSING_UOP_FTE: 'Missing FTE',
  BELOW_MIN_WAGE_HOURLY: 'Below minimum hourly wage',
  RANGE_CROSSES_MIN_WAGE_HOURLY: 'Pay range crosses hourly minimum',
  UOP_BELOW_MIN_WAGE_MONTHLY: 'Below minimum monthly wage',
  UOP_RANGE_CROSSES_MIN_WAGE: 'Salary range crosses minimum',
  UNSUPPORTED_CONTRACT_PAY_COMBINATION: 'Unsupported contract/pay combination',
  UNKNOWN_WAGE_PERIOD: 'Unknown wage period',
  WAGE_PERIOD_RESULTS_DIFFER: 'Different wage-period results',
  WORK_DATE_PERIOD_REVIEW: 'Work date needs review',
  WORK_DATE_AGE_REVIEW: 'Age needs review',
  DZIELO_NO_HOURLY_MIN: 'Dzielo has a separate rule',
  MIN_WAGE_COMMISSION_EXCEPTION: 'Commission-only exception',
  STUDENT_STATUS_MISMATCH: 'Student status mismatch',
  MINOR_NIGHT_WORK_REVIEW: 'Night work for a minor',
  UNPAID_TRIAL_CLAUSE: 'Unpaid trial period',
  UPFRONT_FEE_CLAUSE: 'Upfront fee',
  SUBSTANCE_OVER_TITLE_REVIEW: 'Actual work organization',
  MISSING_DEADLINE: 'Missing application deadline',
  DEADLINE_PASSED: 'Deadline passed',
  DEADLINE_SOON: 'Deadline approaching',
  GPA_BELOW_REQUIREMENT: 'GPA below requirement',
  INCOME_CRITERIA_CHECK: 'Check income criterion',
  MISSING_AGE: 'Missing age',
  MISSING_EDUCATION_STATUS: 'Missing education status',
  MISSING_USER_GPA: 'Missing your GPA',
  SCHOLARSHIP_AGE_18_PLUS: '18+ requirement',
  SCHOLARSHIP_HIGH_SCHOOL_ONLY: 'Scholarship for high school pupils',
  SCHOLARSHIP_STUDENT_ONLY: 'Scholarship for pupils or students',
  SCHOLARSHIP_UNIVERSITY_ONLY: 'Scholarship for university students',
};

const EN_REPORT_LABELS = {
  contractType: 'Contract type',
  pay: 'Pay',
  payType: 'Pay type',
  grossNetExplicit: 'Gross / net',
  redFlags: 'Errors',
  reviewFlags: 'Needs review',
  zusStatus: 'ZUS status',
  pitStatus: 'PIT status',
  status: 'Status',
  uop: 'Employment contract',
  zlecenie: 'Mandate contract',
  dzielo: 'Specific-task contract',
  b2b: 'B2B',
  unknown: 'Unknown',
  hourly: 'Hourly',
  monthly: 'Monthly',
  gross: 'Gross',
  net: 'Net',
  no_flags_found: 'No flags found',
  needs_review: 'Needs review',
  red_flags: 'Issues found',
  typically_applies: 'Usually applies',
  not_applicable_standalone: 'Not usually applicable on its own',
  exempt_if_conditions_met: 'Exemption if conditions are met',
  excluded_b2b: 'Excluded for B2B',
  taxable_standard: 'Standard taxation',
  flat_12_small_contract: 'Flat 12% (small contract)',
  red_flag: 'Error',
  review: 'Needs review',
  info: 'Info',
  payMin: 'Minimum pay',
  payMax: 'Maximum pay',
  weeklyHours: 'Hours per week',
  uopFte: 'FTE (uop)',
  commissionOnly: 'Commission only',
  selfScheduled: 'Self-scheduled time and place',
  overriddenFields: 'Overridden fields',
  educationStatus: 'Education status',
  ageYearsOnWorkDate: 'Age on work date',
  workDate: 'Work start date',
  workDateMode: 'Work start date mode',
  workDateRange: 'Work start period',
  dateOfBirth: 'Date of birth',
  payoutDate: 'Expected payout date',
  under26ForZus: 'Under 26 on the work start date (ZUS)',
  under26ForPit: 'Under 26 on the expected payout date (PIT)',
  annualQualifyingIncomeWithinLimit: 'Annual qualifying income within the limit',
  singleContractUpTo200PLN: 'Single mandate contract up to 200 PLN gross',
  isOwnEmployerOrBeneficiary: 'Is the contractor the same as your employer?',
  isNonEmployeeContractor: 'Contractor, not an employee',
  isNonResidentFlatTax: 'Flat tax for a non-resident',
};

export function translateStatus(value, lang = currentLang) {
  const key = STATUS_LABEL_KEYS[value];
  return key ? t(lang, key) : translateReportLabel(value, lang);
}

export function translateRuleId(value, lang = currentLang) {
  if (typeof value !== 'string') return value;
  const labels = lang === 'pl' ? PL_RULE_ID_LABELS : EN_RULE_ID_LABELS;
  return labels[value] ?? value;
}

const DASHBOARD_TEXT_KEYS = new Map();
const DASHBOARD_TEMPLATE_PATTERNS = [];

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function makeDashboardTemplate(template) {
  const names = [];
  let source = '';
  let lastIndex = 0;
  for (const match of template.matchAll(/\{([^{}]+)\}/g)) {
    source += escapeRegExp(template.slice(lastIndex, match.index));
    names.push(match[1]);
    source += '(.*?)';
    lastIndex = match.index + match[0].length;
  }
  source += escapeRegExp(template.slice(lastIndex));
  return { regex: new RegExp(`^${source}$`), names };
}

// Accept both language directions. A status can be rendered before a language
// switch, so English and Polish values must both resolve to the same key.
for (const [key, english] of Object.entries(TRANSLATIONS.en)) {
  const polish = TRANSLATIONS.pl[key];
  if (typeof english !== 'string' || typeof polish !== 'string') continue;
  DASHBOARD_TEXT_KEYS.set(english, key);
  DASHBOARD_TEXT_KEYS.set(polish, key);
  if (/\{[^{}]+\}/.test(english) || /\{[^{}]+\}/.test(polish)) {
    DASHBOARD_TEMPLATE_PATTERNS.push({
      key,
      templates: [makeDashboardTemplate(english), makeDashboardTemplate(polish)],
    });
  }
}

function dashboardTemplateValues(names, match, lang) {
  const values = {};
  names.forEach((name, index) => {
    const value = match[index + 1];
    const key = DASHBOARD_TEXT_KEYS.get(value);
    values[name] = key ? t(lang, key) : value;
  });
  return values;
}

function interpolateDashboardTemplate(template, values) {
  return Object.entries(values).reduce(
    (result, [name, value]) => result.replaceAll(`{${name}}`, value),
    template,
  );
}

export function dashboardTextKey(value) {
  return typeof value === 'string' ? DASHBOARD_TEXT_KEYS.get(value) || null : null;
}

// GradBuddy returns a versioned response with a few natural-language
// explanations. Translate the known explanation templates at the UI boundary;
// keep unknown provider text unchanged rather than inventing a translation.
const PL_GRADBUDDY_TEXT = new Map(Object.entries({
  'Paying this back would take more than your budget':
    'Spłata pożyczki przekroczyłaby Twój budżet',
  'No plan fit: the monthly payments may be more than the budget allows.':
    'Nie znaleziono planu: miesięczne raty mogą przekraczać dostępny budżet.',
}));

const PL_GRADBUDDY_PATTERNS = [
  [
    /^You'd borrow \$([\d,]+(?:\.\d+)?) for college, and paying it back takes at least \$([\d,]+(?:\.\d+)?) a month\. That is more than your budget\.$/,
    (match) => `Szacowana kwota kredytu na studia to $${match[1]}. Minimalna miesięczna rata wynosi $${match[2]}. Przekracza to Twój budżet.`,
  ],
  [
    /^With a \$([\d,]+(?:\.\d+)?) starting salary, we budget (\d+(?:\.\d+)?)% of it for loan payments, about \$([\d,]+(?:\.\d+)?) a month\. This plan's loans would need about \$([\d,]+(?:\.\d+)?) a month\. Keeping loan payments to about (\d+(?:\.\d+)?)% of your salary before taxes leaves room for rent, food and savings\.$/,
    (match) => `Przy początkowym wynagrodzeniu $${match[1]} przeznaczamy ${match[2]}% na raty, około $${match[3]} miesięcznie. Ten plan wymaga około $${match[4]} miesięcznie. Ograniczenie rat do około ${match[5]}% wynagrodzenia przed opodatkowaniem pozostawia miejsce na czynsz, jedzenie i oszczędności.`,
  ],
  [
    /^At that payment, the loans would be paid off in (\d{4}), for \$([\d,]+(?:\.\d+)?) in total\.$/,
    (match) => `Przy tej racie pożyczka zostałaby spłacona w ${match[1]}, a łączny koszt wyniósłby $${match[2]}.`,
  ],
];

function translateGradbuddyText(value, lang) {
  if (lang !== 'pl' || typeof value !== 'string') return value;
  if (PL_GRADBUDDY_TEXT.has(value)) return PL_GRADBUDDY_TEXT.get(value);
  for (const [pattern, replacement] of PL_GRADBUDDY_PATTERNS) {
    const match = value.match(pattern);
    if (match) return replacement(match);
  }
  return value;
}

export function translateDashboardText(value, lang = currentLang) {
  if (typeof value !== 'string') return value;
  const statusKey = STATUS_LABEL_KEYS[value];
  if (statusKey) return t(lang, statusKey);
  const key = DASHBOARD_TEXT_KEYS.get(value);
  if (key) return t(lang, key);
  for (const { key: templateKey, templates } of DASHBOARD_TEMPLATE_PATTERNS) {
    for (const template of templates) {
      const match = value.match(template.regex);
      if (!match) continue;
      const values = dashboardTemplateValues(template.names, match, lang);
      return interpolateDashboardTemplate(t(lang, templateKey), values);
    }
  }
  const gradbuddyText = translateGradbuddyText(value, lang);
  if (gradbuddyText !== value) return gradbuddyText;
  return lang === 'pl' ? translateReportText(value, 'pl') : value;
}

export function translateReportLabel(value, lang = currentLang) {
  if (typeof value !== 'string') return value;
  if (lang === 'pl') return PL_REPORT_LABELS[value] ?? value;
  return EN_REPORT_LABELS[value] ?? value;
}

export function translateReportText(value, lang = currentLang) {
  if (typeof value !== 'string') return value;
  if (lang === 'en') {
    if (EN_REPORT_TEXT.has(value)) return EN_REPORT_TEXT.get(value);
    const ageConflict = value.match(/^ageYearsOnWorkDate \(([^)]+)\) conflicts with dateOfBirth \(([^)]+)\)\.$/);
    if (ageConflict) {
      return `The entered age (${ageConflict[1]}) does not match the age calculated from your date of birth (${ageConflict[2]}).`;
    }
    return value;
  }
  if (lang !== 'pl') return value;
  if (PL_REPORT_TEXT.has(value)) return PL_REPORT_TEXT.get(value);
  if (PL_SCHOLARSHIP_TEXT.has(value)) return PL_SCHOLARSHIP_TEXT.get(value);
  for (const [pattern, replacement] of PL_SCHOLARSHIP_PATTERNS) {
    const match = value.match(pattern);
    if (match) return replacement(match, lang);
  }
  for (const [pattern, replacement] of PL_PERIOD_REPORT_PATTERNS) {
    const match = value.match(pattern);
    if (match) {
      if (match[1]) match[1] = translatePeriodLabel(match[1]);
      return replacement(match, lang);
    }
  }
  for (const [pattern, replacement] of PL_DYNAMIC_PATTERNS) {
    const match = value.match(pattern);
    if (match) return replacement(match, lang);
  }
  return value;
}

let currentLang = DEFAULT_LANG;

export function getLang() {
  return currentLang;
}

export function t(lang, key) {
  if (key === undefined) {
    key = lang;
    lang = currentLang;
  }
  const dict = TRANSLATIONS[lang] || TRANSLATIONS[DEFAULT_LANG];
  return dict[key] ?? TRANSLATIONS[DEFAULT_LANG][key] ?? key;
}

export function applyTranslations(root) {
  const scope = root || (typeof document !== 'undefined' ? document : null);
  if (!scope?.querySelectorAll) return;

  scope.querySelectorAll('[data-lang-text]').forEach((node) => {
    node.textContent = t(currentLang, node.dataset.langText);
  });
  scope.querySelectorAll('[data-lang-placeholder]').forEach((node) => {
    node.placeholder = t(currentLang, node.dataset.langPlaceholder);
  });
  scope.querySelectorAll('[data-lang-aria]').forEach((node) => {
    node.setAttribute('aria-label', t(currentLang, node.dataset.langAria));
  });
  scope.querySelectorAll('[data-lang-title]').forEach((node) => {
    const value = t(currentLang, node.dataset.langTitle);
    if (node.tagName === 'TITLE') node.textContent = value;
    else node.title = value;
  });
  scope.querySelectorAll('[data-lang-content]').forEach((node) => {
    node.setAttribute('content', t(currentLang, node.dataset.langContent));
  });
}

export function setLang(lang) {
  currentLang = lang === 'pl' ? 'pl' : 'en';
  if (typeof document !== 'undefined') {
    document.documentElement.lang = currentLang;
    document.body.dataset.uiLang = currentLang;
    applyTranslations();
    document.dispatchEvent(new CustomEvent('termslint:language', {
      detail: { lang: currentLang },
    }));
  }
  return currentLang;
}