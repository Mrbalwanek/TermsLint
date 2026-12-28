import { evaluateOffer } from '../src/engine.js';

const SAMPLES = {
  rate2026: {
    text: 'Umowa zlecenie, stawka 31,40 zł brutto/h, 10 godzin tygodniowo.',
    workDate: '2026-12-20',
  },
  range: {
    text: 'Umowa zlecenie, wynagrodzenie 30–35 zł brutto/h, praca w weekendy.',
    workDate: '2027-01-05',
  },
  minor: {
    text: 'Umowa zlecenie, 35 zł/h, nocne zmiany od 22:00, wymagane 18+, bezpłatny dzień próbny.',
    workDate: '2027-01-05',
  },
  vague: {
    text: 'Szukam osoby do pomocy na weekend, napisz po szczegóły.',
    workDate: '2027-01-05',
  },
};

const STATUS_DESCRIPTIONS = {
  no_flags_found:
    'Nie znaleziono skonfigurowanych flag. To nadal nie jest potwierdzenie bezpieczeństwa ani weryfikacji prawnej.',
  needs_review:
    'Brakuje danych, pojawia się niejednoznaczność albo trzeba ręcznie zweryfikować wynik przed podpisaniem.',
  red_flags:
    'Wykryto niezgodność z skonfigurowanym progiem dla wybranego typu umowy i daty pracy.',
};

let rulesData = null;
let currentSourceMode = 'pasted';
const isCleanApp = document.body.dataset.appMode === 'clean';

const form = document.getElementById('offer-form');
const rawTextEl = document.getElementById('rawText');
const resultsEl = document.getElementById('results');
const sourceModeLabel = document.getElementById('source-mode-label');

