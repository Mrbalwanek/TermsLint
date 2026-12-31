import { evaluateOffer } from '../src/engine.js';
import {
  DEFAULT_LANG,
  TRANSLATIONS,
  getLang,
  setLang,
  t,
  translateReportLabel,
  translateReportText,
  translateRuleId,
  translateStatus,
} from './languages.js';
import { generateEmployerMessage } from './messageTemplates.js';
import { compareOffers, createOfferStorage } from './compareStore.js';
import { setSourceMethod } from './sourcePicker.js';

// Keep the demo marker in the pasted text so synthetic data stays identifiable.
const SAMPLES = {
  rate2026: {
    text: 'DEMO — Umowa zlecenie, stawka 31,40 zł brutto/h, 10 godzin tygodniowo.',
    workDate: '2026-12-20',
  },
  range: {
    text: 'DEMO — Umowa zlecenie, wynagrodzenie 30–35 zł brutto/h, praca w weekendy.',
    workDate: '2027-01-05',
  },
  minor: {
    text: 'DEMO — Umowa zlecenie, 35 zł/h, nocne zmiany od 22:00, wymagane 18+, bezpłatny dzień próbny.',
    workDate: '2027-01-05',
  },
  vague: {
    text: 'DEMO — Szukam osoby do pomocy na weekend, napisz po szczegóły.',
    workDate: '2027-01-05',
  },
};

const FIELD_HELP_FIELDS = {
  workStartPeriod: 'helpWorkDate',
  isOwnEmployer: 'helpOwnEmployer',
  payoutDate: 'helpPayoutDate',
  under26ForZus: 'helpUnder26Zus',
  under26ForPit: 'helpUnder26Pit',
  annualLimit: 'helpAnnualLimit',
  smallContract: 'helpSmallContract',
  nonEmployee: 'helpNonEmployee',
  nonResident: 'helpNonResident',
  'scholarship-months': 'helpScholarshipMonths',
};

let rulesData = null;
let currentSourceMode = 'pasted';
let currentSourceUrl = null;
let currentFetchedAt = null;
let currentResult = null;
let currentErrors = null;
let saveEnabled = false;
let savedOffers = [];
let comparison = null;
let comparisonError = '';
let storageError = '';
let compareAId = null;
let compareBId = null;

const form = document.getElementById('offer-form');
const rawTextEl = document.getElementById('rawText');
const resultsEl = document.getElementById('results');
const sourceModeLabel = document.getElementById('source-mode-label');
const sourceTrimNote = document.getElementById('source-trim-note');

let offerStorage;
try {
  offerStorage = createOfferStorage(window.localStorage);
} catch {
  offerStorage = createOfferStorage(null);
}
savedOffers = offerStorage.loadAll();

function tr(key) {
  return t(getLang(), key);
}

function statusText(status) {
  return TRANSLATIONS[getLang()]?.statusDescriptions?.[status]
    || TRANSLATIONS[DEFAULT_LANG].statusDescriptions[status]
    || status;
}

function template(key, values) {
  return Object.entries(values).reduce(
    (text, [name, value]) => text.replaceAll(`{${name}}`, String(value)),
    tr(key),
  );
}

async function loadRules() {
  if (rulesData) return rulesData;
  const response = await fetch('../rules/pl.json');
  if (!response.ok) throw new Error(tr('rulesLoadError'));
  rulesData = await response.json();
  return rulesData;
}

function asText(value, fallback = '') {
  if (typeof value === 'string') return value;
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) {
    return value.map((item) => asText(item, fallback)).filter(Boolean).join(' ');
  }
  if (typeof value.message === 'string') return value.message;
  if (typeof value.error === 'string') return value.error;
  return fallback;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = asText(text);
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
    throw new Error(template('invalidNumber', { label }));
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

  const payMin = readOptionalNumber('ovPayMin', tr('payMinLabel'));
  const payMax = readOptionalNumber('ovPayMax', tr('payMaxLabel'));
  const weeklyHours = readOptionalNumber('ovWeeklyHours', tr('weeklyHoursLabel'));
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

