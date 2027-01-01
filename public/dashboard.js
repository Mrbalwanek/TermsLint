import { evaluateScholarship } from '../src/scholarshipEngine.js';
import {
  classifySearchResults,
  filterSearchResults,
  trimRelatedListings,
} from '../src/web.js';
import { initSourcePickers, setSourceMethod } from './sourcePicker.js';
import {
  dashboardTextKey,
  getLang,
  t,
  translateDashboardText,
  translateRuleId,
  translateStatus,
} from './languages.js';

const byId = (id) => document.getElementById(id);

function asText(value, fallback = '') {
  if (typeof value === 'string') return value;
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) {
    return value.map((item) => asText(item, fallback)).filter(Boolean).join(' ');
  }
  if (typeof value.message === 'string') return value.message;
  if (typeof value.error === 'string') return value.error;
  if (value.message && typeof value.message === 'object') return asText(value.message, fallback);
  if (value.error && typeof value.error === 'object') return asText(value.error, fallback);
  return fallback;
}

function tr(key, values = {}) {
  const text = t(getLang(), key);
  return Object.entries(values).reduce(
    (result, [name, value]) => result.replaceAll(`{${name}}`, asText(value)),
    text,
  );
}

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) {
    const value = asText(text);
    node.textContent = translateDashboardText(value);
    const key = dashboardTextKey(value);
    if (key) node.dataset.langText = key;
  }
  return node;
}

// Provider text, source quotations and debug JSON are data, not UI labels.
function makeRaw(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = asText(text);
  return node;
}

const ERROR_MESSAGE_KEYS = new Map([
  ['Timed out fetching URL.', 'timeoutFetchingUrl'],
]);

function errorMessageKey(message) {
  return ERROR_MESSAGE_KEYS.get(asText(message));
}

function localizeErrorMessage(message) {
  const key = errorMessageKey(message);
  return key ? tr(key) : asText(message);
}

function makeErrorMessage(message) {
  const key = errorMessageKey(message);
  if (!key) return makeRaw('p', null, asText(message));
  const node = make('p', null, tr(key));
  node.dataset.langText = key;
  return node;
}

const SEARCH_RESULT_DESCRIPTION_MAX_LENGTH = 220;

function formatSearchResultDescription(value) {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (text.length <= SEARCH_RESULT_DESCRIPTION_MAX_LENGTH) return text;
  const end = SEARCH_RESULT_DESCRIPTION_MAX_LENGTH - 3;
  return `${text.slice(0, end).trimEnd()}...`;
}

function clear(node) {
  node.replaceChildren();
}

const statusStates = new WeakMap();

function setStatus(node, message, kind = '') {
  statusStates.set(node, { message, kind });
  const text = asText(message, tr('unknownError'));
  node.textContent = translateDashboardText(localizeErrorMessage(text));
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

function makeHttpsLink(rawUrl, label, raw = false) {
  const href = httpsHref(rawUrl);
  if (!href) return null;
  const link = raw ? makeRaw('a', 'dashboard-link', label) : make('a', 'dashboard-link', label);
  link.href = href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

function makeOpenPageLink(rawUrl, label) {
  if (typeof rawUrl !== 'string' || rawUrl.trim() === '') return null;
  try {
    const parsed = new URL(rawUrl);
    if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:')
      || parsed.username || parsed.password) return null;
    const link = makeRaw('a', 'btn btn-secondary dashboard-open-page', label);
    link.href = parsed.href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    return link;
  } catch {
    return null;
  }
}

async function readJson(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

async function requestPublicUrl(url) {
  let response;
  try {
    response = await fetch('/api/fetch-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ url }),
    });
  } catch {
    throw new Error(tr('apiUnavailable'));
  }
  const data = await readJson(response);
  if ([404, 405, 501].includes(response.status)) {
    throw new Error(tr('apiUnavailable'));
  }
  if (!response.ok || !data?.ok) {
    const fallback = tr('fetchPublicLinkStatusError', { status: response.status });
    throw new Error(asText(data?.error, fallback));
  }
  if (typeof data.rawText !== 'string' || !data.rawText.trim()) {
    throw new Error(tr('pageNoReadableText'));
  }
  return data;
}

async function requestWebSearch(query, searchMode = 'web') {
  let response;
  try {
    response = await fetch('/api/search-web', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query, mode: searchMode }),
    });
  } catch {
    throw new Error(tr('apiUnavailable'));
  }
  const data = await readJson(response);
  if ([404, 405, 501].includes(response.status)) {
    throw new Error(tr('apiUnavailable'));
  }
  if (!response.ok || !data?.ok) {
    const fallback = tr('fetchWebSearchStatusError', { status: response.status });
    throw new Error(asText(data?.error, fallback));
  }
  if (!Array.isArray(data.results)) {
    throw new Error(tr('invalidSearchResponse'));
  }

  const seenUrls = new Set();
  const results = [];
  for (const result of data.results) {
    if (!result || typeof result.url !== 'string') continue;
    const url = result.url.trim();
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue;
    } catch {
      continue;
    }
    if (seenUrls.has(url)) continue;
    seenUrls.add(url);
    results.push({
      title: typeof result.title === 'string' && result.title.trim()
        ? result.title.trim()
        : url,
      url,
      description: typeof result.description === 'string' ? result.description : '',
      ...(result.category ? { category: result.category } : {}),
    });
  }
  return { results, fallbackUsed: data.fallbackUsed === true };
}

async function requestJobOffers(query) {
  const present = (results) => classifySearchResults(results, 'job');
  let primaryError = null;
  try {
    const primaryResults = await requestWebSearch(query, 'offers');
    const primaryOffers = present(primaryResults.results);
    // Keep real results, including labeled aggregate pages. An explicitly empty
    // server fallback remains authoritative.
    if (primaryOffers.length > 0 || primaryResults.fallbackUsed) return primaryOffers;
  } catch (error) {
    primaryError = error;
  }

  let fallbackError = null;
  try {
    const fallbackResults = await requestWebSearch(query, 'job');
    const fallbackOffers = present(fallbackResults.results);
    if (fallbackOffers.length > 0 || fallbackResults.fallbackUsed) return fallbackOffers;
  } catch (error) {
    fallbackError = error;
  }

  // General results are the final fallback when both job-specific providers fail.
  try {
    const webResults = await requestWebSearch(query, 'web');
    const webOffers = present(webResults.results);
    if (webOffers.length > 0) return webOffers;
  } catch (error) {
    throw fallbackError || primaryError || error;
  }

  if (fallbackError) throw fallbackError;
  if (primaryError) throw primaryError;
  return [];
}

function withSearchListCategories(results) {
  // Scholarship results already have their own document classification.
  // Reuse only the search-list detector so a page with many offers is never
  // loaded as one scholarship document.
  const searchListUrls = new Set(
    results
      .filter((result) => result.category === 'search_list')
      .map((result) => result.url),
  );
  for (const result of classifySearchResults(results, 'job')) {
    if (result.category === 'search_list') searchListUrls.add(result.url);
  }
  return results.map((result) => (
    searchListUrls.has(result.url) ? { ...result, category: 'search_list' } : result
  ));
}

function showManualTextRecovery(container, { sourceModule, textFieldId, message }) {
  if (!container) return;
  clear(container);
  const errorBox = make('div', 'dashboard-fetch-error');
  errorBox.appendChild(makeErrorMessage(message));
  errorBox.appendChild(make('p', null, tr('fetchManualHint')));
  const pasteButton = make('button', 'btn btn-secondary', tr('pasteTextManually'));
  pasteButton.type = 'button';
  pasteButton.addEventListener('click', () => {
    setSourceMethod(sourceModule, 'text');
    activateModule(sourceModule);
    byId(textFieldId)?.focus();
  });
  errorBox.appendChild(pasteButton);
  container.appendChild(errorBox);
  container.hidden = false;
}

