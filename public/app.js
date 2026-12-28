import { evaluateOffer } from '../src/engine.js';

const SAMPLES = {
  rate2026: {
    label: 'synthetic',
    text: 'Umowa zlecenie, stawka 31,40 zł brutto/h, 10 godzin tygodniowo.',
  },
  range: {
    label: 'synthetic',
    text: 'Umowa zlecenie, wynagrodzenie 30–35 zł brutto/h, praca w weekendy.',
  },
  minor: {
    label: 'synthetic',
    text: 'Umowa zlecenie, 35 zł/h, nocne zmiany od 22:00, wymagane 18+, bezpłatny dzień próbny.',
  },
  vague: {
    label: 'synthetic',
    text: 'Szukam osoby do pomocy na weekend, napisz po szczegóły.',
  },
};

const STATUS_DESCRIPTIONS = {
  no_flags_found:
    'No configured rules matched. This does NOT mean the offer is safe or legally verified — always confirm details directly.',
  needs_review:
    'Some fields are missing, ambiguous, or need manual verification before signing.',
  red_flags:
    'One or more confirmed values conflict with a statutory threshold for the selected contract type and work date.',
};

let rulesData = null;
let currentSourceMode = 'pasted';

const form = document.getElementById('offer-form');
const rawTextEl = document.getElementById('rawText');
const resultsEl = document.getElementById('results');
const sourceModeLabel = document.getElementById('source-mode-label');

async function loadRules() {
  if (rulesData) return rulesData;
  const response = await fetch('../rules/pl.json');
  if (!response.ok) throw new Error('Could not load rules/pl.json');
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
  const val = document.getElementById(id).value;
  if (val === 'true') return true;
  if (val === 'false') return false;
  return null;
}

function readOptionalNumber(id) {
  const val = document.getElementById(id).value.trim();
  if (val === '') return undefined;
  const num = Number(val);
  return Number.isFinite(num) ? num : undefined;
}

function readOverrides() {
  const overrides = {};
  const setIfPresent = (id, key, transform = (v) => v) => {
    const val = document.getElementById(id).value;
    if (val !== '') overrides[key] = transform(val);
  };

  setIfPresent('ovContract', 'contractType');
  setIfPresent('ovPayType', 'payType');
  const payMin = readOptionalNumber('ovPayMin');
  const payMax = readOptionalNumber('ovPayMax');
  if (payMin !== undefined) overrides.payMin = payMin;
  if (payMax !== undefined) overrides.payMax = payMax;
  setIfPresent('ovGrossNet', 'grossNetExplicit');
  setIfPresent('ovFte', 'uopFte', Number);
  setIfPresent('ovCommission', 'commissionOnly', (v) => v === 'true');
  setIfPresent('ovSelfScheduled', 'selfScheduled', (v) => v === 'true');

  return overrides;
}

function renderErrors(errors) {
  resultsEl.replaceChildren();
  const box = el('div', 'error-box');
  box.appendChild(el('strong', null, 'Check could not run:'));
  const list = el('ul');
  for (const err of errors) {
    list.appendChild(el('li', null, err));
  }
  box.appendChild(list);
  resultsEl.appendChild(box);
  sourceModeLabel.textContent = 'Validation error';
}

