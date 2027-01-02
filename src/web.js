// Small, dependency-free helpers for the optional web-input fallback.
// These functions only parse data returned by a provider; they never execute
// provider-supplied markup or scripts.

// Public responses are capped at 30 results. Keep a larger candidate set so
// filtering and deduplication do not hide relevant results later in a page.
export const SEARCH_RESULT_LIMIT = 30;
export const SEARCH_CANDIDATE_LIMIT = SEARCH_RESULT_LIMIT * 2;

const NAMED_ENTITIES = {
  amp: '&',
  apos: "'",
  gt: '>',
  lt: '<',
  nbsp: ' ',
  quot: '"',
};

export function decodeEntities(value) {
  return String(value ?? '').replace(
    /&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,
    (match, entity) => {
      if (entity[0] === '#') {
        const hexadecimal = entity[1]?.toLowerCase() === 'x';
        const number = Number.parseInt(entity.slice(hexadecimal ? 2 : 1), hexadecimal ? 16 : 10);
        if (!Number.isFinite(number) || number < 0 || number > 0x10ffff) return match;
        try {
          return String.fromCodePoint(number);
        } catch {
          return match;
        }
      }
      return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
    },
  );
}

// Convert a public HTML document to plain text without adding a browser or an
// npm dependency. The result is deliberately simple: TermsLint needs the offer
// wording, not the page's presentation or links.
export function htmlToText(html) {
  let text = String(html ?? '')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|template|svg)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<br\s*\/?\s*>/gi, '\n')
    .replace(/<\/(?:p|div|li|h[1-6]|tr|section|article|header|footer|main|ul|ol|table|blockquote)\s*>/gi, '\n')
    .replace(/<li\b[^>]*>/gi, '\n• ')
    .replace(/<[^>]*>/g, ' ');

  text = decodeEntities(text)
    .replace(/\u00a0/g, ' ')
    .replace(/[\t\f\v ]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return text;
}

const RELATED_LISTING_HEADINGS = new Set([
  'więcej od tego ogłoszeniodawcy',
  'podobne ogłoszenia',
  'podobne oferty',
  'podobne oferty pracy',
  'sprawdź podobne oferty',
  'inne oferty tego pracodawcy',
  'więcej ofert pracy',
  'polecane oferty',
  'similar jobs',
  'more jobs like this',
]);

function isRelatedListingHeading(line) {
  const normalized = line
    .trim()
    .replace(/^#{1,6}\s+/, '')
    .replace(/\s+#+$/, '')
    .trim()
    .replace(/^\*\*(.*?)\*\*$/, '$1')
    .trim()
    .replace(/:$/, '')
    .toLocaleLowerCase('pl');
  return RELATED_LISTING_HEADINGS.has(normalized);
}

// Related listings on marketplaces often contain different salaries and contract
// types. Remove only a complete heading at the start of a line; never cut a
// sentence that merely mentions one of these phrases. The caller decides whether
// this live-text cleanup is appropriate (for example, not for pasted text).
export function trimRelatedListings(rawText) {
  if (typeof rawText !== 'string') return { text: '', trimmed: false };
  const lines = rawText.split('\n');
  const headingIndex = lines.findIndex(isRelatedListingHeading);
  if (headingIndex <= 0) return { text: rawText, trimmed: false };

  const text = lines.slice(0, headingIndex).join('\n').trimEnd();
  if (!text) return { text: rawText, trimmed: false };
  return { text, trimmed: true };
}

function safeTargetUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if ((parsed.protocol === 'http:' || parsed.protocol === 'https:')
      && !parsed.username && !parsed.password) return rawUrl;
  } catch {
    // Keep relative provider links for the server's normal URL validation.
    if (rawUrl && !rawUrl.includes(':')) return rawUrl;
  }
  return '';
}

function duckDuckGoTarget(rawHref) {
  const href = decodeEntities(rawHref).trim();
  if (!href) return '';
  try {
    const parsed = new URL(href, 'https://duckduckgo.com');
    const isRedirect = /(^|\.)duckduckgo\.com$/i.test(parsed.hostname)
      && parsed.pathname.startsWith('/l/');
    const target = isRedirect ? parsed.searchParams.get('uddg') : href;
    return target ? safeTargetUrl(target) : '';
  } catch {
    return '';
  }
}