function setupWebSearch({ formId, queryId, statusId, resultsId, onLoad, loadedMessage, searchMode = 'web', sourceModule, textFieldId }) {
  const form = byId(formId);
  const queryInput = byId(queryId);
  const status = byId(statusId);
  const resultsContainer = byId(resultsId);
  if (!form || !queryInput || !status || !resultsContainer) return;
  const submit = form.querySelector('button[type="submit"]');
  const isOfferSearch = searchMode === 'job' || searchMode === 'offers';
  const emptyMessage = isOfferSearch ? tr('noJobOffersFound') : tr('noSafeResults');
  const searchingMessage = isOfferSearch ? tr('searchingJobOffers') : tr('searchingWeb');

  const resultsPerPage = 3;
  let currentResults = [];
  let hideArticlesOrInfo = false;
  let showSearchLists = false;
  let currentPage = 1;
  let renderedItems = [];
  let pagination = null;
  let pageStatus = null;
  let filterEmpty = null;
  let searchRequestId = 0;

  function hasSearchLists(results = currentResults) {
    return isOfferSearch && results.some((result) => result.category === 'search_list');
  }

  function hasOnlySearchLists(results = currentResults) {
    return isOfferSearch && results.length > 0
      && results.every((result) => result.category === 'search_list');
  }

  function getVisibleResults() {
    const results = filterSearchResults(currentResults, { hideArticlesOrInfo });
    if (!isOfferSearch || showSearchLists) return results;
    return results.filter((result) => result.category !== 'search_list');
  }

  function makeSearchListToggle(count, show) {
    const button = make('button', 'btn btn-secondary dashboard-search-lists-toggle');
    button.type = 'button';
    button.setAttribute('aria-expanded', String(show));
    const label = make('span', null, tr(show ? 'hideSearchLists' : 'showSearchLists'));
    label.dataset.langText = show ? 'hideSearchLists' : 'showSearchLists';
    button.appendChild(label);
    button.appendChild(makeRaw('span', null, ` (${count})`));
    button.addEventListener('click', () => {
      showSearchLists = !showSearchLists;
      currentPage = 1;
      renderResults(currentResults);
    });
    return button;
  }

  function getCurrentPageResults() {
    const visibleResults = getVisibleResults();
    const start = (currentPage - 1) * resultsPerPage;
    return visibleResults.slice(start, start + resultsPerPage);
  }

  function updateResultStatus() {
    if (hasOnlySearchLists() && !showSearchLists) {
      // The guidance panel already contains this message. Keep the status
      // empty so the same sentence is not rendered twice.
      setStatus(status, '');
      return;
    }
    const visibleResults = getVisibleResults();
    if (visibleResults.length) {
      const pageResults = getCurrentPageResults();
      const hasLoadableResults = pageResults.some((result) => result.category !== 'search_list');
      const allResultsAreSearchLists = visibleResults.every((result) => result.category === 'search_list');
      const messageKey = hasLoadableResults ? 'resultCount' : 'resultCountSearchList';
      // Keep the total for a loadable or entirely collective result set. For a
      // mixed result set, describe only the cards visible on this page.
      const count = hasLoadableResults || allResultsAreSearchLists
        ? visibleResults.length
        : pageResults.length;
      setStatus(status, tr(messageKey, { count }), 'success');
    } else {
      setStatus(status, currentResults.length ? tr('noVisibleResults') : emptyMessage, '');
    }
  }

  function updatePaginationTranslations() {
    if (!pagination) return;
    pagination.setAttribute('aria-label', tr('searchPaginationAria'));
    const totalPages = Math.ceil(getVisibleResults().length / resultsPerPage);
    if (pageStatus && totalPages > 1) {
      pageStatus.textContent = tr('searchPageStatus', { page: currentPage, total: totalPages });
    }
    for (const button of pagination.querySelectorAll('[data-page]')) {
      button.setAttribute('aria-label', tr('searchGoToPage', { page: Number(button.dataset.page) }));
    }
  }

  function updatePagination() {
    if (!pagination) return;
    const totalPages = Math.ceil(getVisibleResults().length / resultsPerPage);
    currentPage = totalPages ? Math.min(currentPage, totalPages) : 1;
    clear(pagination);
    pageStatus = null;
    if (totalPages <= 1) {
      pagination.hidden = true;
      return;
    }

    pagination.hidden = false;
    pagination.setAttribute('aria-label', tr('searchPaginationAria'));
    const previousButton = make('button', 'btn btn-secondary', tr('searchPreviousPage'));
    previousButton.type = 'button';
    previousButton.dataset.langText = 'searchPreviousPage';
    previousButton.disabled = currentPage === 1;
    previousButton.addEventListener('click', () => goToPage(currentPage - 1));
    pagination.appendChild(previousButton);

    pageStatus = make('span', 'dashboard-search-page-status', tr('searchPageStatus', {
      page: currentPage,
      total: totalPages,
    }));
    pageStatus.setAttribute('aria-live', 'polite');
    pagination.appendChild(pageStatus);

    for (let page = 1; page <= totalPages; page += 1) {
      const pageButton = make('button', 'btn btn-secondary dashboard-search-page-button', String(page));
      pageButton.type = 'button';
      pageButton.dataset.page = String(page);
      pageButton.setAttribute('aria-label', tr('searchGoToPage', { page }));
      if (page === currentPage) pageButton.setAttribute('aria-current', 'page');
      pageButton.addEventListener('click', () => goToPage(page));
      pagination.appendChild(pageButton);
    }

    const nextButton = make('button', 'btn btn-secondary', tr('searchNextPage'));
    nextButton.type = 'button';
    nextButton.dataset.langText = 'searchNextPage';
    nextButton.disabled = currentPage === totalPages;
    nextButton.addEventListener('click', () => goToPage(currentPage + 1));
    pagination.appendChild(nextButton);
  }

  function renderPage() {
    const visibleResults = getVisibleResults();
    const totalPages = Math.ceil(visibleResults.length / resultsPerPage);
    currentPage = totalPages ? Math.min(currentPage, totalPages) : 1;
    const start = (currentPage - 1) * resultsPerPage;
    const pageUrls = new Set(
      visibleResults.slice(start, start + resultsPerPage).map((result) => result.url),
    );
    for (const { item, result } of renderedItems) {
      item.hidden = !pageUrls.has(result.url);
    }
    if (filterEmpty) filterEmpty.hidden = visibleResults.length > 0;
    updatePagination();
    updateResultStatus();
    const list = resultsContainer.querySelector('.dashboard-search-list');
    if (list) {
      if (totalPages <= 1) {
        list.style.minHeight = '';
      } else {
        // Reserve the tallest rendered page so a shorter last page cannot
        // clamp the browser scroll position when the results change.
        const height = list.getBoundingClientRect().height;
        const currentMinHeight = Number.parseFloat(list.style.minHeight) || 0;
        list.style.minHeight = `${Math.max(currentMinHeight, height)}px`;
      }
    }
  }

  function goToPage(page) {
    const totalPages = Math.ceil(getVisibleResults().length / resultsPerPage);
    if (page < 1 || page > totalPages || page === currentPage) return;
    const scrollX = window.scrollX;
    const scrollY = window.scrollY;
    currentPage = page;
    renderPage();
    const firstVisible = renderedItems.find(({ item }) => !item.hidden)?.item;
    const firstControl = firstVisible?.querySelector('a, button');
    firstControl?.focus({ preventScroll: true });
    // Keep the user's reading position when cards change between pages.
    if (window.scrollX !== scrollX || window.scrollY !== scrollY) {
      window.scrollTo({ top: scrollY, left: scrollX, behavior: 'instant' });
    }
  }

  function renderResults(results) {
    currentResults = results;
    currentPage = 1;
    renderedItems = [];
    pagination = null;
    pageStatus = null;
    filterEmpty = null;
    clear(resultsContainer);
    if (results.length === 0) {
      showSearchLists = false;
      resultsContainer.appendChild(make('p', null, emptyMessage));
      resultsContainer.hidden = false;
      updateResultStatus();
      return;
    }

    if (hasOnlySearchLists(results) && !showSearchLists) {
      const guidance = make('div', 'dashboard-search-guidance');
      guidance.appendChild(make('p', 'dashboard-search-guidance-title', tr('noConcreteOffers')));
      guidance.appendChild(make('p', null, tr('searchListSuggestion')));
      guidance.appendChild(makeSearchListToggle(results.length, false));
      resultsContainer.appendChild(guidance);
      resultsContainer.hidden = false;
      updateResultStatus();
      return;
    }

    const list = make('ul', 'dashboard-search-list');
    for (const result of results) {
      const isSearchList = result.category === 'search_list';
      const item = make(
        'li',
        `dashboard-search-result${isSearchList ? ' dashboard-search-result--search_list' : ''}`,
      );
      const titleLink = makeHttpsLink(result.url, result.title, true);
      item.appendChild(titleLink || makeRaw('strong', null, result.title));
      if (result.category) {
        const categoryKey = result.category === 'likely_listing'
          ? 'likelyListing'
          : result.category === 'search_list' ? 'searchList' : 'articleOrInfo';
        const categoryBadge = make(
          'span',
          `result-category result-category--${result.category}`,
          tr(categoryKey),
        );
        categoryBadge.dataset.langText = categoryKey;
        item.appendChild(categoryBadge);
      }
      if (result.description) {
        item.appendChild(makeRaw(
          'p',
          'dashboard-search-result-description',
          formatSearchResultDescription(result.description),
        ));
      }
      if (isSearchList) {
        const hint = make('p', 'dashboard-search-list-hint', tr('searchListHint'));
        hint.dataset.langText = 'searchListHint';
        item.appendChild(hint);
        // A search list contains many offers. Never load it as one offer;
        // the only action is to open it and choose a specific listing.
        const openLink = makeOpenPageLink(result.url, tr('searchListOpen'));
        if (openLink) {
          openLink.dataset.langText = 'searchListOpen';
          item.appendChild(openLink);
        }
        list.appendChild(item);
        renderedItems.push({ item, result });
        continue;
      }

      const loadButton = make('button', 'btn btn-secondary', tr('loadAndCheck'));
      loadButton.type = 'button';
      loadButton.addEventListener('click', async () => {
        loadButton.disabled = true;
        setStatus(status, tr('loadingSelectedResult'));
        try {
          const data = await requestPublicUrl(result.url);
          await onLoad(result, data);
          setStatus(status, loadedMessage, 'success');
        } catch (error) {
          item.querySelector('.dashboard-fetch-error')?.remove();
          const errorBox = make('div', 'dashboard-fetch-error');
          errorBox.appendChild(makeErrorMessage(error.message || tr('couldNotLoadSelectedResult')));
          errorBox.appendChild(make('p', null, tr('fetchManualHint')));
          const openLink = makeOpenPageLink(result.url, tr('openPage'));
          const pasteButton = make('button', 'btn btn-secondary', tr('pasteTextManually'));
          pasteButton.type = 'button';
          pasteButton.addEventListener('click', () => {
            setSourceMethod(sourceModule, 'text');
            activateModule(sourceModule);
            const field = byId(textFieldId);
            if (field) field.focus();
          });
          if (openLink) errorBox.appendChild(openLink);
          errorBox.appendChild(pasteButton);
          item.appendChild(errorBox);
          setStatus(status, error.message || tr('couldNotLoadSelectedResult'), 'error');
        } finally {
          loadButton.disabled = false;
        }
      });
      item.appendChild(loadButton);
      list.appendChild(item);
      renderedItems.push({ item, result });
    }

    filterEmpty = make('p', 'dashboard-filter-empty', tr('noVisibleResults'));
    filterEmpty.hidden = true;
    if (results.some((result) => result.category === 'article_or_info')) {
      const filterLabel = make('label', 'dashboard-search-filter');
      const filterInput = document.createElement('input');
      filterInput.type = 'checkbox';
      filterInput.checked = hideArticlesOrInfo;
      filterInput.addEventListener('change', () => {
        hideArticlesOrInfo = filterInput.checked;
        currentPage = 1;
        renderPage();
      });
      filterLabel.appendChild(filterInput);
      filterLabel.appendChild(make('span', null, tr('hideArticleOrInfo')));
      resultsContainer.appendChild(filterLabel);
    }
    const searchListCount = results.filter((result) => result.category === 'search_list').length;
    const searchListToggle = hasSearchLists(results)
      ? makeSearchListToggle(searchListCount, showSearchLists)
      : null;
    pagination = make('nav', 'dashboard-search-pagination');
    resultsContainer.appendChild(list);
    resultsContainer.appendChild(filterEmpty);
    if (searchListToggle) resultsContainer.appendChild(searchListToggle);
    resultsContainer.appendChild(pagination);
    resultsContainer.hidden = false;
    renderPage();
  }

  function resetSearch() {
    // Invalidate an in-flight request so an old response cannot restore results.
    searchRequestId += 1;
    currentResults = [];
    currentPage = 1;
    hideArticlesOrInfo = false;
    showSearchLists = false;
    renderedItems = [];
    pagination = null;
    pageStatus = null;
    filterEmpty = null;
    queryInput.value = '';
    clear(resultsContainer);
    resultsContainer.hidden = true;
    submit.disabled = false;
    setStatus(status, '');
  }

  document.addEventListener('termslint:language', updatePaginationTranslations);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const query = queryInput.value.trim();
    if (!query) {
      resetSearch();
      setStatus(status, tr('enterSearchQuery'), 'error');
      return;
    }
    const requestId = ++searchRequestId;

    submit.disabled = true;
    currentResults = [];
    currentPage = 1;
    hideArticlesOrInfo = false;
    showSearchLists = false;
    renderedItems = [];
    pagination = null;
    pageStatus = null;
    filterEmpty = null;
    resultsContainer.hidden = true;
    clear(resultsContainer);
    setStatus(status, searchingMessage);
    try {
      const response = searchMode === 'job'
        ? { results: await requestJobOffers(query) }
        : await requestWebSearch(query, searchMode);
      if (requestId !== searchRequestId) return;
      const results = searchMode === 'scholarship'
        ? withSearchListCategories(response.results)
        : response.results;
      renderResults(results);
    } catch (error) {
      if (requestId !== searchRequestId) return;
      const message = error.message || tr('couldNotSearchWeb');
      setStatus(status, message, 'error');
      // A provider challenge must not make the local text workflow unavailable.
      showManualTextRecovery(resultsContainer, { sourceModule, textFieldId, message });
    } finally {
      if (requestId === searchRequestId) submit.disabled = false;
    }
  });

  return { clear: resetSearch };
}