function registerStaticTranslations() {
  const selectors = [
    ['#page-title', 'pageHeading'],
    ['.kicker', 'kicker'],
    ['.intro .lede', 'introLede'],
    ['.intro-aside p', 'rulesNote'],
    ['.input-panel .panel-heading h2', 'inputTitle'],
    ['.input-panel .panel-heading p', 'inputSubtitle'],
    ['.report-panel .panel-heading h2', 'reportTitle'],
    ['.footer strong', 'footerStrong'],
    ['.footer span', 'footerSpan'],
    ['#clear-btn', 'clear'],
    ['#offer-form button[type="submit"]', 'runCheck'],
  ];
  for (const [selector, key] of selectors) {
    const node = document.querySelector(selector);
    if (node) node.dataset.langText = key;
  }

  const introAside = document.querySelector('.intro-aside');
  if (introAside) introAside.dataset.langAria = 'rulesAria';
  const ageHint = document.querySelector('#ageYears + .field-hint');
  if (ageHint) ageHint.dataset.langText = 'ageHint';

  const labelKeys = {
    rawText: 'rawTextLabel',
    workStartPeriod: 'workStartPeriodLabel',
    workDate: 'workDateLabel',
    ageYears: 'ageLabel',
    educationStatus: 'educationLabel',
    isOwnEmployer: 'ownEmployerLabel',
    dateOfBirth: 'dateOfBirthLabel',
    payoutDate: 'payoutDateLabel',
    under26ForZus: 'under26ZusLabel',
    under26ForPit: 'under26PitLabel',
    annualLimit: 'annualLimitLabel',
    smallContract: 'smallContractLabel',
    nonEmployee: 'nonEmployeeLabel',
    nonResident: 'nonResidentLabel',
    ovContract: 'contractTypeLabel',
    ovPayType: 'payTypeLabel',
    ovPayMin: 'payMinLabel',
    ovPayMax: 'payMaxLabel',
    ovGrossNet: 'grossNetLabel',
    ovWeeklyHours: 'weeklyHoursLabel',
    ovFte: 'fteLabel',
    ovCommission: 'commissionLabel',
    ovSelfScheduled: 'selfScheduledLabel',
  };
  for (const [id, key] of Object.entries(labelKeys)) {
    const label = document.querySelector(`label[for="${id}"]`);
    if (label) label.dataset.langText = key;
  }

  const optionKeys = {
    workStartPeriod: {
      this_week: 'workStartThisWeek',
      this_month: 'workStartThisMonth',
      next_month: 'workStartNextMonth',
      earlier: 'workStartEarlier',
      later: 'workStartLater',
      not_sure: 'workStartNotSure',
      exact: 'workStartExact',
    },
    educationStatus: {
      unknown: 'educationUnknown',
      high_school: 'educationHighSchool',
      university_student: 'educationUniversity',
      phd_or_postgrad: 'educationPhd',
      gap_between_degrees: 'educationGap',
      not_a_student: 'educationNotStudent',
    },
    isOwnEmployer: { null: 'notProvided', false: 'noOtherEntity', true: 'yesSameEmployer' },
    under26ForZus: { null: 'notProvided', true: 'yes', false: 'no' },
    under26ForPit: { null: 'notProvided', true: 'yes', false: 'no' },
    annualLimit: { null: 'notProvided', true: 'yes', false: 'no' },
    smallContract: { null: 'notProvided', false: 'no', true: 'yes' },
    nonEmployee: { null: 'notProvided', true: 'yes', false: 'no' },
    nonResident: { null: 'notProvided', false: 'no', true: 'yes' },
    ovContract: {
      '': 'useParsed', null: 'clearNull', uop: 'contractUop', zlecenie: 'contractZlecenie',
      dzielo: 'contractDzielo', b2b: 'contractB2b', unknown: 'contractUnknown',
    },
    ovPayType: {
      '': 'useParsed', null: 'clearNull', hourly: 'payHourly', monthly: 'payMonthly', unknown: 'payUnknown',
    },
    ovGrossNet: {
      '': 'useParsed', null: 'clearNull', gross: 'gross', net: 'net', unknown: 'grossNetUnknown',
    },
    ovFte: {
      '': 'useParsed', null: 'clearNull', '1': 'fteFull', '0.75': 'fteThreeQuarter',
      '0.5': 'fteHalf', '0.25': 'fteQuarter',
    },
    ovCommission: { '': 'useParsed', null: 'clearNull', true: 'yes', false: 'no' },
    ovSelfScheduled: { '': 'useParsed', null: 'clearNull', true: 'yes', false: 'no' },
  };
  for (const [id, keys] of Object.entries(optionKeys)) {
    const select = document.getElementById(id);
    if (!select) continue;
    for (const option of select.options) {
      if (Object.hasOwn(keys, option.value)) option.dataset.langText = keys[option.value];
    }
  }

  const summaries = document.querySelectorAll('.input-panel > form > details.disclosure > summary');
  if (summaries[0]) summaries[0].dataset.langText = 'optionalBirthPit';
  if (summaries[1]) summaries[1].dataset.langText = 'manualOverrides';
  const rawText = document.getElementById('rawText');
  if (rawText) rawText.dataset.langPlaceholder = 'rawTextPlaceholder';
  const overrideNote = document.querySelector('.override-note');
  if (overrideNote && !overrideNote.querySelector('[data-lang-text="overrideNoteBefore"]')) {
    overrideNote.dataset.langText = 'overrideNote';
  }

  const title = document.querySelector('title');
  if (title) title.dataset.langTitle = 'pageTitle';
  const description = document.querySelector('meta[name="description"]');
  if (description) description.dataset.langContent = 'metaDescription';
  const brand = document.querySelector('.brand');
  if (brand) brand.dataset.langAria = 'homeLabel';
  const edition = document.querySelector('.edition');
  if (edition) edition.dataset.langText = 'edition';
  const languageSwitch = document.getElementById('language-switch');
  if (languageSwitch) languageSwitch.dataset.langAria = 'languageLabel';
}