function renderResult(res) {
  resultsEl.replaceChildren();
  sourceModeLabel.textContent =
    res.sourceMode === 'synthetic' ? 'Synthetic test example' : 'Pasted text';

  // Status banner
  const banner = el('div', `status-banner status-banner--${res.status}`);
  banner.appendChild(el('div', 'status-code', res.status));
  banner.appendChild(el('p', 'status-desc', STATUS_DESCRIPTIONS[res.status] || ''));
  resultsEl.appendChild(banner);

  // Live status badges
  const badgeRow = el('div', 'badge-row');
  for (const badge of res.statusBadges) {
    badgeRow.appendChild(el('span', 'badge', badge));
  }
  resultsEl.appendChild(badgeRow);

  // Flags list
  resultsEl.appendChild(el('p', 'section-label', `Findings (${res.flags.length})`));
  if (res.flags.length === 0) {
    resultsEl.appendChild(el('p', 'field-hint', 'No rules triggered for the provided inputs.'));
  } else {
    const list = el('div', 'flags-list');
    for (const flag of res.flags) {
      const item = el('article', `flag-item flag-item--${flag.severity}`);
      const top = el('div', 'flag-top');
      top.appendChild(el('span', 'flag-id', flag.ruleId));
      top.appendChild(el('span', `flag-sev flag-sev--${flag.severity}`, flag.severity));
      item.appendChild(top);

      if (flag.quote) {
        item.appendChild(el('blockquote', 'flag-quote', `"${flag.quote}"`));
      }
      item.appendChild(el('p', 'flag-reason', flag.reason));

      if (flag.officialSourceUrl || flag.effectiveFrom) {
        const meta = el('div', 'flag-meta');
        if (flag.effectiveFrom) {
          meta.appendChild(document.createTextNode(`Effective from ${flag.effectiveFrom}`));
        }
        if (flag.effectiveFrom && flag.officialSourceUrl) {
          meta.appendChild(document.createTextNode(' · '));
        }
        if (flag.officialSourceUrl) {
          const link = el('a', null, 'Official source');
          link.href = flag.officialSourceUrl;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          meta.appendChild(link);
        }
        item.appendChild(meta);
      }
      list.appendChild(item);
    }
    resultsEl.appendChild(list);
  }

  // Separate ZUS & PIT blocks
  resultsEl.appendChild(el('p', 'section-label', 'Deductions (separate checks)'));
  const grid = el('div', 'summary-grid');
  for (const [label, block] of [
    ['ZUS', res.deductionSummary.zus],
    ['PIT', res.deductionSummary.pit],
  ]) {
    const box = el('div', 'summary-box');
    box.appendChild(el('div', 'section-label', label));
    box.appendChild(el('div', 'summary-status', block.status));
    const ul = el('ul', 'summary-list');
    for (const reason of block.reasons) ul.appendChild(el('li', null, reason));
    box.appendChild(ul);
    if (block.officialSourceUrl) {
      const meta = el('div', 'flag-meta');
      const link = el('a', null, 'Source');
      link.href = block.officialSourceUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      meta.appendChild(link);
      box.appendChild(meta);
    }
    grid.appendChild(box);
  }
  resultsEl.appendChild(grid);

  // Parsed / effective table
  const details = el('details', 'disclosure');
  details.appendChild(el('summary', null, 'Inspect extracted & effective fields'));
  const body = el('div', 'disclosure-body');
  const table = el('table', 'kv-table');
  const eff = res.effectiveOffer;
  const rows = [
    ['contractType', eff.contractType],
    ['payType', eff.payType],
    ['payMin / payMax', eff.payMin !== null ? `${eff.payMin}${eff.payMax !== eff.payMin ? `–${eff.payMax}` : ''} PLN` : 'null'],
    ['grossNetExplicit', eff.grossNetExplicit],
    ['uopFte', eff.uopFte ?? 'null'],
    ['weeklyHours', eff.weeklyHours ?? 'null'],
    ['overriddenFields', res.overriddenFields.length ? res.overriddenFields.join(', ') : 'none'],
  ];
  for (const [k, v] of rows) {
    const tr = el('tr');
    tr.appendChild(el('th', null, k));
    tr.appendChild(el('td', null, String(v)));
    table.appendChild(tr);
  }
  body.appendChild(table);
  details.appendChild(body);
  resultsEl.appendChild(details);

  // Notes
  const notesUl = el('ul', 'notes-list');
  for (const note of res.deductionSummary.notes) {
    notesUl.appendChild(el('li', null, note));
  }
  resultsEl.appendChild(notesUl);
}

rawTextEl.addEventListener('input', () => {
  currentSourceMode = 'pasted';
});

document.querySelectorAll('[data-sample]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const sample = SAMPLES[btn.dataset.sample];
    if (!sample) return;
    rawTextEl.value = sample.text;
    currentSourceMode = sample.label;
    sourceModeLabel.textContent = 'Synthetic test example loaded';
  });
});

document.getElementById('clear-btn').addEventListener('click', () => {
  form.reset();
  currentSourceMode = 'pasted';
  sourceModeLabel.textContent = 'Ready';
  resultsEl.replaceChildren(
    el('div', 'empty-state', 'Paste an offer or load a synthetic test example, then click Run check.'),
  );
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
  } catch (err) {
    renderErrors([err.message || 'Unexpected error while running check.']);
  }
});