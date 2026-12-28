import { evaluateScholarship } from '../src/scholarshipEngine.js';

const byId = (id) => document.getElementById(id);

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function clear(node) {
  node.replaceChildren();
}

function setStatus(node, message, kind = '') {
  node.textContent = message;
  node.classList.remove('is-error', 'is-success');
  if (kind) node.classList.add(`is-${kind}`);
}

function localIsoDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function httpsHref(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.trim() === '') return null;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
}

function makeHttpsLink(rawUrl, label) {
  const href = httpsHref(rawUrl);
  if (!href) return null;
  const link = make('a', 'dashboard-link', label);
  link.href = href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

async function readJson(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

// Module tabs keep the original offer-review app intact while exposing the
// other deterministic/API modules in the same browser page.
const tabs = Array.from(document.querySelectorAll('[data-module-tab]'));
const panels = Array.from(document.querySelectorAll('[data-module-panel]'));

function activateModule(name, focusTab = false) {
  const activeTab = tabs.find((tab) => tab.dataset.moduleTab === name);
  if (!activeTab) return;

  for (const tab of tabs) {
    const active = tab === activeTab;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
  }
  for (const panel of panels) {
    panel.hidden = panel.dataset.modulePanel !== name;
  }
  if (focusTab) activeTab.focus();
}

for (const tab of tabs) {
  tab.addEventListener('click', () => activateModule(tab.dataset.moduleTab));
  tab.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const current = tabs.indexOf(tab);
    let next = current;
    if (event.key === 'ArrowLeft') next = (current - 1 + tabs.length) % tabs.length;
    if (event.key === 'ArrowRight') next = (current + 1) % tabs.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = tabs.length - 1;
    activateModule(tabs[next].dataset.moduleTab, true);
  });
}

for (const button of document.querySelectorAll('[data-open-module]')) {
  button.addEventListener('click', () => activateModule(button.dataset.openModule));
}

let fetchedText = '';
let fetchedSource = { sourceMode: 'live', sourceUrl: null, fetchedAt: null };
let scholarshipSource = { sourceMode: 'pasted', sourceUrl: null, fetchedAt: null };

const publicUrlForm = byId('public-url-form');
const publicUrlStatus = byId('public-url-status');
const publicUrlResult = byId('public-url-result');
const publicUrlText = byId('public-url-text');
const publicUrlSource = byId('public-url-source');
const useUrlText = byId('use-url-text');
const scholarshipText = byId('scholarship-text');
const scholarshipStatus = byId('scholarship-status');
const scholarshipResult = byId('scholarship-result');

scholarshipText.addEventListener('input', () => {
  scholarshipSource = { sourceMode: 'pasted', sourceUrl: null, fetchedAt: null };
});

publicUrlForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const submit = publicUrlForm.querySelector('button[type="submit"]');
  submit.disabled = true;
  publicUrlResult.hidden = true;
  setStatus(publicUrlStatus, 'Fetching the public page through the server…');

  try {
    const response = await fetch('/api/fetch-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ url: byId('public-url').value.trim() }),
    });
    const data = await readJson(response);
    if (!response.ok || !data?.ok) {
      throw new Error(data?.error || `Firecrawl request failed (${response.status}).`);
    }
    if (typeof data.rawText !== 'string' || !data.rawText.trim()) {
      throw new Error('The page returned no readable text. Paste it manually in Scholarships.');
    }

    fetchedText = data.rawText;
    fetchedSource = {
      sourceMode: data.sourceMode || 'live',
      sourceUrl: data.sourceUrl || null,
      fetchedAt: data.fetchedAt || null,
    };
    publicUrlText.value = fetchedText;
    const sourceHref = httpsHref(fetchedSource.sourceUrl);
    if (sourceHref) {
      publicUrlSource.href = sourceHref;
      publicUrlSource.hidden = false;
    } else {
      publicUrlSource.removeAttribute('href');
      publicUrlSource.hidden = true;
    }
    useUrlText.disabled = false;
    publicUrlResult.hidden = false;
    setStatus(publicUrlStatus, 'Text fetched. Copy it or send it to the Scholarships tab.', 'success');
  } catch (error) {
    fetchedText = '';
    fetchedSource = { sourceMode: 'pasted', sourceUrl: null, fetchedAt: null };
    publicUrlText.value = '';
    useUrlText.disabled = true;
    publicUrlResult.hidden = true;
    setStatus(publicUrlStatus, error.message || 'Could not fetch the public URL.', 'error');
  } finally {
    submit.disabled = false;
  }
});