// Module tabs keep the original offer-review app intact while exposing the
// other modules in the same browser page.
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
let clearScholarshipSearch = () => {};
let currentScholarshipResult = null;
let currentScholarshipErrors = null;
let currentGradbuddyData = null;
let currentGradbuddyRequest = null;
const collegeVariants = { A: null, B: null };

const publicUrlForm = byId('public-url-form');
const publicUrlStatus = byId('public-url-status');
const publicUrlRecovery = byId('public-url-recovery');
const publicUrlResult = byId('public-url-result');
const publicUrlText = byId('public-url-text');
const publicUrlSource = byId('public-url-source');
const useOfferText = byId('use-offer-text');
const useUrlText = byId('use-url-text');
const scholarshipText = byId('scholarship-text');
const scholarshipStatus = byId('scholarship-status');
const scholarshipResult = byId('scholarship-result');
const scholarshipPayoutPeriod = byId('scholarship-months');
const scholarshipCustomMonthsField = byId('scholarship-custom-months-field');
const scholarshipCustomMonths = byId('scholarship-months-custom');

function updatePayoutPeriodField() {
  const isCustom = scholarshipPayoutPeriod.value === 'custom';
  scholarshipCustomMonthsField.hidden = !isCustom;
  scholarshipCustomMonths.required = isCustom;
  scholarshipCustomMonths.disabled = !isCustom;
}

scholarshipPayoutPeriod.addEventListener('change', updatePayoutPeriodField);
scholarshipCustomMonths.addEventListener('invalid', (event) => {
  event.preventDefault();
  currentScholarshipResult = null;
  currentScholarshipErrors = null;
  scholarshipResult.hidden = true;
  setStatus(scholarshipStatus, tr('scholarshipCustomMonthsError'), 'error');
});
updatePayoutPeriodField();