function initFieldHelp() {
  for (const [fieldId, helpKey] of Object.entries(FIELD_HELP_FIELDS)) {
    const control = document.getElementById(fieldId);
    const label = document.querySelector(`label[for="${fieldId}"]`);
    if (!control || !label || label.parentElement?.classList.contains('field-label-row')) continue;

    const row = el('div', 'field-label-row');
    label.replaceWith(row);
    row.appendChild(label);

    const button = el('button', 'field-help-button');
    button.type = 'button';
    button.dataset.langAria = 'fieldHelpAria';
    button.setAttribute('aria-controls', `field-help-${fieldId}`);
    button.setAttribute('aria-expanded', 'false');

    const popup = el('span', 'field-help-popup');
    popup.id = `field-help-${fieldId}`;
    popup.dataset.langText = helpKey;
    popup.hidden = true;
    popup.setAttribute('role', 'tooltip');

    row.append(button, popup);
    const describedBy = control.getAttribute('aria-describedby');
    control.setAttribute('aria-describedby', [describedBy, popup.id].filter(Boolean).join(' '));
    button.setAttribute('aria-describedby', popup.id);

    let pinned = false;
    let open = false;
    const render = () => {
      popup.hidden = !open;
      button.setAttribute('aria-expanded', String(open));
    };
    const show = () => {
      open = true;
      render();
    };
    const hide = () => {
      if (!pinned && document.activeElement !== button) {
        open = false;
        render();
      }
    };

    row.addEventListener('mouseenter', () => {
      if (!pinned) show();
    });
    row.addEventListener('mouseleave', hide);
    button.addEventListener('focus', () => {
      if (!pinned) show();
    });
    button.addEventListener('blur', hide);
    button.addEventListener('click', () => {
      if (open && pinned) {
        pinned = false;
        open = false;
      } else {
        pinned = true;
        open = true;
      }
      render();
    });
    row.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        pinned = false;
        open = false;
        render();
      }
    });
    document.addEventListener('click', (event) => {
      if (!row.contains(event.target)) {
        pinned = false;
        open = false;
        render();
      }
    });
  }
}

function initPayoutDateUnknown() {
  const date = document.getElementById('payoutDate');
  const unknown = document.getElementById('payoutDateUnknown');
  if (!date || !unknown) return;

  const sync = () => {
    if (unknown.checked) {
      date.value = '';
      date.disabled = true;
    } else {
      date.disabled = false;
    }
  };

  unknown.addEventListener('change', sync);
  date.addEventListener('input', () => {
    if (date.value) {
      unknown.checked = false;
      date.disabled = false;
    }
  });
  form.addEventListener('reset', () => {
    unknown.checked = false;
    date.disabled = false;
  });
  sync();
}