function htmlAttribute(attributes, name) {
  const match = attributes.match(new RegExp(`\\b${name}\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))`, 'i'));
  return match ? decodeEntities(match[1] ?? match[2] ?? match[3] ?? '') : '';
}

function isDuckDuckGoAdUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (!/(^|\.)duckduckgo\.com$/i.test(parsed.hostname)) return false;
    return parsed.pathname === '/y.js'
      || parsed.pathname === '/r.js'
      || parsed.pathname.startsWith('/l/')
      || ['ad_domain', 'ad_provider', 'ad_type'].some((name) => parsed.searchParams.has(name));
  } catch {
    return false;
  }
}

export function isProviderChallenge(html) {
  const text = htmlToText(html);
  return /(?:\bcaptcha\b|\bchallenge\b|\banomaly\b|verify your browser|sprawdź, czy nie jesteś robotem|just a moment)/i.test(text)
    || /<(?:div|section|form|iframe)\b[^>]*\b(?:class|id)\s*=\s*["'][^"']*(?:captcha|challenge)[^"']*["']/i.test(html);
}

// DuckDuckGo's HTML result page is used only as a no-key fallback. Pair title
// and snippet anchors by their result order and unwrap its uddg redirect links.
export function parseDuckDuckGoResults(html, limit = SEARCH_RESULT_LIMIT) {
  if (typeof html !== 'string' || !/<html\b/i.test(html)) return null;
  if (isProviderChallenge(html)) return null;

  const titles = [];
  for (const match of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)) {
    const classes = htmlAttribute(match[1], 'class');
    if (/(?:^|\s)result__a(?:\s|$)/.test(classes)) {
      titles.push({
        title: htmlToText(match[2]),
        url: duckDuckGoTarget(htmlAttribute(match[1], 'href')),
        start: match.index,
        end: match.index + match[0].length,
      });
    }
  }
  if (titles.length === 0) {
    return /result__a|No results|Bra[kk] wynik/i.test(html) ? [] : null;
  }

  const seenUrls = new Set();
  const results = [];
  for (let index = 0; index < titles.length && results.length < limit; index += 1) {
    const item = titles[index];
    // DuckDuckGo marks sponsored cards with the same result__a class as
    // organic results. Their redirects point back to y.js/r.js or contain ad
    // parameters; they are not web offers and must not consume the 30 slots.
    if (!item.url || isDuckDuckGoAdUrl(item.url) || seenUrls.has(item.url)) continue;
    seenUrls.add(item.url);

    // Associate a snippet only with the result that precedes it. A missing
    // snippet or a skipped ad must not shift text onto another result.
    const nextTitle = titles[index + 1];
    const segment = html.slice(item.end, nextTitle ? nextTitle.start : html.length);
    let description = '';
    for (const snippet of segment.matchAll(/<(a|div)\b([^>]*result__snippet[^>]*)>([\s\S]*?)<\/\1\s*>/gi)) {
      const classes = htmlAttribute(snippet[2], 'class');
      if (/(?:^|\s)result__snippet(?:\s|$)/.test(classes)) {
        description = htmlToText(snippet[3]).trim();
        break;
      }
    }
    results.push({
      title: item.title || item.url,
      url: item.url,
      description,
    });
  }
  return results;
}

const DUCKDUCKGO_NEXT_FIELDS = new Set([
  'q', 's', 'nextParams', 'v', 'o', 'dc', 'api', 'vqd', 'kl', 'df', 'b',
]);

// The no-JS DDG page supplies a Next form instead of an ordinary page link.
// Keep only the documented continuation fields; provider markup is data, never
// executable content. The form's vqd and offset are required for page two.
export function parseDuckDuckGoNextPage(html) {
  if (typeof html !== 'string' || !/<html\b/i.test(html)) return null;
  const forms = [...html.matchAll(/<form\b[^>]*>([\s\S]*?)<\/form>/gi)];
  for (let index = forms.length - 1; index >= 0; index -= 1) {
    const fields = {};
    for (const input of forms[index][1].matchAll(/<input\b([^>]*)>/gi)) {
      const name = htmlAttribute(input[1], 'name');
      if (!DUCKDUCKGO_NEXT_FIELDS.has(name)) continue;
      const type = htmlAttribute(input[1], 'type').toLowerCase();
      if (type && type !== 'hidden' && type !== 'text') continue;
      fields[name] = htmlAttribute(input[1], 'value');
    }
    if (fields.q && fields.s && fields.vqd) return fields;
  }
  return null;
}