function loadOfferText(text, source) {
  setSourceMethod('offer', 'text');
  const offerText = byId('rawText');
  // Preserve the fetched text for review. The engine applies the same live-only
  // trimming immediately before parsing; editing the field switches to pasted
  // text and disables this cleanup.
  const trimming = source?.sourceMode === 'live'
    ? trimRelatedListings(text)
    : { trimmed: false };
  offerText.value = text;
  offerText.dispatchEvent(new Event('input', { bubbles: true }));
  document.dispatchEvent(new CustomEvent('termslint:source', {
    detail: { ...source, textTrimming: trimming.trimmed },
  }));
  activateModule('offer');
  offerText.focus();
}

const SCHOLARSHIP_SAMPLES = {
  complete: {
    text: 'DEMO — syntetyczne stypendium. Wnioski przyjmuje się do 2027-01-31. Tylko dla studentów studiów. Minimalna średnia/GPA: 4,0. Kwota stypendium: 500 zł miesięcznie. Wymagane dokumenty: wykaz ocen.',
    context: {
      todayDate: '2026-12-28',
      ageYears: '20',
      gpa: '4.2',
      educationStatus: 'university_student',
      payoutPeriod: 'none',
    },
  },
  incomplete: {
    text: 'DEMO — syntetyczne stypendium. Tylko dla studentów studiów. Szczegóły do potwierdzenia.',
    context: {
      todayDate: '2026-12-28',
      ageYears: '',
      gpa: '',
      educationStatus: 'unknown',
      payoutPeriod: 'none',
    },
  },
  gpaBelow: {
    text: 'DEMO — syntetyczne stypendium. Wnioski przyjmuje się do 2027-01-31. Tylko dla studentów studiów. Minimalna średnia/GPA: 4,5. Kwota stypendium: 500 zł miesięcznie.',
    context: {
      todayDate: '2026-12-28',
      ageYears: '20',
      gpa: '3.5',
      educationStatus: 'university_student',
      payoutPeriod: 'none',
    },
  },
};

function loadScholarshipText(text, source) {
  currentScholarshipResult = null;
  currentScholarshipErrors = null;
  setSourceMethod('scholarships', 'text');
  scholarshipText.value = text;
  scholarshipText.dispatchEvent(new Event('input', { bubbles: true }));
  scholarshipSource = { ...source };
  scholarshipResult.hidden = true;
  activateModule('scholarships');
  scholarshipText.focus();
}

scholarshipText.addEventListener('input', () => {
  scholarshipSource = { sourceMode: 'pasted', sourceUrl: null, fetchedAt: null };
  currentScholarshipResult = null;
  currentScholarshipErrors = null;
  scholarshipResult.hidden = true;
});

document.querySelectorAll('[data-scholarship-sample]').forEach((button) => {
  button.addEventListener('click', () => {
    const sample = SCHOLARSHIP_SAMPLES[button.dataset.scholarshipSample];
    if (!sample) return;
    loadScholarshipText(sample.text, {
      sourceMode: 'synthetic',
      sourceUrl: null,
      fetchedAt: null,
    });
    byId('scholarship-today').value = sample.context.todayDate;
    byId('scholarship-age').value = sample.context.ageYears;
    byId('scholarship-gpa').value = sample.context.gpa;
    byId('scholarship-education').value = sample.context.educationStatus;
    scholarshipPayoutPeriod.value = sample.context.payoutPeriod;
    scholarshipCustomMonths.value = '';
    updatePayoutPeriodField();
    setStatus(scholarshipStatus, tr('demoDataLoaded'));
  });
});

publicUrlForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const submit = publicUrlForm.querySelector('button[type="submit"]');
  submit.disabled = true;
  publicUrlResult.hidden = true;
  if (publicUrlRecovery) {
    publicUrlRecovery.hidden = true;
    clear(publicUrlRecovery);
  }
  setStatus(publicUrlStatus, tr('fetchingPublicPage'));

  try {
    const data = await requestPublicUrl(byId('public-url').value.trim());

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
    useOfferText.disabled = false;
    useUrlText.disabled = false;
    publicUrlResult.hidden = false;
    setStatus(publicUrlStatus, tr('textFetchedCopy'), 'success');
  } catch (error) {
    fetchedText = '';
    fetchedSource = { sourceMode: 'pasted', sourceUrl: null, fetchedAt: null };
    publicUrlText.value = '';
    useOfferText.disabled = true;
    useUrlText.disabled = true;
    publicUrlResult.hidden = true;
    const message = error.message || tr('couldNotFetchPublicUrl');
    setStatus(publicUrlStatus, message, 'error');
    showManualTextRecovery(publicUrlRecovery, {
      sourceModule: 'offer',
      textFieldId: 'rawText',
      message,
    });
  } finally {
    submit.disabled = false;
  }
});

useOfferText.disabled = true;
useUrlText.disabled = true;
useOfferText.addEventListener('click', () => {
  if (!fetchedText) return;
  loadOfferText(fetchedText, fetchedSource);
  setStatus(publicUrlStatus, tr('textLoadedOffers'), 'success');
});
useUrlText.addEventListener('click', () => {
  if (!fetchedText) return;
  loadScholarshipText(fetchedText, fetchedSource);
  setStatus(scholarshipStatus, tr('fetchedTextLoadedScholarships'), 'success');
});

const scholarshipUrlForm = byId('scholarship-url-form');
scholarshipUrlForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const submit = scholarshipUrlForm.querySelector('button[type="submit"]');
  const status = byId('scholarship-url-status');
  submit.disabled = true;
  setStatus(status, tr('fetchingPublicLink'));
  try {
    const data = await requestPublicUrl(byId('scholarship-url').value.trim());
    fetchedText = data.rawText;
    fetchedSource = {
      sourceMode: data.sourceMode || 'live',
      sourceUrl: data.sourceUrl || null,
      fetchedAt: data.fetchedAt || null,
    };
    loadScholarshipText(fetchedText, fetchedSource);
    setStatus(status, tr('linkFetchedScholarships'), 'success');
    setStatus(scholarshipStatus, tr('addContextEvaluate'), 'success');
  } catch (error) {
    setStatus(status, error.message || tr('couldNotFetchPublicLink'), 'error');
  } finally {
    submit.disabled = false;
  }
});

function renderScholarshipErrors(errors, updateStatus = true) {
  currentScholarshipErrors = errors;
  currentScholarshipResult = null;
  clear(scholarshipResult);
  const items = Array.isArray(errors) ? errors : [errors || tr('evaluationCouldNotComplete')];
  const message = items
    .map((error) => asText(error, tr('evaluationCouldNotComplete')))
    .join(' ');
  scholarshipResult.appendChild(make('p', null, message));
  scholarshipResult.hidden = false;
  if (updateStatus) {
    setStatus(scholarshipStatus, tr('couldNotEvaluateCheckInput'), 'error');
  }
}

const DOCUMENT_EVIDENCE_KEYS = {
  application_form: 'documentApplicationForm',
  income_proof: 'documentIncomeProof',
  transcript: 'documentTranscript',
  motivation_letter: 'documentMotivationLetter',
  recommendation: 'documentRecommendation',
  enrollment_cert: 'documentEnrollmentCert',
};

const ELIGIBILITY_EVIDENCE_KEYS = {
  university_only: 'cueUniversityOnly',
  high_school_only: 'cueHighSchoolOnly',
  age_18_plus: 'cueAge18Plus',
  income_limit_mentioned: 'cueIncomeLimit',
};

const PERIOD_EVIDENCE_KEYS = {
  monthly: 'periodMonthly',
  yearly: 'periodYearly',
  one_time_or_unspecified: 'periodOneTime',
};