let syncWorkDatePeriod = () => {};

function localIsoDate(date) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function initWorkDatePeriod() {
  const period = document.getElementById('workStartPeriod');
  const date = document.getElementById('workDate');
  const field = document.getElementById('workDateField');
  if (!period || !date || !field) return;

  const sync = () => {
    const exact = period.value === 'exact';
    field.hidden = !exact;
    date.disabled = !exact;
    date.required = exact;
    // A hidden calendar value must never become a guessed work date.
    if (!exact) date.value = '';
  };
  syncWorkDatePeriod = sync;
  period.addEventListener('change', sync);
  form.addEventListener('reset', () => {
    // The reset event fires before the browser restores default values.
    setTimeout(sync, 0);
  });
  sync();
}

function syncLanguageButtons() {
  document.querySelectorAll('button[data-lang]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.lang === getLang()));
  });
}

function emptyReport() {
  const box = el('div', 'empty-report');
  box.appendChild(el('span', 'empty-mark', '—'));
  box.lastChild.setAttribute('aria-hidden', 'true');
  box.appendChild(el('h3', null, tr('emptyTitle')));
  box.appendChild(el('p', null, tr('emptyStateClean')));
  return box;
}

function renderEmpty() {
  sourceModeLabel.textContent = tr('sourceWaiting');
  resultsEl.replaceChildren(emptyReport(), buildCompareSection());
}

function renderErrors(errors) {
  currentResult = null;
  currentErrors = Array.isArray(errors) ? [...errors] : [errors];
  resultsEl.replaceChildren();
  document.dispatchEvent(new CustomEvent('termslint:reset'));
  sourceModeLabel.textContent = tr('sourceValidationError');
  const box = el('div', 'error-box');
  box.appendChild(el('strong', null, tr('validationErrorTitle')));
  const list = el('ul');
  const items = Array.isArray(errors) ? errors : [errors];
  for (const error of items) list.appendChild(el('li', null, localizedText(error)));
  box.appendChild(list);
  resultsEl.append(box, buildCompareSection());
}

function formatPay(offer) {
  if (offer.payType === 'unknown' || offer.payMin === null) return 'null';
  if (offer.payMax === null) return `${offer.payMin} PLN (${tr('maxNull')})`;
  if (offer.payMin === offer.payMax) return `${offer.payMin} PLN`;
  return `${offer.payMin}–${offer.payMax} PLN`;
}

function localized(value) {
  return translateReportLabel(value, getLang());
}

function localizedText(value) {
  return translateReportText(asText(value, 'Unknown error.'), getLang());
}

function buildEmployerMessageSection(result) {
  const section = el('section', 'missing-box employer-message');
  section.id = 'employer-message';
  section.append(
    el('strong', null, tr('messageTitle')),
    el('p', 'field-hint', tr('messageHint')),
  );

  const message = generateEmployerMessage(result.flags || [], getLang());
  if (!message.text) {
    section.appendChild(el('p', 'field-hint', tr('messageEmpty')));
    return section;
  }

  const text = el('textarea', 'offer-textarea');
  text.readOnly = true;
  text.rows = 8;
  text.value = message.text;
  text.setAttribute('aria-label', tr('messageTitle'));

  const copyButton = el('button', 'btn btn-secondary', tr('copyMessage'));
  copyButton.type = 'button';
  const actions = el('div', 'employer-message-actions');
  const status = el('p', 'field-hint employer-message-status');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');

  copyButton.addEventListener('click', async () => {
    let copied = false;
    if (globalThis.navigator?.clipboard?.writeText) {
      try {
        await globalThis.navigator.clipboard.writeText(message.text);
        copied = true;
      } catch {
        // The preview can deny clipboard access. Try the selection fallback.
      }
    }
    if (!copied) {
      text.focus();
      text.select();
      try {
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      }
    }
    status.textContent = copied ? tr('copied') : tr('copyError');
  });

  actions.append(copyButton, status);
  section.append(text, actions);
  return section;
}