async function loadRules() {
  if (rulesData) return rulesData;
  const response = await fetch('../rules/pl.json');
  if (!response.ok) throw new Error('Nie udało się wczytać rules/pl.json.');
  rulesData = await response.json();
  return rulesData;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function readTriBool(id) {
  const value = document.getElementById(id).value;
  if (value === 'true') return true;
  if (value === 'false') return false;
  return null;
}

function readOptionalNumber(id, label) {
  const raw = document.getElementById(id).value.trim();
  if (raw === '') return undefined;
  if (raw.toLowerCase() === 'null') return null;

  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${label} musi być nieujemną liczbą albo null.`);
  }
  return value;
}

function readOverrides() {
  const overrides = {};
  const setIfPresent = (id, key, transform = (value) => value) => {
    const value = document.getElementById(id).value;
    if (value === '') return;
    overrides[key] = value === 'null' ? null : transform(value);
  };

  setIfPresent('ovContract', 'contractType');
  setIfPresent('ovPayType', 'payType');

  const payMin = readOptionalNumber('ovPayMin', 'Wynagrodzenie min.');
  const payMax = readOptionalNumber('ovPayMax', 'Wynagrodzenie max.');
  const weeklyHours = readOptionalNumber('ovWeeklyHours', 'Godziny tygodniowo');
  if (payMin !== undefined) overrides.payMin = payMin;
  if (payMax !== undefined) overrides.payMax = payMax;
  if (weeklyHours !== undefined) overrides.weeklyHours = weeklyHours;

  setIfPresent('ovGrossNet', 'grossNetExplicit');
  setIfPresent('ovFte', 'uopFte', Number);
  setIfPresent('ovCommission', 'commissionOnly', (value) => value === 'true');
  setIfPresent('ovSelfScheduled', 'selfScheduled', (value) => value === 'true');

  return overrides;
}

function makeSourceLink(url, label) {
  if (typeof url !== 'string' || url === '') return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return null;
    const link = el('a', null, label);
    link.href = parsed.href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    return link;
  } catch {
    return null;
  }
}

function emptyReport() {
  const box = el('div', 'empty-report');
  box.appendChild(el('span', 'empty-mark', '—'));
  box.lastChild.setAttribute('aria-hidden', 'true');
  box.appendChild(el('h3', null, 'Tu pojawi się raport'));
  box.appendChild(
    el(
      'p',
      null,
      isCleanApp
        ? 'Wklej ofertę, uzupełnij kontekst i kliknij „Sprawdź ofertę”.'
        : 'Wklej ofertę albo wybierz syntetyczny przykład, uzupełnij kontekst i kliknij „Sprawdź ofertę”.',
    ),
  );
  return box;
}

function renderErrors(errors) {
  resultsEl.replaceChildren();
  document.dispatchEvent(new CustomEvent('termslint:reset'));
  sourceModeLabel.textContent = 'Błąd walidacji';
  const box = el('div', 'error-box');
  box.appendChild(el('strong', null, 'Nie udało się wykonać sprawdzenia:'));
  const list = el('ul');
  for (const error of errors) list.appendChild(el('li', null, error));
  box.appendChild(list);
  resultsEl.appendChild(box);
}

function formatPay(offer) {
  if (offer.payType === 'unknown' || offer.payMin === null) return 'null';
  if (offer.payMax === null) return `${offer.payMin} PLN (max: null)`;
  if (offer.payMin === offer.payMax) return `${offer.payMin} PLN`;
  return `${offer.payMin}–${offer.payMax} PLN`;
}

function renderResult(result) {
  resultsEl.replaceChildren();
  sourceModeLabel.textContent =
    result.sourceMode === 'synthetic'
      ? 'Przykład syntetyczny'
      : result.sourceMode === 'live'
        ? 'Źródło live'
        : 'Wklejony tekst';

  const banner = el('div', `status-banner status-banner--${result.status}`);
  banner.appendChild(el('div', 'status-code', result.status));
  banner.appendChild(
    el('p', 'status-desc', STATUS_DESCRIPTIONS[result.status] || 'Wynik wymaga weryfikacji.'),
  );
  resultsEl.appendChild(banner);

  const badgeRow = el('div', 'badge-row');
  for (const badge of result.statusBadges) {
    badgeRow.appendChild(el('span', 'badge', badge));
  }
  resultsEl.appendChild(badgeRow);

  if (result.missingFields.length > 0) {
    const missing = el('div', 'missing-box');
    missing.appendChild(el('strong', null, 'Braki do uzupełnienia:'));
    const list = el('ul');
    for (const field of result.missingFields) list.appendChild(el('li', null, field));
    missing.appendChild(list);
    resultsEl.appendChild(missing);
  }

  resultsEl.appendChild(el('p', 'section-label', `Ustalenia (${result.flags.length})`));
  if (result.flags.length === 0) {
    const unknownDeduction =
      result.deductionSummary.zus.status === 'unknown' ||
      result.deductionSummary.pit.status === 'unknown';
    const message = unknownDeduction
      ? 'Nie ma flag tekstowych. Raport wymaga jednak uzupełnienia kontekstu ZUS lub PIT.'
      : 'Nie uruchomiono skonfigurowanych reguł dla podanych danych.';
    resultsEl.appendChild(el('p', 'field-hint', message));
  } else {
    const list = el('div', 'flags-list');
    for (const flag of result.flags) {
      const item = el('article', `flag-item flag-item--${flag.severity}`);
      const top = el('div', 'flag-top');
      top.appendChild(el('span', 'flag-id', flag.ruleId));
      top.appendChild(el('span', `flag-sev flag-sev--${flag.severity}`, flag.severity));
      item.appendChild(top);

      if (flag.quote) item.appendChild(el('blockquote', 'flag-quote', `„${flag.quote}”`));
      item.appendChild(el('p', 'flag-reason', flag.reason));

      const sourceLink = makeSourceLink(flag.officialSourceUrl, 'Oficjalne źródło');
      if (flag.effectiveFrom || sourceLink) {
        const meta = el('div', 'flag-meta');
        if (flag.effectiveFrom) {
          meta.appendChild(document.createTextNode(`Obowiązuje od ${flag.effectiveFrom}`));
        }
        if (flag.effectiveFrom && sourceLink) meta.appendChild(document.createTextNode(' · '));
        if (sourceLink) meta.appendChild(sourceLink);
        item.appendChild(meta);
      }
      list.appendChild(item);
    }
    resultsEl.appendChild(list);
  }

  resultsEl.appendChild(el('p', 'section-label', 'ZUS i PIT — osobne kontrole'));
  const grid = el('div', 'summary-grid');
  for (const [label, block] of [
    ['ZUS', result.deductionSummary.zus],
    ['PIT', result.deductionSummary.pit],
  ]) {
    const box = el('div', 'summary-box');
    box.appendChild(el('div', 'section-label', label));
    box.appendChild(el('div', 'summary-status', block.status));
    const reasons = el('ul', 'summary-list');
    for (const reason of block.reasons) reasons.appendChild(el('li', null, reason));
    box.appendChild(reasons);

    const sourceLink = makeSourceLink(block.officialSourceUrl, 'Źródło');
    if (sourceLink) {
      const meta = el('div', 'flag-meta');
      meta.appendChild(sourceLink);
      box.appendChild(meta);
    }
    grid.appendChild(box);
  }
  resultsEl.appendChild(grid);

  const details = el('details', 'disclosure');
  details.appendChild(el('summary', null, 'Pokaż sparsowane i efektywne pola'));
  const body = el('div', 'disclosure-body');
  const table = el('table', 'kv-table');
  const offer = result.effectiveOffer;
  const rows = [
    ['contractType', offer.contractType],
    ['payType', offer.payType],
    ['payMin / payMax', formatPay(offer)],
    ['grossNetExplicit', offer.grossNetExplicit],
    ['uopFte', offer.uopFte ?? 'null'],
    ['weeklyHours', offer.weeklyHours ?? 'null'],
    [
      'overriddenFields',
      result.overriddenFields.length ? result.overriddenFields.join(', ') : 'brak',
    ],
  ];
  for (const [key, value] of rows) {
    const row = el('tr');
    row.appendChild(el('th', null, key));
    row.appendChild(el('td', null, String(value)));
    table.appendChild(row);
  }
  body.appendChild(table);
  details.appendChild(body);
  resultsEl.appendChild(details);

  const notes = el('ul', 'notes-list');
  for (const note of result.deductionSummary.notes) notes.appendChild(el('li', null, note));
  resultsEl.appendChild(notes);

  document.dispatchEvent(
    new CustomEvent('termslint:result', {
      detail: { result },
    }),
  );
}

rawTextEl.addEventListener('input', () => {
  currentSourceMode = 'pasted';
});

document.querySelectorAll('[data-sample]').forEach((button) => {
  button.addEventListener('click', () => {
    const sample = SAMPLES[button.dataset.sample];
    if (!sample) return;
    rawTextEl.value = sample.text;
    document.getElementById('workDate').value = sample.workDate;
    currentSourceMode = 'synthetic';
    sourceModeLabel.textContent = 'Przykład syntetyczny załadowany';
  });
});

document.getElementById('clear-btn').addEventListener('click', () => {
  form.reset();
  currentSourceMode = 'pasted';
  sourceModeLabel.textContent = 'Oczekuje na dane';
  resultsEl.replaceChildren(emptyReport());
  document.dispatchEvent(new CustomEvent('termslint:reset'));
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    const rules = await loadRules();
    const ageRaw = document.getElementById('ageYears').value.trim();
    const input = {
      rawText: rawTextEl.value,
      sourceMode: currentSourceMode,
      sourceUrl: null,
      fetchedAt: null,
      context: {
        workDate: document.getElementById('workDate').value,
        dateOfBirth: document.getElementById('dateOfBirth').value || null,
        payoutDate: document.getElementById('payoutDate').value || null,
        ageYearsOnWorkDate: ageRaw === '' ? null : Number(ageRaw),
        under26ForZus: readTriBool('under26ForZus'),
        under26ForPit: readTriBool('under26ForPit'),
        educationStatus: document.getElementById('educationStatus').value,
        isOwnEmployerOrBeneficiary: readTriBool('isOwnEmployer'),
        annualQualifyingIncomeWithinLimit: readTriBool('annualLimit'),
        singleContractUpTo200PLN: readTriBool('smallContract'),
        isNonEmployeeContractor: readTriBool('nonEmployee'),
        isNonResidentFlatTax: readTriBool('nonResident'),
      },
      overrides: readOverrides(),
    };

    const result = evaluateOffer(input, rules);
    if (!result.ok) {
      renderErrors(result.errors);
      return;
    }
    renderResult(result);
  } catch (error) {
    renderErrors([error.message || 'Wystąpił nieoczekiwany błąd.']);
  }
});