function makeEvidenceGroup(titleKey, items) {
  if (!items.length) return null;
  const section = make('section', 'scholarship-evidence-group');
  section.appendChild(make('h5', null, tr(titleKey)));
  const list = make('ul', 'scholarship-evidence-list');
  for (const item of items) {
    const row = make('li', 'scholarship-evidence-item');
    if (item.label) row.appendChild(make('strong', null, item.label));
    if (item.value !== undefined && item.value !== null && item.value !== '') {
      row.appendChild(makeRaw('span', 'scholarship-evidence-value', item.value));
    }
    if (item.quote) row.appendChild(makeRaw('blockquote', null, `“${item.quote}”`));
    list.appendChild(row);
  }
  section.appendChild(list);
  return section;
}

function renderScholarshipEvidence(parsed) {
  const details = make('details', 'scholarship-evidence');
  details.appendChild(make('summary', null, tr('evidenceFromText')));
  const body = make('div', 'scholarship-evidence-content');
  const groups = [
    makeEvidenceGroup('evidenceDeadlines', (parsed.deadlines || []).map((item) => ({
      value: item.date,
      quote: item.quote,
    }))),
    makeEvidenceGroup('evidenceMinimumGpa', parsed.minGpa !== null && parsed.minGpa !== undefined
      ? [{ value: parsed.minGpa, quote: parsed.minGpaQuote }]
      : []),
    makeEvidenceGroup('evidenceRequiredDocuments', (parsed.requiredDocs || []).map((item) => ({
      label: tr(DOCUMENT_EVIDENCE_KEYS[item.id] || item.id),
      quote: item.quote,
    }))),
    makeEvidenceGroup('evidenceAmounts', (parsed.amounts || []).map((item) => ({
      value: `${item.value} ${item.currency} (${tr(PERIOD_EVIDENCE_KEYS[item.period] || 'periodOneTime')})`,
      quote: item.quote,
    }))),
    makeEvidenceGroup('evidenceEligibility', (parsed.eligibilityCues || []).map((item) => ({
      label: tr(ELIGIBILITY_EVIDENCE_KEYS[item.tag] || item.tag),
      quote: item.quote,
    }))),
  ];
  let groupCount = 0;
  for (const group of groups) {
    if (!group) continue;
    body.appendChild(group);
    groupCount += 1;
  }
  if (groupCount === 0) body.appendChild(make('p', null, tr('evidenceNone')));
  details.appendChild(body);
  return details;
}

function renderScholarship(result, updateStatus = true) {
  currentScholarshipResult = result;
  currentScholarshipErrors = null;
  clear(scholarshipResult);
  const title = make('h3', null, tr('scholarshipReportTitle', {
    status: translateStatus(result.status, getLang()),
  }));
  scholarshipResult.appendChild(title);

  const summary = make('div', 'dashboard-summary');
  const daysLeft = result.deadlineSummary?.daysLeft;
  const hasFiniteDaysLeft = typeof daysLeft === 'number' && Number.isFinite(daysLeft);
  const deadlineTone = !hasFiniteDaysLeft
    ? ''
    : daysLeft < 0 ? 'flag' : daysLeft <= 7 ? 'review' : '';
  const statusTone = result.status === 'no_flags_found'
    ? 'ok'
    : result.status === 'needs_review' || result.status === 'red_flags' ? 'flag' : '';
  const summaryItems = [
    { key: 'status', label: tr('statusLabel'), value: result.status, tone: statusTone },
    { key: 'deadline', label: tr('nextDeadlineLabel'), value: result.deadlineSummary?.nextDeadline || tr('notFound') },
    { key: 'days-left', label: tr('daysLeftLabel'), value: daysLeft ?? '—', tone: deadlineTone },
    {
      key: 'missing-context',
      label: tr('missingContextLabel'),
      value: result.missingFields.length
        ? result.missingFields.map((field) => translateDashboardText(field)).join(', ')
        : tr('noneLabel'),
    },
  ];
  for (const { key, label, value, tone } of summaryItems) {
    const item = make('div', `dashboard-summary-item${tone ? ` dashboard-summary-item--${tone}` : ''}`);
    item.dataset.scholarshipSummary = key;
    item.appendChild(make('strong', null, label));
    item.appendChild(make('span', null, value));
    summary.appendChild(item);
  }
  scholarshipResult.appendChild(summary);

  if (result.localSimulation) {
    const simulation = result.localSimulation;
    const box = make('section', 'dashboard-summary-item');
    box.appendChild(make('strong', null, tr('localSimulationTitle')));
    if (simulation.estimatedTotalPLN !== undefined && simulation.months !== undefined) {
      box.appendChild(makeRaw('span', null, tr('localSimulationSummary', {
        monthlyPLN: simulation.monthlyPLN,
        months: simulation.months,
        estimatedTotalPLN: simulation.estimatedTotalPLN,
      })));
    } else {
      const amounts = simulation.amountsPLN?.length
        ? simulation.amountsPLN
        : [{ value: simulation.amountPLN, period: simulation.sourcePeriod }];
      for (const amount of amounts) {
        const period = tr(PERIOD_EVIDENCE_KEYS[amount.period] || 'periodOneTime');
        const amountLabel = amount.isRange
          ? `${amount.minValue}–${amount.maxValue}`
          : amount.value;
        box.appendChild(makeRaw('span', 'dashboard-simulation-amount', tr('localSimulationAmount', {
          amountPLN: amountLabel,
          period,
        })));
      }
    }
    scholarshipResult.appendChild(box);
  }

  if (result.flags.length) {
    scholarshipResult.appendChild(make('h4', null, tr('flagsEvidence')));
    for (const flag of result.flags) {
      const item = make('article', `dashboard-flag dashboard-flag--${flag.severity}`);
      item.appendChild(make('strong', null, translateRuleId(flag.ruleId, getLang())));
      item.appendChild(make('p', null, flag.reason));
      if (flag.quote) item.appendChild(makeRaw('blockquote', null, `“${flag.quote}”`));
      scholarshipResult.appendChild(item);
    }
  } else {
    scholarshipResult.appendChild(make('p', null, tr('noTextualFlags')));
  }

  scholarshipResult.appendChild(renderScholarshipEvidence(result.parsed || {}));

  if (result.notes?.length) {
    const notes = make('ul');
    for (const note of result.notes) notes.appendChild(make('li', null, note));
    scholarshipResult.appendChild(notes);
  }
  const sourceLink = makeHttpsLink(result.sourceUrl, tr('openOfficialSource'));
  if (sourceLink) scholarshipResult.appendChild(sourceLink);

  scholarshipResult.hidden = false;
  if (updateStatus) {
    setStatus(scholarshipStatus, tr('evaluationComplete'), 'success');
  }
}

byId('scholarship-form').addEventListener('submit', (event) => {
  event.preventDefault();
  currentScholarshipResult = null;
  currentScholarshipErrors = null;
  scholarshipResult.hidden = true;
  try {
    const rawText = scholarshipText.value;
    if (!rawText.trim()) throw new Error(tr('pasteScholarshipFirst'));
    const todayDate = byId('scholarship-today').value;
    if (!todayDate) throw new Error(tr('chooseReferenceDate'));

    const context = { todayDate, educationStatus: byId('scholarship-education').value };
    const optionalNumber = (id, label) => {
      const raw = byId(id).value.trim();
      if (raw === '') return undefined;
      const value = Number(raw);
      if (!Number.isFinite(value) || value < 0) {
        throw new Error(tr('nonNegativeNumberError', { label }));
      }
      return value;
    };
    const ageYears = optionalNumber('scholarship-age', tr('ageShort'));
    const gpa = optionalNumber('scholarship-gpa', tr('gpaShort'));
    if (ageYears !== undefined) context.ageYears = ageYears;
    if (gpa !== undefined) context.gpa = gpa;
    const payoutPeriod = scholarshipPayoutPeriod.value;
    context.payoutPeriod = payoutPeriod;
    if (payoutPeriod === 'custom') {
      const rawMonthsCount = scholarshipCustomMonths.value.trim();
      const monthsCount = Number(rawMonthsCount);
      if (
        rawMonthsCount === ''
        || !Number.isFinite(monthsCount)
        || !Number.isInteger(monthsCount)
        || monthsCount <= 0
      ) {
        throw new Error(tr('scholarshipCustomMonthsError'));
      }
      context.monthsCount = monthsCount;
    }

    const result = evaluateScholarship({ rawText, context, ...scholarshipSource });
    if (!result.ok) {
      renderScholarshipErrors(result.errors);
      return;
    }
    renderScholarship(result);
  } catch (error) {
    scholarshipResult.hidden = true;
    setStatus(scholarshipStatus, error.message || tr('couldNotEvaluate'), 'error');
  }
});