function storageEntry(result) {
  const offer = result.effectiveOffer;
  const flags = result.flags || [];
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    label: rawTextEl.value.trim().slice(0, 80) || tr('compareA'),
    status: result.status,
    contractType: offer.contractType,
    payType: offer.payType,
    payMin: offer.payMin,
    payMax: offer.payMax,
    grossNetExplicit: offer.grossNetExplicit,
    flags,
    redFlagCount: flags.filter((flag) => flag.severity === 'red_flag').length,
    reviewFlagCount: flags.filter((flag) => flag.severity === 'review').length,
    zusStatus: result.deductionSummary.zus.status,
    pitStatus: result.deductionSummary.pit.status,
  };
}

function saveCurrentResult(result) {
  try {
    const saved = offerStorage.saveOffer(storageEntry(result), true);
    if (!saved.saved) {
      saveEnabled = false;
      storageError = 'storageError';
      refreshCompareSection();
      return;
    }
    storageError = '';
    savedOffers = saved.items;
    comparison = null;
    comparisonError = '';
    refreshCompareSection();
  } catch {
    // Storage can be unavailable in private browsing; the report still works.
    saveEnabled = false;
    storageError = 'storageError';
    refreshCompareSection();
  }
}

function refreshCompareSection() {
  const current = document.getElementById('compare-section');
  if (current) current.replaceWith(buildCompareSection());
}

function comparisonValue(field, value) {
  if (value === null || value === undefined) return localized('unknown');
  if (['status', 'contractType', 'zusStatus', 'pitStatus'].includes(field)) {
    return localized(value);
  }
  if (field === 'pay' && typeof value === 'string') {
    return value.replace(/\((hourly|monthly|unknown), (gross|net|unknown)\)/, (match, payType, grossNet) =>
      `(${localized(payType)}, ${localized(grossNet)})`,
    );
  }
  return String(value);
}

function buildCompareSection() {
  const section = el('section', 'missing-box');
  section.id = 'compare-section';
  section.append(
    el('strong', null, tr('compareTitle')),
    el('p', 'field-hint', tr('compareHint')),
  );
  if (storageError) section.appendChild(el('p', 'field-hint', tr('storageError')));

  const toggleLabel = el('label', 'field-label');
  toggleLabel.htmlFor = 'save-offers-toggle';
  const toggle = el('input');
  toggle.type = 'checkbox';
  toggle.id = 'save-offers-toggle';
  toggle.checked = saveEnabled;
  toggleLabel.append(toggle, document.createTextNode(` ${tr('saveToggleLabel')}`));
  toggle.addEventListener('change', () => {
    saveEnabled = toggle.checked;
    comparisonError = '';
    if (saveEnabled && currentResult) saveCurrentResult(currentResult);
    else refreshCompareSection();
  });
  section.appendChild(toggleLabel);

  const clearButton = el('button', 'btn btn-secondary', tr('clearSaved'));
  clearButton.type = 'button';
  clearButton.addEventListener('click', () => {
    try {
      offerStorage.clearAll();
    } catch {
      // Ignore storage errors and clear the in-memory comparison state.
    }
    savedOffers = [];
    comparison = null;
    comparisonError = '';
    storageError = '';
    compareAId = null;
    compareBId = null;
    refreshCompareSection();
  });
  section.appendChild(clearButton);

  const savedIds = new Set(savedOffers.map((offer) => offer.id));
  if (!savedIds.has(compareAId)) compareAId = savedOffers[0]?.id || null;
  if (!savedIds.has(compareBId)) {
    compareBId = savedOffers.find((offer) => offer.id !== compareAId)?.id || null;
  }

  const makeSelect = (id, selectedId) => {
    const select = el('select', 'control');
    select.id = id;
    const placeholder = el('option', null, savedOffers.length ? tr('compareEmpty') : tr('compareNoSaved'));
    placeholder.value = '';
    select.appendChild(placeholder);
    for (const offer of savedOffers) {
      const option = el('option', null, `${offer.label} · ${offer.savedAt}`);
      option.value = offer.id;
      option.selected = offer.id === selectedId;
      select.appendChild(option);
    }
    select.value = selectedId || '';
    select.addEventListener('change', () => {
      if (id === 'compare-a') compareAId = select.value;
      else compareBId = select.value;
      comparison = null;
      comparisonError = '';
      refreshCompareSection();
    });
    return select;
  };

  const labelA = el('label', 'field-label', tr('compareA'));
  labelA.htmlFor = 'compare-a';
  const labelB = el('label', 'field-label', tr('compareB'));
  labelB.htmlFor = 'compare-b';
  const selectA = makeSelect('compare-a', compareAId);
  const selectB = makeSelect('compare-b', compareBId);
  compareAId = selectA.value;
  compareBId = selectB.value;
  section.append(labelA, selectA, labelB, selectB);

  const compareButton = el('button', 'btn btn-primary', tr('compareButton'));
  compareButton.type = 'button';
  compareButton.disabled = savedOffers.length < 2;
  compareButton.addEventListener('click', () => {
    const offerA = savedOffers.find((offer) => offer.id === selectA.value);
    const offerB = savedOffers.find((offer) => offer.id === selectB.value);
    comparison = offerA && offerB && offerA.id !== offerB.id
      ? compareOffers(offerA, offerB)
      : null;
    comparisonError = comparison ? '' : 'compareError';
    refreshCompareSection();
  });
  section.appendChild(compareButton);

  if (comparisonError) {
    section.appendChild(el('p', 'field-hint', tr('compareError')));
  }
  if (comparison) {
    const table = el('table', 'kv-table');
    const header = el('tr');
    header.append(
      el('th', null, tr('compareTitle')),
      el('th', null, tr('compareA')),
      el('th', null, tr('compareB')),
    );
    table.appendChild(header);
    for (const row of comparison.rows) {
      const trElement = el('tr');
      trElement.append(
        el('th', null, localized(row.field)),
        el('td', null, comparisonValue(row.field, row.a)),
        el('td', null, comparisonValue(row.field, row.b)),
      );
      table.appendChild(trElement);
    }
    section.appendChild(table);
    section.appendChild(el('p', 'field-hint', tr('compareNote')));
  } else if (!comparisonError) {
    section.appendChild(el(
      'p',
      'field-hint',
      savedOffers.length < 2 ? tr('compareNoSaved') : tr('compareEmpty'),
    ));
  }

  return section;
}

