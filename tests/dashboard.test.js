import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createAppServer } from '../server.js';

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8');

test('dashboard exposes three simple tabs and hides technical board controls', () => {
  const html = read('../public/index.html');
  assert.equal((html.match(/data-module-tab=/g) || []).length, 3);
  assert.equal((html.match(/class="source-guide"/g) || []).length, 2);
  assert.equal((html.match(/class="source-card/g) || []).length, 6);
  assert.equal((html.match(/data-source-option/g) || []).length, 6);
  assert.equal((html.match(/data-source-panel=/g) || []).length, 6);
  assert.equal((html.match(/class="source-options source-stepper"/g) || []).length, 2);
  assert.equal((html.match(/source-step-title/g) || []).length, 6);
  for (const marker of [
    'data-module-tab="offer"',
    'data-module-tab="scholarships"',
    'data-module-tab="college"',
    'Job Offers',
    'Scholarships',
    'US College Plan',
    'Choose one source',
    'data-source-picker="offer"',
    'data-source-picker="scholarships"',
    'data-source-panel="search"',
    'data-source-panel="link"',
    'data-source-panel="text"',
    'sourceStepSearch',
    'sourceStepLink',
    'sourceStepText',
    'id="public-url-form"',
    'id="offer-search-form"',
    'id="offer-search-results"',
    'id="scholarship-url-form"',
    'id="scholarship-search-form"',
    'id="scholarship-search-results"',
    'id="scholarship-form"',
    'id="scholarship-clear"',
    'id="gradbuddy-form"',
    'id="gradbuddy-details-content"',
    'Augsburg University',
    'Carleton College',
    'Macalester College',
    'University of Minnesota–Twin Cities',
  ]) {
    assert.ok(html.includes(marker), marker);
  }
  for (const removed of [
    'data-module-tab="url"',
    'C1 / deterministic rules',
    'C2 / US College Comparison',
    'API integration / Firecrawl',
    'Partner (optional)',
    'Technical details (optional)',
    'GradBuddy response',
    'id="gradbuddy-json"',
    'id="gb-partner"',
  ]) {
    assert.equal(html.includes(removed), false, removed);
  }
  const interactions = read('../public/interactions.js');
  assert.ok(interactions.includes('decision-board-details'));
  assert.ok(interactions.includes('boardDetailsTitle'));
  assert.ok(interactions.includes('boardDetails.open = true'));
  assert.ok(interactions.includes("setSourceMethod('offer', 'text')"));
});

test('dashboard uses safe rendering, deterministic scholarships, and separate API routes', () => {
  const js = read('../public/dashboard.js');
  assert.ok(js.includes("from '../src/scholarshipEngine.js'"));
  assert.ok(js.includes("fetch('/api/fetch-url'"));
  assert.ok(js.includes("fetch('/api/search-web'"));
  assert.ok(js.includes("fetch('/api/gradbuddy-plan'"));
  assert.ok(js.includes("tr('loadAndCheck')"));
  assert.ok(js.includes("sourceMode: 'live'"));
  assert.ok(js.includes('termslint:source'));
  assert.ok(js.includes("parsed.protocol === 'https:'"));
  assert.ok(js.includes('requestPublicUrl'));
  assert.ok(js.includes("searchMode: 'job'"));
  assert.ok(js.includes("searchMode: 'scholarship'"));
  assert.ok(js.includes("requestWebSearch(query, 'offers')"));
  assert.ok(js.includes("requestWebSearch(query, 'job')"));
  assert.ok(js.includes('primaryResults'));
  assert.ok(js.includes('fallbackResults'));
  assert.ok(js.includes('classifySearchResults'));
  assert.ok(js.includes('filterSearchResults'));
  assert.ok(js.includes('hideArticleOrInfo'));
  assert.ok(js.includes('dashboard-fetch-error'));
  assert.ok(js.includes('makeOpenPageLink'));
  assert.ok(js.includes("tr('openPage')"));
  assert.ok(js.includes("tr('pasteTextManually')"));
  assert.ok(js.includes("tr('fetchManualHint')"));
  assert.ok(js.includes('mode: searchMode'));
  assert.ok(js.includes("tr('noJobOffersFound')"));
  assert.ok(js.includes('renderScholarshipEvidence'));
  assert.ok(js.includes('renderGradbuddyDetails'));
  assert.equal(js.includes('JSON.stringify(result.parsed'), false);
  assert.equal(js.includes('JSON.stringify(data, null, 2)'), false);
  assert.ok(js.includes('textContent'));
  assert.equal(js.includes('innerHTML'), false);
  assert.equal(js.includes('gb-partner'), false);
  assert.equal(js.includes('payload.partner'), false);
  assert.equal(js.includes('deterministic parser'), false);
  assert.equal(js.includes('(HTTPS)'), false);
  const appJs = read('../public/app.js');
  assert.ok(appJs.includes("document.addEventListener('termslint:source'"));
  assert.ok(appJs.includes('sourceUrl: currentSourceUrl'));
  assert.ok(appJs.includes('fetchedAt: currentFetchedAt'));
  assert.ok(appJs.includes("setSourceMethod('offer', 'text')"));
  assert.ok(appJs.includes('employer-message-actions'));
  const sourcePicker = read('../public/sourcePicker.js');
  assert.ok(sourcePicker.includes('export function setSourceMethod'));
  assert.ok(sourcePicker.includes('export function initSourcePickers'));
  assert.ok(sourcePicker.includes('panel.hidden = panel.dataset.sourcePanel !== method'));
  for (const field of ['college', 'major', 'degree_type', 'state', 'family_income', 'parent_contribution']) {
    assert.ok(js.includes(field), field);
  }
});

test('UI labels explain the simulation field and offer search', () => {
  const languages = read('../public/languages.js');
  assert.ok(languages.includes("scholarshipMonthsLabel: 'Okres wypłaty (opcjonalny szacunek w zł)'"));
  assert.ok(languages.includes("scholarshipMonthsLabel: 'Payout period (optional estimate)'"));
  assert.ok(languages.includes("payoutPeriodNone: 'Nie podano / nie mnożyć'"));
  assert.ok(languages.includes("payoutPeriodSchoolYear: 'Rok szkolny (10 mies.)'"));
  assert.ok(languages.includes("payoutPeriodCalendarYear: 'Cały rok (12 mies.)'"));
  assert.ok(languages.includes("payoutPeriodCustom: 'Inna liczba miesięcy'"));
  assert.ok(languages.includes("helpScholarshipMonths: 'Wybierz, czy TermsLint ma pomnożyć kwotę zł/mies. „Nie podano” i „Jednorazowe” pokazują kwotę z tekstu bez mnożenia. „Rok szkolny” i „Cały rok” są opcjonalnymi szacunkami dla 10 lub 12 miesięcy; nie opisują oficjalnego czasu trwania stypendium ani gwarantowanych wypłat. Wybierz „Inna liczba miesięcy”, tylko aby wpisać własną dodatnią liczbę całkowitą.'"));
  assert.ok(languages.includes("helpScholarshipMonths: 'Choose whether TermsLint should multiply a monthly PLN amount. “Not provided” and “One-time” show the amount found in the text without multiplying it. School year and Full year are optional estimates using 10 or 12 months; they do not describe an official scholarship duration or guaranteed payments. Choose “Other number of months” only to enter your own positive whole number.'"));
  assert.ok(languages.includes("offerSearchTitle: 'Znajdź oferty pracy'"));
  assert.ok(languages.includes("offerSearchQueryPlaceholder: 'e.g. cashier Warsaw'"));
  assert.ok(languages.includes("offerSearchQueryPlaceholder: 'e.g. kasjer Warszawa'"));
  assert.ok(languages.includes("timeoutFetchingUrl: 'Pobieranie adresu URL przekroczyło czas odpowiedzi.'"));
  assert.ok(languages.includes("likelyListing: 'Prawdopodobna oferta lub dokument'"));
  assert.ok(languages.includes("openPage: 'Otwórz stronę'"));
  assert.ok(languages.includes("pasteTextManually: 'Wklej tekst ręcznie'"));
  const app = read('../public/app.js');
  assert.ok(app.includes("'scholarship-months': 'helpScholarshipMonths'"));
  const html = read('../public/index.html');
  assert.ok(html.includes('data-lang-text="offerSearchTitle"'));
  assert.ok(html.includes('data-lang-placeholder="offerSearchQueryPlaceholder"'));
  assert.ok(html.includes('placeholder="e.g. cashier Warsaw"'));
  assert.ok(html.includes('<div class="dashboard-field dashboard-field-college-id">'));
});

test('scholarship payout dropdown conditionally exposes custom months', () => {
  const html = read('../public/index.html');
  assert.ok(html.includes('<select id="scholarship-months">'));
  for (const value of ['none', 'one_time', 'school_year', 'calendar_year', 'custom']) {
    assert.ok(html.includes(`<option value="${value}"`), value);
  }
  assert.ok(html.includes('id="scholarship-custom-months-field" hidden'));
  assert.ok(html.includes('id="scholarship-months-custom" type="number"'));
  assert.equal(html.includes('id="scholarship-months" type="number"'), false);
  const js = read('../public/dashboard.js');
  assert.ok(js.includes("scholarshipPayoutPeriod.value === 'custom'"));
  assert.ok(js.includes('context.payoutPeriod = payoutPeriod'));
  assert.ok(js.includes('scholarshipCustomMonths.required = isCustom'));
  assert.ok(js.includes('scholarshipCustomMonths.disabled = !isCustom'));
  assert.ok(js.includes("tr('scholarshipCustomMonthsError')"));
});

test('static server serves the browser dashboard and scholarship engine', async () => {
  const server = createAppServer({ apiKey: '' });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    for (const pathname of [
      '/public/index.html',
      '/public/dashboard.js',
      '/public/dashboard.css',
      '/public/sourcePicker.js',
      '/src/scholarshipEngine.js',
      '/src/web.js',
    ]) {
      const response = await fetch(`${baseUrl}${pathname}`);
      assert.equal(response.status, 200, pathname);
      assert.match(response.headers.get('content-type') || '', /text|javascript/, pathname);
      assert.ok((await response.text()).length > 0, pathname);
    }
  } finally {
    await new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections?.();
    });
  }
});