byId('scholarship-clear').addEventListener('click', () => {
  byId('scholarship-form').reset();
  clearScholarshipSearch();
  scholarshipSource = { sourceMode: 'pasted', sourceUrl: null, fetchedAt: null };
  currentScholarshipResult = null;
  currentScholarshipErrors = null;
  byId('scholarship-today').value = localIsoDate();
  updatePayoutPeriodField();
  clear(scholarshipResult);
  scholarshipResult.hidden = true;
  setStatus(scholarshipStatus, '');
});

const gradbuddyForm = byId('gradbuddy-form');
const gradbuddyStatus = byId('gradbuddy-status');
const gradbuddyResult = byId('gradbuddy-result');
const collegePreset = byId('gb-college-preset');
const collegeCompareSection = byId('college-compare');
const collegeCompareContent = byId('college-compare-content');
const collegeCompareStatus = byId('college-compare-status');
const collegeSaveA = byId('college-save-a');
const collegeSaveB = byId('college-save-b');
const collegeClearCompare = byId('college-clear-compare');

const COLLEGE_SAMPLES = {
  economics: {
    preset: '174066',
    fields: {
      'gb-college': '174066',
      'gb-major': 'Economics',
      'gb-degree-type': 'bachelors',
      'gb-state': 'MN',
      'gb-family-income': '48000',
      'gb-parent-contribution': '2500',
    },
  },
  computerScience: {
    preset: '173045',
    fields: {
      'gb-college': '173045',
      'gb-major': 'Computer Science',
      'gb-degree-type': 'bachelors',
      'gb-state': 'MN',
      'gb-family-income': '60000',
      'gb-parent-contribution': '5000',
    },
  },
};

collegePreset.addEventListener('change', () => {
  if (collegePreset.value === 'custom') {
    byId('gb-college').focus();
    return;
  }
  byId('gb-college').value = collegePreset.value;
});
byId('gb-college').addEventListener('input', () => {
  collegePreset.value = 'custom';
});

document.querySelectorAll('[data-college-sample]').forEach((button) => {
  button.addEventListener('click', () => {
    const sample = COLLEGE_SAMPLES[button.dataset.collegeSample];
    if (!sample) return;
    collegePreset.value = sample.preset;
    for (const [id, value] of Object.entries(sample.fields)) {
      byId(id).value = value;
    }
    currentGradbuddyData = null;
    currentGradbuddyRequest = null;
    gradbuddyResult.hidden = true;
    updateCollegeVariantButtons();
    setStatus(gradbuddyStatus, tr('demoDataLoaded'));
    byId('gb-major').focus();
  });
});

const COLLEGE_DEGREE_KEYS = {
  bachelors: 'degreeBachelors',
  masters: 'degreeMasters',
  associate: 'degreeAssociate',
  doctorate: 'degreeDoctorate',
};

const COLLEGE_HOUSING_KEYS = {
  on_campus: 'housingOnCampus',
  off_campus: 'housingOffCampus',
  commuter: 'housingCommuter',
};

const COLLEGE_REASON_KEYS = {
  'over-budget': 'collegeOutcomeOverBudget',
  infeasible: 'collegeOutcomeNoPlan',
};

function collegeFirst(...values) {
  return values.find((value) => value !== undefined && value !== null && value !== '');
}

function collegeLocalizedValue(value, keys) {
  if (value === undefined || value === null || value === '') return null;
  const key = keys[String(value)];
  return key ? tr(key) : String(value);
}

function collegeMoney(value) {
  if (!Number.isFinite(value)) return null;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(value);
}

function collegeHasNoPlan(data) {
  return data.outcome?.kind === 'no-plan' || data.result?.success === false;
}

function collegeComparisonRows(variant) {
  const data = variant.data;
  const requestPerson = variant.request?.person || {};
  const context = data.context || {};
  const defaults = data.defaults || {};
  const person = data.person || {};
  const result = data.result || {};
  const outcome = data.outcome || {};
  const lowest = data.lowest_fixed_payment || {};
  const noPlan = collegeHasNoPlan(data);
  const degree = collegeLocalizedValue(
    collegeFirst(context.degree_type, person.degree_type, requestPerson.degree_type),
    COLLEGE_DEGREE_KEYS,
  );
  const borrowed = noPlan
    ? outcome.borrowed_if_funded?.borrowed
    : collegeFirst(result.total_borrowed, outcome.borrowed_if_funded?.borrowed);
  const monthlyPayment = noPlan
    ? collegeFirst(
      result.minimum_monthly_payment,
      data.minimum?.minimum_monthly_payment,
      data.headline?.monthly_payment,
      lowest.monthly_payment,
    )
    : collegeFirst(data.headline?.monthly_payment, result.minimum_monthly_payment);
  const minimumBudget = collegeFirst(
    result.minimum_feasible_budget,
    outcome.minimum_feasible_budget,
    data.minimum?.minimum_feasible_budget,
  );
  const totalRepayment = noPlan
    ? lowest.result?.total_cost
    : collegeFirst(lowest.result?.total_cost, result.total_cost);

  return [
    {
      labelKey: 'collegeNameLabel',
      value: collegeFirst(
        context.college_name,
        defaults.college?.name,
        requestPerson.college ? `ID ${requestPerson.college}` : null,
      ),
    },
    {
      labelKey: 'majorLabel',
      value: collegeFirst(context.major_family?.name, person.major, requestPerson.major),
    },
    { labelKey: 'degreeTypeLabel', value: degree },
    {
      labelKey: 'stateLabel',
      value: collegeFirst(context.state, person.state, requestPerson.state),
    },
    {
      labelKey: 'familyIncomeLabel',
      value: collegeMoney(collegeFirst(requestPerson.family_income, person.family_income)),
    },
    {
      labelKey: 'parentContributionLabel',
      value: collegeMoney(collegeFirst(requestPerson.parent_contribution, person.parent_contribution)),
    },
    {
      labelKey: 'collegeOutcomeLabel',
      value: noPlan
        ? tr(COLLEGE_REASON_KEYS[outcome.reason] || 'collegeOutcomeNoPlan')
        : tr('collegeOutcomePlan'),
    },
    { labelKey: 'collegeCompareBorrowedLabel', value: collegeMoney(borrowed) },
    { labelKey: 'collegeComparePaymentLabel', value: collegeMoney(monthlyPayment) },
    { labelKey: 'collegeMinimumBudgetLabel', value: collegeMoney(minimumBudget) },
    { labelKey: 'collegeTotalRepaymentLabel', value: collegeMoney(totalRepayment) },
    {
      labelKey: 'collegeCompareOfficialLink',
      value: data.link?.url,
      link: true,
    },
  ];
}

function updateCollegeVariantButtons() {
  const disabled = !currentGradbuddyData || !currentGradbuddyRequest;
  collegeSaveA.disabled = disabled;
  collegeSaveB.disabled = disabled;
}