function renderResult(result, preserveBoard = false) {
  currentResult = result;
  currentErrors = null;
  resultsEl.replaceChildren();
  sourceModeLabel.textContent =
    result.sourceMode === 'synthetic'
      ? tr('sourceSynthetic')
      : result.sourceMode === 'live'
        ? tr('sourceLive')
        : tr('sourcePasted');

  const banner = el('div', `status-banner status-banner--${result.status}`);
  banner.appendChild(el('div', 'status-code', translateStatus(result.status, getLang())));
  banner.appendChild(el('p', 'status-desc', statusText(result.status)));
  resultsEl.appendChild(banner);

  const badgeRow = el('div', 'badge-row');
  for (const badge of result.statusBadges) {
    badgeRow.appendChild(el('span', 'badge', localizedText(badge)));
  }
  resultsEl.appendChild(badgeRow);

  const workDateNote = result.workDateContext?.note;
  if (workDateNote && !result.flags.some((flag) => flag.reason === workDateNote)) {
    resultsEl.appendChild(el('p', 'field-hint work-date-note', localizedText(workDateNote)));
  }

  if (result.missingFields.length > 0) {
    const missing = el('div', 'missing-box');
    missing.appendChild(el('strong', null, tr('missingFieldsTitle')));
    const list = el('ul');
    for (const field of result.missingFields) {
      list.appendChild(el('li', null, localized(field)));
    }
    missing.appendChild(list);
    resultsEl.appendChild(missing);
  }

  resultsEl.appendChild(el('p', 'section-label', `${tr('findingsLabel')} (${result.flags.length})`));
  if (result.flags.length === 0) {
    const unknownDeduction =
      result.deductionSummary.zus.status === 'unknown'
      || result.deductionSummary.pit.status === 'unknown';
    resultsEl.appendChild(el(
      'p',
      'field-hint',
      unknownDeduction ? tr('noFlagsMessage') : tr('noFlagsContextMessage'),
    ));
  } else {
    const list = el('div', 'flags-list');
    for (const flag of result.flags) {
      const item = el('article', `flag-item flag-item--${flag.severity}`);
      const top = el('div', 'flag-top');
      top.appendChild(el('span', 'flag-id', translateRuleId(flag.ruleId, getLang())));
      top.appendChild(el('span', `flag-sev flag-sev--${flag.severity}`, localized(flag.severity)));
      item.appendChild(top);

      if (flag.quote) item.appendChild(el('blockquote', 'flag-quote', `„${flag.quote}”`));
      item.appendChild(el('p', 'flag-reason', localizedText(flag.reason)));

      const sourceLink = makeSourceLink(flag.officialSourceUrl, tr('officialSource'));
      if (flag.effectiveFrom || sourceLink) {
        const meta = el('div', 'flag-meta');
        if (flag.effectiveFrom) {
          meta.appendChild(document.createTextNode(`${tr('effectiveFrom')} ${flag.effectiveFrom}`));
        }
        if (flag.effectiveFrom && sourceLink) meta.appendChild(document.createTextNode(' · '));
        if (sourceLink) meta.appendChild(sourceLink);
        item.appendChild(meta);
      }
      list.appendChild(item);
    }
    resultsEl.appendChild(list);
  }

  resultsEl.appendChild(el('p', 'section-label', tr('deductionsLabel')));
  const grid = el('div', 'summary-grid');
  for (const [label, block] of [
    ['ZUS', result.deductionSummary.zus],
    ['PIT', result.deductionSummary.pit],
  ]) {
    const box = el('div', 'summary-box');
    box.appendChild(el('div', 'section-label', label));
    box.appendChild(el('div', 'summary-status', localized(block.status)));
    const reasons = el('ul', 'summary-list');
    for (const reason of block.reasons) {
      reasons.appendChild(el('li', null, localizedText(reason)));
    }
    box.appendChild(reasons);

    const sourceLink = makeSourceLink(block.officialSourceUrl, tr('source'));
    if (sourceLink) {
      const meta = el('div', 'flag-meta');
      meta.appendChild(sourceLink);
      box.appendChild(meta);
    }
    grid.appendChild(box);
  }
  resultsEl.appendChild(grid);

  const fieldsSection = el('section', 'parsed-fields');
  fieldsSection.appendChild(el('h3', 'section-label', tr('parsedFieldsTitle')));
  fieldsSection.appendChild(el('p', 'field-hint', tr('parsedFieldsHint')));
  const table = el('table', 'kv-table');
  const offer = result.effectiveOffer;
  const workDateContext = result.workDateContext;
  const ageRequirement = result.parsed?.matchedPhrases?.find(
    (phrase) => phrase.tag === 'age_min_restriction',
  );
  const workDateValue = workDateContext?.mode === 'exact'
    ? (workDateContext.date || '—')
    : workDateContext?.range
      ? `${workDateContext.range.start}${workDateContext.range.openEnded ? ' +' : ` – ${workDateContext.range.end}`}`
      : tr('workStartNotSure');
  const rows = [
    [tr('workStartPeriodValueLabel'), workDateValue],
    [tr('ageRequirementLabel'), ageRequirement?.quote || tr('notProvided')],
    [tr('contractTypeLabel'), localized(offer.contractType)],
    [tr('payTypeLabel'), localized(offer.payType)],
    [tr('fieldPay'), formatPay(offer)],
    [tr('grossNetLabel'), localized(offer.grossNetExplicit)],
    [tr('fteLabel'), offer.uopFte ?? 'null'],
    [tr('weeklyHoursLabel'), offer.weeklyHours ?? 'null'],
    [
      tr('fieldOverriddenFields'),
      result.overriddenFields.length
        ? result.overriddenFields.map((field) => localized(field)).join(', ')
        : tr('none'),
    ],
  ];
  for (const [key, value] of rows) {
    const row = el('tr');
    row.appendChild(el('th', null, key));
    row.appendChild(el('td', null, String(value)));
    table.appendChild(row);
  }
  fieldsSection.appendChild(table);
  resultsEl.appendChild(fieldsSection);

  const notes = el('ul', 'notes-list');
  for (const note of result.deductionSummary.notes) {
    // The no-flags explanation is only relevant to a clean flag list. Do not
    // show it underneath a report that already contains red/review findings.
    if (result.status !== 'no_flags_found' && note.startsWith('No flags found')) continue;
    notes.appendChild(el('li', null, localizedText(note)));
  }
  resultsEl.appendChild(notes);
  resultsEl.append(buildEmployerMessageSection(result), buildCompareSection());

  document.dispatchEvent(new CustomEvent('termslint:result', {
    detail: { result, preserveBoard },
  }));
}