useUrlText.disabled = true;
useUrlText.addEventListener('click', () => {
  if (!fetchedText) return;
  scholarshipText.value = fetchedText;
  scholarshipSource = { ...fetchedSource };
  activateModule('scholarships');
  setStatus(scholarshipStatus, 'Fetched text loaded into Scholarships. Add your context and evaluate.', 'success');
  scholarshipText.focus();
});

function renderScholarshipErrors(errors) {
  clear(scholarshipResult);
  scholarshipResult.appendChild(make('p', null, (errors || ['Evaluation could not be completed.']).join(' ')));
  scholarshipResult.hidden = false;
  setStatus(scholarshipStatus, 'Could not evaluate the scholarship. Check the highlighted input.', 'error');
}

function renderScholarship(result) {
  clear(scholarshipResult);
  const title = make('h3', null, `Scholarship report: ${result.status}`);
  scholarshipResult.appendChild(title);

  const summary = make('div', 'dashboard-summary');
  const summaryItems = [
    ['Status', result.status],
    ['Next deadline', result.deadlineSummary?.nextDeadline || 'Not found'],
    ['Days left', result.deadlineSummary?.daysLeft ?? '—'],
    ['Missing context', result.missingFields.length ? result.missingFields.join(', ') : 'None'],
  ];
  for (const [label, value] of summaryItems) {
    const item = make('div', 'dashboard-summary-item');
    item.appendChild(make('strong', null, label));
    item.appendChild(make('span', null, value));
    summary.appendChild(item);
  }
  scholarshipResult.appendChild(summary);

  if (result.localSimulation) {
    const simulation = result.localSimulation;
    const box = make('section', 'dashboard-summary-item');
    box.appendChild(make('strong', null, 'Local PLN Simulation (estimate only)'));
    box.appendChild(make('span', null,
      `${simulation.monthlyPLN} PLN/month × ${simulation.months} months = ${simulation.estimatedTotalPLN} PLN. Separate from US college comparisons.`));
    scholarshipResult.appendChild(box);
  }

  if (result.flags.length) {
    scholarshipResult.appendChild(make('h4', null, 'Flags and evidence'));
    for (const flag of result.flags) {
      const item = make('article', `dashboard-flag dashboard-flag--${flag.severity}`);
      item.appendChild(make('strong', null, flag.ruleId));
      item.appendChild(make('p', null, flag.reason));
      if (flag.quote) item.appendChild(make('blockquote', null, `“${flag.quote}”`));
      scholarshipResult.appendChild(item);
    }
  } else {
    scholarshipResult.appendChild(make('p', null, 'No textual flags found. This does not guarantee eligibility.'));
  }

  const details = make('details');
  details.appendChild(make('summary', null, 'Parsed evidence (deterministic parser)'));
  details.appendChild(make('pre', null, JSON.stringify(result.parsed, null, 2)));
  scholarshipResult.appendChild(details);

  if (result.notes?.length) {
    const notes = make('ul');
    for (const note of result.notes) notes.appendChild(make('li', null, note));
    scholarshipResult.appendChild(notes);
  }
  const sourceLink = makeHttpsLink(result.sourceUrl, 'Open source (HTTPS)');
  if (sourceLink) scholarshipResult.appendChild(sourceLink);

  scholarshipResult.hidden = false;
  setStatus(scholarshipStatus, 'Evaluation complete. Always confirm the official regulations.', 'success');
}