function renderCollegeComparison() {
  clear(collegeCompareContent);
  const hasA = Boolean(collegeVariants.A);
  const hasB = Boolean(collegeVariants.B);
  collegeCompareSection.hidden = !hasA && !hasB;
  if (!hasA && !hasB) return;

  if (!hasA || !hasB) {
    collegeCompareContent.appendChild(make('p', null, tr('collegeCompareNeedBoth')));
    return;
  }

  const rowsA = collegeComparisonRows(collegeVariants.A);
  const rowsB = collegeComparisonRows(collegeVariants.B);
  const table = make('table', 'kv-table college-compare-table');
  table.appendChild(make('caption', 'sr-only', tr('collegeCompareTitle')));
  const thead = make('thead');
  const headerRow = make('tr');
  for (const [label, scope] of [
    [tr('collegeCompareMetric'), 'col'],
    [tr('collegeVariantA'), 'col'],
    [tr('collegeVariantB'), 'col'],
  ]) {
    const header = makeRaw('th', null, label);
    header.scope = scope;
    headerRow.appendChild(header);
  }
  thead.appendChild(headerRow);
  table.appendChild(thead);
  const tbody = make('tbody');
  rowsA.forEach((row, index) => {
    const tableRow = make('tr');
    const label = makeRaw('th', null, tr(row.labelKey));
    label.scope = 'row';
    tableRow.appendChild(label);
    for (const comparisonRow of [row, rowsB[index]]) {
      const cell = makeRaw('td');
      if (comparisonRow.link) {
        const link = makeHttpsLink(comparisonRow.value, tr('openUsCollegePlan'));
        cell.appendChild(link || makeRaw('span', null, tr('noSafeHttpsLink')));
      } else {
        cell.textContent = comparisonRow.value === undefined
          || comparisonRow.value === null
          || comparisonRow.value === ''
          ? '—'
          : String(comparisonRow.value);
      }
      tableRow.appendChild(cell);
    }
    tbody.appendChild(tableRow);
  });
  table.appendChild(tbody);
  const scroll = make('div', 'college-compare-scroll');
  scroll.appendChild(table);
  collegeCompareContent.appendChild(scroll);
  collegeCompareContent.appendChild(make('p', 'college-compare-note', tr('collegeCompareNote')));
}

function saveCollegeVariant(slot) {
  if (!currentGradbuddyData || !currentGradbuddyRequest) return;
  collegeVariants[slot] = {
    data: currentGradbuddyData,
    request: currentGradbuddyRequest,
  };
  renderCollegeComparison();
  setStatus(collegeCompareStatus, tr('collegeVariantSaved', { variant: slot }), 'success');
}

collegeSaveA.addEventListener('click', () => saveCollegeVariant('A'));
collegeSaveB.addEventListener('click', () => saveCollegeVariant('B'));
collegeClearCompare.addEventListener('click', () => {
  collegeVariants.A = null;
  collegeVariants.B = null;
  renderCollegeComparison();
  setStatus(collegeCompareStatus, '');
});

function invalidateCurrentGradbuddyResult() {
  if (!currentGradbuddyData && !currentGradbuddyRequest) return;
  currentGradbuddyData = null;
  currentGradbuddyRequest = null;
  gradbuddyResult.hidden = true;
  updateCollegeVariantButtons();
  setStatus(gradbuddyStatus, tr('collegeFormChanged'));
}

gradbuddyForm.addEventListener('input', invalidateCurrentGradbuddyResult);
gradbuddyForm.addEventListener('change', invalidateCurrentGradbuddyResult);

function appendCollegeDetailGroup(container, titleKey, rows) {
  const visibleRows = rows.filter(([, value]) => value !== undefined && value !== null && value !== '');
  if (!visibleRows.length) return;
  const section = make('section', 'college-detail-group');
  section.appendChild(makeRaw('h4', null, tr(titleKey)));
  const table = make('table', 'kv-table');
  for (const [label, value] of visibleRows) {
    const row = make('tr');
    // Labels are localized explicitly; values remain provider data.
    row.appendChild(makeRaw('th', null, label));
    row.appendChild(makeRaw('td', null, value));
    table.appendChild(row);
  }
  section.appendChild(table);
  container.appendChild(section);
}

function renderGradbuddyDetails(data) {
  const container = byId('gradbuddy-details-content');
  clear(container);
  const context = data.context || {};
  const defaults = data.defaults || {};
  const person = data.person || {};
  const costs = defaults.costs || {};
  const aid = defaults.aid || {};
  const salary = defaults.salary || {};
  const outcome = data.outcome || {};
  const result = data.result || {};
  const lowest = data.lowest_fixed_payment || {};
  const noPlan = outcome.kind === 'no-plan' || result.success === false;
  const formatUsd = (value) => Number.isFinite(value)
    ? new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 2,
    }).format(value)
    : null;
  const money = (value) => formatUsd(value);
  const degree = collegeLocalizedValue(
    collegeFirst(context.degree_type, person.degree_type),
    COLLEGE_DEGREE_KEYS,
  );
  const housing = collegeLocalizedValue(
    collegeFirst(context.housing, costs.housing),
    COLLEGE_HOUSING_KEYS,
  );
  const outcomeText = noPlan
    ? tr(COLLEGE_REASON_KEYS[outcome.reason] || 'collegeOutcomeNoPlan')
    : tr('collegeOutcomePlan');
  const borrowed = noPlan
    ? outcome.borrowed_if_funded?.borrowed
    : collegeFirst(result.total_borrowed, outcome.borrowed_if_funded?.borrowed);
  const monthlyPayment = noPlan
    ? collegeFirst(
      result.minimum_monthly_payment,
      data.minimum?.minimum_monthly_payment,
      data.headline?.monthly_payment,
      lowest.monthly_payment,
    )
    : collegeFirst(data.headline?.monthly_payment, result.minimum_monthly_payment);
  const minimumBudget = collegeFirst(
    result.minimum_feasible_budget,
    outcome.minimum_feasible_budget,
    data.minimum?.minimum_feasible_budget,
  );
  const salaryYear = collegeFirst(
    salary.basis?.projected_to_year,
    person.starting_income_source?.projected_to_year,
  );

  appendCollegeDetailGroup(container, 'collegeDetailsSchool', [
    [tr('collegeNameLabel'), collegeFirst(context.college_name, defaults.college?.name)],
    [tr('collegeIdLabel'), collegeFirst(context.college_id, defaults.college?.id)],
    [tr('majorLabel'), collegeFirst(context.major_family?.name, person.major)],
    [tr('degreeTypeLabel'), degree],
    [tr('stateLabel'), collegeFirst(context.state, person.state)],
    [tr('collegeHousingLabel'), housing],
  ]);
  appendCollegeDetailGroup(container, 'collegeDetailsCosts', [
    [tr('collegeTuitionLabel'), money(costs.tuition)],
    [tr('collegeRoomAndBoardLabel'), money(costs.room_and_board)],
    [tr('collegeOtherExpensesLabel'), money(costs.other_expenses)],
    [tr('collegeTotalCostLabel'), money(costs.total)],
    [tr('collegeYearsLabel'), costs.years],
  ]);
  appendCollegeDetailGroup(container, 'collegeDetailsFunding', [
    [tr('collegeGrantsLabel'), money(aid.grants)],
    [tr('collegeStartingIncomeLabel'), money(collegeFirst(
      salary.amount,
      person.starting_income,
      result.first_year_income,
    ))],
    [tr('collegeSalaryYearLabel'), salaryYear],
  ]);
  appendCollegeDetailGroup(container, 'collegeDetailsOutcome', [
    [tr('collegeOutcomeLabel'), outcomeText],
    [
      tr(noPlan ? 'collegeEstimatedNeedLabel' : 'collegeAmountBorrowedLabel'),
      money(borrowed),
    ],
    [tr(noPlan ? 'collegeMinimumPaymentLabel' : 'suggestedMonthlyPayment'), money(monthlyPayment)],
    [tr('collegeMinimumBudgetLabel'), money(minimumBudget)],
    [
      tr('collegeTotalRepaymentLabel'),
      money(noPlan ? lowest.result?.total_cost : collegeFirst(lowest.result?.total_cost, result.total_cost)),
    ],
  ]);
}