function renderCurrent() {
  if (currentResult) renderResult(currentResult, true);
  else if (currentErrors) renderErrors(currentErrors);
  else renderEmpty();
}

function invalidateReport() {
  if (!currentResult && !currentErrors && !resultsEl.querySelector('.error-box')) return;
  currentResult = null;
  currentErrors = null;
  comparison = null;
  comparisonError = '';
  renderEmpty();
  document.dispatchEvent(new CustomEvent('termslint:reset'));
}

function setSourceTrimNote(visible) {
  if (sourceTrimNote) sourceTrimNote.hidden = !visible;
}

rawTextEl.addEventListener('input', () => {
  currentSourceMode = 'pasted';
  currentSourceUrl = null;
  currentFetchedAt = null;
  setSourceTrimNote(false);
  invalidateReport();
  sourceModeLabel.textContent = tr('sourcePasted');
});

// A report is a snapshot of the text and context used for that run. Editing
// either one invalidates the snapshot instead of leaving a stale-looking report.
form.addEventListener('input', (event) => {
  if (event.target !== rawTextEl) invalidateReport();
});
form.addEventListener('change', (event) => {
  if (event.target !== rawTextEl) invalidateReport();
});

document.addEventListener('termslint:source', (event) => {
  const source = event.detail;
  if (!source || typeof source !== 'object') return;
  currentSourceMode = source.sourceMode === 'live' ? 'live' : 'pasted';
  currentSourceUrl = typeof source.sourceUrl === 'string' ? source.sourceUrl : null;
  currentFetchedAt = typeof source.fetchedAt === 'string' ? source.fetchedAt : null;
  setSourceTrimNote(source.textTrimming === true);
  sourceModeLabel.textContent = currentSourceMode === 'live'
    ? tr('sourceLive')
    : tr('sourcePasted');
});