byId('scholarship-form').addEventListener('submit', (event) => {
  event.preventDefault();
  scholarshipResult.hidden = true;
  try {
    const rawText = scholarshipText.value;
    if (!rawText.trim()) throw new Error('Paste scholarship text first.');
    const todayDate = byId('scholarship-today').value;
    if (!todayDate) throw new Error('Choose the reference date.');

    const context = { todayDate, educationStatus: byId('scholarship-education').value };
    const optionalNumber = (id, label) => {
      const raw = byId(id).value.trim();
      if (raw === '') return undefined;
      const value = Number(raw);
      if (!Number.isFinite(value) || value < 0) throw new Error(`${label} must be a non-negative number.`);
      return value;
    };
    const ageYears = optionalNumber('scholarship-age', 'Age');
    const gpa = optionalNumber('scholarship-gpa', 'GPA');
    if (ageYears !== undefined) context.ageYears = ageYears;
    if (gpa !== undefined) context.gpa = gpa;
    const monthsCount = Number(byId('scholarship-months').value);
    if (!Number.isFinite(monthsCount) || monthsCount <= 0) {
      throw new Error('PLN simulation months must be greater than zero.');
    }
    context.monthsCount = monthsCount;

    const result = evaluateScholarship({ rawText, context, ...scholarshipSource });
    if (!result.ok) {
      renderScholarshipErrors(result.errors);
      return;
    }
    renderScholarship(result);
  } catch (error) {
    scholarshipResult.hidden = true;
    setStatus(scholarshipStatus, error.message || 'Could not evaluate the scholarship.', 'error');
  }
});

const gradbuddyForm = byId('gradbuddy-form');
const gradbuddyStatus = byId('gradbuddy-status');
const gradbuddyResult = byId('gradbuddy-result');

function renderGradbuddy(data) {
  const linkContainer = byId('gradbuddy-link');
  clear(linkContainer);
  const link = makeHttpsLink(data.link?.url, 'Open GradBuddy plan (HTTPS)');
  if (link) linkContainer.appendChild(link);
  else linkContainer.appendChild(make('p', null, 'GradBuddy returned no safe HTTPS link.'));

  const title = gradbuddyResult.querySelector('h3');
  title.textContent = `GradBuddy response${data.outcome?.kind ? ` · ${data.outcome.kind}` : ''}`;
  byId('gradbuddy-json').textContent = JSON.stringify(data, null, 2);
  gradbuddyResult.hidden = false;
}

gradbuddyForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const submit = gradbuddyForm.querySelector('button[type="submit"]');
  submit.disabled = true;
  gradbuddyResult.hidden = true;
  setStatus(gradbuddyStatus, 'Contacting GradBuddy…');

  try {
    const numberField = (id, label) => {
      const raw = byId(id).value.trim();
      const value = Number(raw);
      if (raw === '' || !Number.isFinite(value) || value < 0) {
        throw new Error(`${label} must be a non-negative number.`);
      }
      return value;
    };
    const person = {
      college: numberField('gb-college', 'College ID'),
      major: byId('gb-major').value.trim(),
      degree_type: byId('gb-degree-type').value.trim(),
      state: byId('gb-state').value.trim().toUpperCase(),
      family_income: numberField('gb-family-income', 'Family income'),
      parent_contribution: numberField('gb-parent-contribution', 'Parent contribution'),
    };
    if (!Number.isInteger(person.college) || person.college <= 0) {
      throw new Error('College ID must be a positive integer.');
    }
    if (!person.major || !person.degree_type) throw new Error('Major and degree type are required.');
    if (!/^[A-Z]{2}$/.test(person.state)) throw new Error('State must be a two-letter code.');

    const payload = { person };
    const partner = byId('gb-partner').value.trim();
    if (partner) payload.partner = partner;

    const response = await fetch('/api/gradbuddy-plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await readJson(response);
    if (!response.ok || !data?.ok) {
      throw new Error(data?.error || `GradBuddy request failed (${response.status}).`);
    }
    renderGradbuddy(data);
    setStatus(gradbuddyStatus, 'GradBuddy plan received. Review the result and the HTTPS link.', 'success');
  } catch (error) {
    gradbuddyResult.hidden = true;
    setStatus(gradbuddyStatus, error.message || 'Could not fetch a GradBuddy plan.', 'error');
  } finally {
    submit.disabled = false;
  }
});

byId('scholarship-today').value = localIsoDate();
activateModule('offer');