function renderGradbuddy(data) {
  currentGradbuddyData = data;
  const noPlan = data.outcome?.kind === 'no-plan' || data.result?.success === false;
  const linkContainer = byId('gradbuddy-link');
  clear(linkContainer);
  const link = makeHttpsLink(data.link?.url, tr('openUsCollegePlan'));
  if (link) linkContainer.appendChild(link);
  else linkContainer.appendChild(make('p', null, tr('noSafeHttpsLink')));

  const summary = byId('gradbuddy-summary');
  clear(summary);
  const explanation = data.explanation;
  const titleNode = byId('gradbuddy-title');
  const providerTitle = asText(explanation?.title, '');
  const isPolish = getLang() === 'pl';
  const localizedProviderText = (value) => {
    const text = asText(value, '');
    if (!text) return null;
    if (!isPolish) return text;
    const translated = translateDashboardText(text);
    // Do not leak an untranslated provider narrative into the Polish UI.
    // Structured values and the readable details below remain available.
    return translated === text ? null : translated;
  };
  // A provider title is data, not a static data-lang-text label. Removing the
  // old attribute prevents applyTranslations() from replacing it on a language
  // switch before renderGradbuddy() runs again.
  titleNode.removeAttribute('data-lang-text');
  titleNode.textContent = localizedProviderText(providerTitle)
    || tr(noPlan ? 'noMatchingPlan' : 'yourUsCollegePlanReady');
  const lead = localizedProviderText(explanation?.lead);
  if (lead) summary.appendChild(makeRaw('p', null, lead));
  else if (explanation?.lead) {
    summary.appendChild(make('p', null, tr(
      noPlan ? 'gradbuddyNoPlanExplanation' : 'gradbuddyPlanExplanation',
    )));
  }

  const formatUsd = (value) => new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(value);
  const summaryItems = [];
  const borrowed = noPlan
    ? data.outcome?.borrowed_if_funded?.borrowed
    : data.result?.total_borrowed;
  if (Number.isFinite(borrowed)) {
    summaryItems.push([
      tr(noPlan ? 'collegeEstimatedNeedLabel' : 'estimatedTotalBorrowed'),
      formatUsd(borrowed),
    ]);
  }
  const monthlyPayment = noPlan
    ? collegeFirst(
      data.result?.minimum_monthly_payment,
      data.minimum?.minimum_monthly_payment,
      data.headline?.monthly_payment,
      data.lowest_fixed_payment?.monthly_payment,
    )
    : collegeFirst(data.headline?.monthly_payment, data.result?.minimum_monthly_payment);
  if (Number.isFinite(monthlyPayment)) {
    summaryItems.push([
      tr(noPlan ? 'collegeMinimumPaymentLabel' : 'suggestedMonthlyPayment'),
      formatUsd(monthlyPayment),
    ]);
  }
  const minimumBudget = collegeFirst(
    data.result?.minimum_feasible_budget,
    data.outcome?.minimum_feasible_budget,
    data.minimum?.minimum_feasible_budget,
  );
  if (noPlan && Number.isFinite(minimumBudget)) {
    summaryItems.push([tr('collegeMinimumBudgetLabel'), formatUsd(minimumBudget)]);
  }
  for (const [label, value] of summaryItems) {
    const item = make('div', 'dashboard-summary-item');
    item.appendChild(makeRaw('strong', null, label));
    item.appendChild(makeRaw('span', null, value));
    summary.appendChild(item);
  }
  if (Array.isArray(explanation?.details) && explanation.details.length) {
    const details = make('ul');
    for (const detail of explanation.details) {
      const text = localizedProviderText(detail);
      if (text) details.appendChild(makeRaw('li', null, text));
    }
    if (isPolish && !details.childElementCount) {
      details.appendChild(make('li', null, tr(
        noPlan ? 'gradbuddyNoPlanExplanation' : 'gradbuddyPlanExplanation',
      )));
    }
    if (details.childElementCount) summary.appendChild(details);
  }
  if (!summary.childElementCount) {
    summary.appendChild(make('p', null, tr('reviewPlanOfficialLink')));
  }

  renderGradbuddyDetails(data);
  gradbuddyResult.hidden = false;
  updateCollegeVariantButtons();
}

gradbuddyForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const submit = gradbuddyForm.querySelector('button[type="submit"]');
  submit.disabled = true;
  currentGradbuddyData = null;
  currentGradbuddyRequest = null;
  gradbuddyResult.hidden = true;
  updateCollegeVariantButtons();
  setStatus(gradbuddyStatus, tr('contactingGradbuddy'));

  try {
    const numberField = (id, labelKey) => {
      const raw = byId(id).value.trim();
      const value = Number(raw);
      if (raw === '' || !Number.isFinite(value) || value < 0) {
        throw new Error(tr('nonNegativeNumberError', { label: tr(labelKey) }));
      }
      return value;
    };
    const person = {
      college: numberField('gb-college', 'collegeIdLabel'),
      major: byId('gb-major').value.trim(),
      degree_type: byId('gb-degree-type').value.trim(),
      state: byId('gb-state').value.trim().toUpperCase(),
      family_income: numberField('gb-family-income', 'familyIncomeLabel'),
      parent_contribution: numberField('gb-parent-contribution', 'parentContributionLabel'),
    };
    if (!Number.isInteger(person.college) || person.college <= 0) {
      throw new Error(tr('collegeIdPositiveError'));
    }
    if (!person.major || !person.degree_type) throw new Error(tr('majorDegreeRequired'));
    if (!/^[A-Z]{2}$/.test(person.state)) throw new Error(tr('stateCodeError'));

    const payload = { person };

    const response = await fetch('/api/gradbuddy-plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await readJson(response);
    if (!response.ok || !data?.ok) {
      const fallback = tr('gradbuddyRequestError', { status: response.status });
      throw new Error(asText(data?.error, fallback));
    }
    currentGradbuddyRequest = payload;
    renderGradbuddy(data);
    const noPlan = data.outcome?.kind === 'no-plan' || data.result?.success === false;
    setStatus(
      gradbuddyStatus,
      tr(noPlan ? 'collegeNoPlanReady' : 'collegePlanReady'),
      'success',
    );
  } catch (error) {
    currentGradbuddyData = null;
    currentGradbuddyRequest = null;
    gradbuddyResult.hidden = true;
    updateCollegeVariantButtons();
    setStatus(gradbuddyStatus, error.message || tr('couldNotFetchGradbuddy'), 'error');
  } finally {
    submit.disabled = false;
  }
});

setupWebSearch({
  formId: 'offer-search-form',
  queryId: 'offer-search-query',
  statusId: 'offer-search-status',
  resultsId: 'offer-search-results',
  searchMode: 'job',
  sourceModule: 'offer',
  textFieldId: 'rawText',
  onLoad: (result, data) => loadOfferText(data.rawText, {
    sourceMode: 'live',
    sourceUrl: data.sourceUrl || result.url,
    fetchedAt: data.fetchedAt || null,
  }),
  loadedMessage: tr('textLoadedOffers'),
});

const scholarshipSearch = setupWebSearch({
  formId: 'scholarship-search-form',
  queryId: 'scholarship-search-query',
  statusId: 'scholarship-search-status',
  resultsId: 'scholarship-search-results',
  searchMode: 'scholarship',
  sourceModule: 'scholarships',
  textFieldId: 'scholarship-text',
  onLoad: (result, data) => loadScholarshipText(data.rawText, {
    sourceMode: 'live',
    sourceUrl: data.sourceUrl || result.url,
    fetchedAt: data.fetchedAt || null,
  }),
  loadedMessage: tr('addContextEvaluate'),
});
clearScholarshipSearch = scholarshipSearch?.clear || (() => {});
byId('scholarship-search-clear')?.addEventListener('click', clearScholarshipSearch);

document.addEventListener('termslint:language', () => {
  if (currentScholarshipResult) {
    renderScholarship(currentScholarshipResult, false);
  } else if (currentScholarshipErrors) {
    renderScholarshipErrors(currentScholarshipErrors, false);
  }
  if (currentGradbuddyData) renderGradbuddy(currentGradbuddyData);
  renderCollegeComparison();
  updateCollegeVariantButtons();

  // Reuse the original message so a second language switch remains lossless.
  for (const status of document.querySelectorAll('.dashboard-status')) {
    const state = statusStates.get(status);
    if (state) setStatus(status, state.message, state.kind);
  }
});

byId('scholarship-today').value = localIsoDate();
initSourcePickers();
activateModule('offer');