document.querySelectorAll('[data-sample]').forEach((button) => {
  button.addEventListener('click', () => {
    const sample = SAMPLES[button.dataset.sample];
    if (!sample) return;
    setSourceMethod('offer', 'text');
    rawTextEl.value = sample.text;
    const period = document.getElementById('workStartPeriod');
    if (period) period.value = 'exact';
    document.getElementById('workDate').value = sample.workDate;
    syncWorkDatePeriod();
    currentSourceMode = 'synthetic';
    currentSourceUrl = null;
    currentFetchedAt = null;
    setSourceTrimNote(false);
    invalidateReport();
    sourceModeLabel.textContent = tr('sourceSampleLoaded');
  });
});

document.getElementById('clear-btn').addEventListener('click', () => {
  form.reset();
  setSourceMethod('offer', 'text');
  syncWorkDatePeriod();
  currentSourceMode = 'pasted';
  currentSourceUrl = null;
  currentFetchedAt = null;
  setSourceTrimNote(false);
  currentResult = null;
  currentErrors = null;
  comparison = null;
  comparisonError = '';
  sourceModeLabel.textContent = tr('sourceWaiting');
  renderEmpty();
  document.dispatchEvent(new CustomEvent('termslint:reset'));
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    const rules = await loadRules();
    const ageRaw = document.getElementById('ageYears').value.trim();
    const workDateMode = document.getElementById('workStartPeriod')?.value || 'exact';
    const input = {
      rawText: rawTextEl.value,
      sourceMode: currentSourceMode,
      sourceUrl: currentSourceUrl,
      fetchedAt: currentFetchedAt,
      context: {
        workDateMode,
        // Relative and unknown choices deliberately have no workDate value.
        workDate: workDateMode === 'exact' ? document.getElementById('workDate').value : null,
        today: localIsoDate(new Date()),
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
    if (saveEnabled) saveCurrentResult(result);
  } catch (error) {
    renderErrors([asText(error, tr('validationErrorTitle'))]);
  }
});

document.querySelectorAll('button[data-lang]').forEach((button) => {
  button.addEventListener('click', () => setLang(button.dataset.lang));
});

document.addEventListener('termslint:language', () => {
  syncLanguageButtons();
  renderCurrent();
});

registerStaticTranslations();
initFieldHelp();
initPayoutDateUnknown();
initWorkDatePeriod();
setLang(DEFAULT_LANG);