function testElementText(html, testId) {
  const match = html.match(new RegExp(
    `<([a-z][\\w-]*)\\b[^>]*\\bdata-test\\s*=\\s*["']${testId}["'][^>]*>([\\s\\S]*?)<\\/\\1\\s*>`,
    'i',
  ));
  return match ? htmlToText(match[2]).trim() : '';
}

// Pracuj.pl exposes public offer cards with stable data-test attributes. Parse
// only those cards; never treat a general search result or company profile as
// a job offer. The parser returns data only and never executes page markup.
export function parsePracujJobOffers(html, limit = SEARCH_RESULT_LIMIT) {
  if (typeof html !== 'string' || !/<html\b/i.test(html)) return null;
  if (isProviderChallenge(html)) return null;
  const hasOfferSection = /data-test\s*=\s*["'](?:section-offers|default-offer|positioned-offer)["']/i.test(html);
  if (!hasOfferSection) {
    return /no results|brak wynik|nie znaleziono/i.test(html) ? [] : null;
  }

  const titlePattern = /<a\b([^>]*\bdata-test\s*=\s*["']link-offer-title["'][^>]*)>([\s\S]*?)<\/a\s*>/gi;
  const matches = [...html.matchAll(titlePattern)];
  const results = [];
  const seenUrls = new Set();

  for (let index = 0; index < matches.length && results.length < limit; index += 1) {
    const match = matches[index];
    const title = htmlToText(match[2]).trim();
    const rawUrl = htmlAttribute(match[1], 'href');
    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch {
      continue;
    }
    if (
      parsed.protocol !== 'https:'
      || parsed.username
      || parsed.password
      || !['www.pracuj.pl', 'pracuj.pl'].includes(parsed.hostname)
      || !parsed.pathname.startsWith('/praca/')
      || !parsed.pathname.includes(',oferta,')
    ) continue;

    // Search/session parameters are not needed to open an offer and can contain
    // tracking data. Keep a stable, clean public offer URL instead.
    parsed.search = '';
    parsed.hash = '';
    const url = parsed.href;
    if (seenUrls.has(url)) continue;
    seenUrls.add(url);

    const tileEnd = matches[index + 1]?.index ?? Math.min(html.length, match.index + 50_000);
    const tile = html.slice(match.index, tileEnd);
    const company = testElementText(tile, 'text-company-name');
    const region = testElementText(tile, 'text-region');
    const salary = testElementText(tile, 'offer-salary');
    const details = [];
    for (const detail of tile.matchAll(/<li\b[^>]*\bdata-test\s*=\s*["']offer-additional-info-\d+["'][^>]*>([\s\S]*?)<\/li\s*>/gi)) {
      const text = htmlToText(detail[1]).trim();
      if (text) details.push(text);
    }
    const description = [company, region, salary, ...details.slice(0, 4)]
      .filter(Boolean)
      .join(' · ');
    results.push({ title: title || url, url, description });
  }
  return results;
}

const ARTICLE_SIGNAL = /poradnik|blog|article|artykul|artykuł|guide|przewodnik|informacje|news|kalkulator|jak napisac|jak napisać|cv|wzór|wiki|youtube|facebook|instagram/i;
const INFORMATION_SIGNAL = /\bzus\b|\bpit\b|netto|na r[eę]k[eę]|jak wygl[aą]da|ile na r[eę]k[eę]/i;
const MINIMUM_WAGE_ARTICLE = /minimalne[\s-]+wynagrodzenie|minimalna[\s-]+stawka[\s-]+godzinowa/i;
const JOB_LISTING_URL = /pracuj\.pl\/praca|rocketjobs\.pl|olx\.pl\/d\/oferta\/praca|pl\.jooble\.org|gowork\.pl|nofluffjobs\.com\/.*\/job|justjoin\.it\/job-offer/i;
const JOB_LISTING_PATH = /\/(?:oferta|oferty|praca|jobs?|vacanc(?:y|ies))(?:\/|$)/i;
const JOB_LISTING_TEXT = /oferta pracy|ofert pracy|job offer|vacancy|umowa zlecenie|umowa o pracę|wynagrodzenie|aplikuj|brutto/i;
const SCHOLARSHIP_TEXT = /stypend|scholarship|regulations|regulamin|wniosek|application|\.pdf(?:\?|$)|\/aktualnosci\//i;
const SCHOLARSHIP_DOCUMENT_URL = /\.pdf(?:$|[?#])|\/aktualnosci\//i;
const SEARCH_LIST_TITLE = /aktualne oferty(?:\s+pracy)?|ofert(?:y)?\s+pracy|lista ofert|lista wyników|wyniki wyszukiwania|current job openings?|latest job openings?|job search results?|search results?\s+for|job openings?\s+(?:in|for)|jobs?\s+in\s+[a-z]|job offers?\s+(?:in|for)|znajd(?:ź|z)\s+prac(?:e|ę)|znajd(?:ź|z)\s+ofert(?:y)?/i;
const SEARCH_LIST_TEXT = /(?:\b\d[\d\s.,]*\s*(?:aktualnych\s+|dost[eę]pnych\s+)?ofert(?:y)?\s+pracy\b)|(?:\b(?:strona zbiorcza|wiele ofert|wiele ogłoszeń|lista ofert)\b)/i;
const SEARCH_LIST_CATEGORY_PATH = /\/(?:kategoria|kategoria-pracy|category|oferty-pracy)(?:\/|$)/i;
const SEARCH_LIST_PATH = /\/(?:jobs?|vacancies|praca|oferty)(?:-miasto)?(?:\/|$)|\/praca-(?:raz-w-tygodniu|job-offers)(?:\/|$)/i;
// A location can contain a salary such as 16.000-20.000. Only a numeric
// path segment at the end, or an explicit offer marker, is a concrete ID.
const CONCRETE_OFFER_ID = /(?:oferta,|cid\d+|(?:^|\/)(?:vacancy-|job-)(?!search\b|offers?\b|list\b|results?\b)[a-z0-9-]*\d|\/id[a-z0-9]*\d|\/\d{3,}$)/i;
const CONCRETE_OFFER_QUERY = /[?&](?:jk|offerId|offer_id|id)=[a-z0-9-]+/i;
const SEARCH_RESULT_CATEGORY_ORDER = {
  likely_listing: 0,
  search_list: 1,
  article_or_info: 2,
};

function hasConcreteOfferId(url) {
  try {
    const parsed = new URL(url);
    return CONCRETE_OFFER_ID.test(parsed.pathname) || CONCRETE_OFFER_QUERY.test(parsed.search);
  } catch {
    return CONCRETE_OFFER_ID.test(url);
  }
}

function isJoobleUrl(url) {
  try {
    return /(^|\.)jooble\.(?:org|pl|com)$/i.test(new URL(url).hostname);
  } catch {
    return false;
  }
}

function isSearchListUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return /\/(?:jobs?|praca)(?:\/)?\?/i.test(url);
  }
  if (hasConcreteOfferId(url)) return false;
  const path = parsed.pathname.toLowerCase();
  const host = parsed.hostname.toLowerCase();
  const segments = path.split('/').filter(Boolean);
  const root = segments[0] || '';
  if (root === 'job' && segments.length === 1 && !parsed.search) return false;
  if (SEARCH_LIST_CATEGORY_PATH.test(path) || SEARCH_LIST_PATH.test(path)) return true;
  if (/(^|\.)oferty\.praca\.gov\.pl$/.test(host)) return true;
  if (/(^|\.)praca\.gov\.pl$/.test(host) && /\/oferta-pracy(?:\/|$)/.test(path)) return true;
  if (host === 'infopraca.pl' && path === '/') return true;
  if (/(^|\.)randstad\.pl$/.test(host) && /\/znajdz-prace\//.test(path)) return true;
  if (/(^|\.)manpower\.pl$/.test(host)
    && /\/(?:praca|oferty|jobs?|znajd.*prac)(?:[\/\-?_-]|$)/i.test(path)) return true;
  if (/(^|\.)indeed\.com$/.test(host) && /\/(?:praca|l-|jobs?)/i.test(path)) return true;
  if (['job', 'jobs', 'praca', 'oferty'].includes(root)) {
    if (segments.length === 1) return root !== 'job' || Boolean(parsed.search);
    return true;
  }
  return false;
}

function isSearchListResult(item) {
  const title = typeof item.title === 'string' ? item.title : '';
  const description = typeof item.description === 'string' ? item.description : '';
  const url = typeof item.url === 'string' ? item.url : '';
  if (hasConcreteOfferId(url)) return false;
  return isJoobleUrl(url)
    || SEARCH_LIST_TITLE.test(title)
    || SEARCH_LIST_TEXT.test(`${title} ${description}`)
    || isSearchListUrl(url);
}

export function buildJobSearchQuery(query) {
  // Keep the fallback query short. Long negative-keyword queries can trigger
  // provider challenges and are unnecessary for the listing classification.
  return `${String(query).trim()} oferta pracy`.trim();
}

const SEARCH_STOP_WORDS = new Set([
  'a', 'an', 'and', 'as', 'at', 'by', 'dla', 'do', 'i', 'in', 'is', 'it',
  'na', 'of', 'on', 'or', 'o', 'praca', 'pracy', 'oferta', 'oferty',
  'offer', 'offers', 'job', 'jobs', 'the', 'to', 'w', 'z', 'ze',
  'pilne', 'pilna', 'pilny', 'pilnych', '2026', '2027',
]);

function normalizeSearchText(value) {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l');
}

function searchQueryTokens(query) {
  return [...new Set(
    (normalizeSearchText(query).match(/[a-z0-9]+/g) || [])
      .filter((term) => term.length > 1),
  )];
}

function searchQueryTerms(query) {
  return searchQueryTokens(query).filter((term) => !SEARCH_STOP_WORDS.has(term));
}

export function buildPracujSearchQuery(query) {
  return searchQueryTerms(query).join(' ');
}

// Pracuj can return a loosely related card for a multi-term query. Generic job
// words, urgent markers, and search years are not required in the card text.
// Keep a card when its title matches a query term, or when every remaining term
// occurs in the title, description, or URL. A genuinely single-term query keeps
// the provider's broader recall.
export function isSearchResultRelevant(query, item) {
  const tokens = searchQueryTokens(query);
  const terms = searchQueryTerms(query);
  if (terms.length === 0 || tokens.length < 2) return true;
  const title = normalizeSearchText(item?.title);
  const text = normalizeSearchText(
    `${item?.title || ''} ${item?.description || ''} ${item?.url || ''}`,
  );
  return terms.some((term) => title.includes(term))
    || terms.every((term) => text.includes(term));
}

export function filterRelevantSearchResults(items, query) {
  const results = Array.isArray(items) ? items : [];
  return results.filter((item) => isSearchResultRelevant(query, item));
}

// This is deliberately a deterministic heuristic, not a claim that a page is
// an offer. It only orders results and labels them for the user to verify.
export function classifySearchResults(items, mode = 'job') {
  const scholarship = mode === 'scholarship';
  const results = Array.isArray(items) ? items : [];
  return results
    .map((item, index) => {
      const url = typeof item.url === 'string' ? item.url : '';
      const text = `${item.title || ''} ${item.description || ''} ${url}`;
      const titleAndUrl = `${item.title || ''} ${url}`;
      const minimumWageArticle = !scholarship && !hasConcreteOfferId(url)
        && MINIMUM_WAGE_ARTICLE.test(titleAndUrl);
      const article = minimumWageArticle || ARTICLE_SIGNAL.test(text) || INFORMATION_SIGNAL.test(titleAndUrl);
      const scholarshipDocument = scholarship && SCHOLARSHIP_DOCUMENT_URL.test(url);
      const likelyListing = scholarship
        ? scholarshipDocument || (SCHOLARSHIP_TEXT.test(text) && !article)
        : !minimumWageArticle && (JOB_LISTING_URL.test(url) || JOB_LISTING_PATH.test(url) || (JOB_LISTING_TEXT.test(text) && !article));
      const searchList = !scholarship && !minimumWageArticle && isSearchListResult(item);
      const category = minimumWageArticle
        ? 'article_or_info'
        : searchList
          ? 'search_list'
          : likelyListing ? 'likely_listing' : 'article_or_info';
      return { item, index, category };
    })
    .sort((a, b) => {
      if (a.category !== b.category) {
        return SEARCH_RESULT_CATEGORY_ORDER[a.category] - SEARCH_RESULT_CATEGORY_ORDER[b.category];
      }
      return a.index - b.index;
    })
    .map(({ item, category }) => ({ ...item, category }));
}

export function filterSearchResults(items, { hideArticlesOrInfo = false } = {}) {
  const results = Array.isArray(items) ? items : [];
  if (!hideArticlesOrInfo) return [...results];
  return results.filter((item) => item?.category !== 'article_or_info');
}