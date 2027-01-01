import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import dns from 'node:dns/promises';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import { createRateLimiter, getClientKey } from './src/rateLimit.js';
import {
  htmlToText,
  parseDuckDuckGoResults,
  parseDuckDuckGoNextPage,
  parsePracujJobOffers,
  isProviderChallenge,
  buildJobSearchQuery,
  buildPracujSearchQuery,
  classifySearchResults,
  filterRelevantSearchResults,
  SEARCH_RESULT_LIMIT,
  SEARCH_CANDIDATE_LIMIT,
} from './src/web.js';

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));
const MAX_BODY_BYTES = 16 * 1024;
const MAX_MARKDOWN_BYTES = 1_000_000;
const FETCH_TIMEOUT_MS = 15_000;
const DNS_TIMEOUT_MS = 5_000;
const GRADBUDDY_PLAN_URL = 'https://plan.gradbuddy.io/v1/plan';
const MAX_GRADBUDDY_RESPONSE_BYTES = 1_000_000;
const FIRECRAWL_SEARCH_URL = 'https://api.firecrawl.dev/v2/search';
const FIRECRAWL_SCRAPE_URL = 'https://api.firecrawl.dev/v2/scrape';
const PUBLIC_SEARCH_URL = 'https://html.duckduckgo.com/html/';
const DDG_READER_TARGET_URL = 'http://html.duckduckgo.com/html/';
const JINA_READER_URL = 'https://r.jina.ai/';
const MAX_DDG_PAGES = 6;
const SEARCH_PROVIDER_RETRY_DELAY_MS = 1_000;
const PRACUJ_SEARCH_BASE_URL = 'https://www.pracuj.pl/praca/';
const SEARCH_QUERY_MAX_CHARS = 500;
const PRACUJ_OFFERS_CANDIDATE_LIMIT = SEARCH_CANDIDATE_LIMIT;
const PRACUJ_OFFERS_RESULT_LIMIT = SEARCH_RESULT_LIMIT;
const MAX_SEARCH_RESPONSE_BYTES = 250_000;
const MAX_JOB_SEARCH_RESPONSE_BYTES = 1_000_000;
const MAX_FIRECRAWL_PAYLOAD_BYTES = MAX_MARKDOWN_BYTES * 2;
const MAX_DIRECT_FETCH_REDIRECTS = 3;
const RATE_LIMITED_API_PATHS = new Set([
  '/api/gradbuddy-plan',
  '/api/search-web',
  '/api/fetch-url',
]);

const BLOCKED_LOGIN_HOSTS = ['facebook.com', 'fb.com', 'instagram.com', 'linkedin.com'];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.txt': 'text/plain; charset=utf-8',
};

// Literal private/special-purpose addresses are blocked before any external
// request. DNS results are checked as well in the fetch endpoint. Separate
// lists avoid Node's cross-family BlockList edge cases for IPv4-mapped IPv6.
const PRIVATE_IPV4_NETWORKS = new net.BlockList();
for (const [network, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
]) {
  PRIVATE_IPV4_NETWORKS.addSubnet(network, prefix, 'ipv4');
}

const PRIVATE_IPV6_NETWORKS = new net.BlockList();
for (const [network, prefix] of [
  ['::', 128],
  ['::1', 128],
  ['::ffff:0:0', 96],
  ['64:ff9b::', 96],
  ['64:ff9b:1::', 48],
  ['100::', 64],
  ['2001::', 23],
  ['2001:db8::', 32],
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8],
]) {
  PRIVATE_IPV6_NETWORKS.addSubnet(network, prefix, 'ipv6');
}

function normalizeHostname(hostname) {
  return hostname
    .toLowerCase()
    .replace(/^\[|\]$/g, '')
    .replace(/\.$/, '');
}

function isPrivateHost(hostname) {
  if (typeof hostname !== 'string' || hostname.trim() === '') return true;
  const host = normalizeHostname(hostname);
  // Block IPv4-mapped/compatible IPv6 forms and zone-qualified addresses.
  if (host.startsWith('::') || host.includes('%')) return true;
  if (
    host === 'localhost'
    || host.endsWith('.localhost')
    || host.endsWith('.local')
    || host.endsWith('.internal')
    || host === '0.0.0.0'
  ) {
    return true;
  }

  const family = net.isIP(host);
  if (family === 4) return PRIVATE_IPV4_NETWORKS.check(host, 'ipv4');
  if (family === 6) return PRIVATE_IPV6_NETWORKS.check(host, 'ipv6');
  return false;
}

function isBlockedLoginHost(hostname) {
  const host = normalizeHostname(hostname);
  return BLOCKED_LOGIN_HOSTS.some((blocked) => host === blocked || host.endsWith(`.${blocked}`));
}

export function validatePublicUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.trim() === '') {
    return { ok: false, error: 'URL is required.' };
  }

  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, error: 'Invalid URL format.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only http:// and https:// URLs are allowed.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'URLs containing credentials are not allowed.' };
  }

  const hostname = normalizeHostname(parsed.hostname);
  if (isPrivateHost(hostname)) {
    return { ok: false, error: 'Private or local addresses are not allowed.' };
  }
  if (isBlockedLoginHost(hostname)) {
    return {
      ok: false,
      error: 'Login-walled sites are not fetched automatically. Please paste the offer text manually.',
    };
  }

  return { ok: true, url: parsed.toString() };
}

export function validateSearchQuery(rawQuery) {
  if (typeof rawQuery !== 'string' || rawQuery.trim() === '') {
    return { ok: false, error: 'Search query is required.' };
  }
  const query = rawQuery.trim();
  if (query.length > SEARCH_QUERY_MAX_CHARS) {
    return {
      ok: false,
      error: `Search query must be at most ${SEARCH_QUERY_MAX_CHARS} characters.`,
    };
  }
  return { ok: true, query };
}

export async function assertPublicUrlResolvesPublic(
  rawUrl,
  lookupImpl = dns.lookup,
  timeoutMs = DNS_TIMEOUT_MS,
) {
  const check = validatePublicUrl(rawUrl);
  if (!check.ok) return check;

  const hostname = normalizeHostname(new URL(check.url).hostname);
  if (net.isIP(hostname)) return isPrivateHost(hostname) ? { ok: false, error: 'Private or local addresses are not allowed.' } : check;

  let addresses;
  let timer;
  try {
    const lookup = Promise.resolve().then(() => lookupImpl(hostname, { all: true, verbatim: true }));
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('DNS_TIMEOUT')), timeoutMs);
    });
    addresses = await Promise.race([lookup, timeout]);
  } catch {
    return { ok: false, error: 'The public hostname could not be resolved.' };
  } finally {
    clearTimeout(timer);
  }

  const entries = Array.isArray(addresses) ? addresses : [addresses];
  const invalidAddress = entries.some((entry) => {
    const address = typeof entry === 'string' ? entry : entry?.address;
    return net.isIP(address) === 0 || isPrivateHost(address);
  });
  if (entries.length === 0 || invalidAddress) {
    return { ok: false, error: 'Private or local addresses are not allowed.' };
  }

  return check;
}

export function loadLocalEnv(envPath = path.join(ROOT_DIR, '.env')) {
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
    if (key && process.env[key] === undefined) process.env[key] = val;
  }
}

function sendJson(res, statusCode, payload, headers = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...headers,
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    let settled = false;
    const chunks = [];

    const fail = (error) => {
      if (settled) return;
      settled = true;
      reject(error);
      req.resume();
    };

    const contentLength = Number(req.headers['content-length']);
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      fail(new Error('PAYLOAD_TOO_LARGE'));
      return;
    }

    req.on('data', (chunk) => {
      if (settled) return;
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        fail(new Error('PAYLOAD_TOO_LARGE'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', (error) => fail(error));
  });
}

function resolveDefaultAppPath() {
  if (fs.existsSync(path.join(ROOT_DIR, 'public', 'index.html'))) return '/public/index.html';
  if (fs.existsSync(path.join(ROOT_DIR, 'public', 'crossing-plus-app.html'))) {
    return '/public/crossing-plus-app.html';
  }
  return '/public/index.html';
}

function isWithinDirectory(directory, candidate) {
  return candidate === directory || candidate.startsWith(`${directory}${path.sep}`);
}

async function serveStatic(reqPath, res) {
  if (reqPath === '/') {
    res.writeHead(302, { Location: resolveDefaultAppPath() });
    res.end();
    return;
  }

  let decoded;
  try {
    decoded = decodeURIComponent(reqPath);
  } catch {
    sendJson(res, 400, { ok: false, error: 'Invalid URL encoding.' });
    return;
  }

  const normalized = path.posix.normalize(decoded);
  const match = normalized.match(/^\/(public|src|rules)\/(.+)$/);
  if (!match) {
    sendJson(res, 404, { ok: false, error: 'Not found' });
    return;
  }

  const allowedDirectory = path.resolve(ROOT_DIR, match[1]);
  const fullPath = path.resolve(ROOT_DIR, `.${normalized}`);
  if (!isWithinDirectory(allowedDirectory, fullPath)) {
    sendJson(res, 403, { ok: false, error: 'Forbidden' });
    return;
  }

  try {
    // realpath also prevents a symlink inside an allowed directory from
    // exposing a file outside that directory.
    const realDirectory = await fs.promises.realpath(allowedDirectory);
    const realPath = await fs.promises.realpath(fullPath);
    if (!isWithinDirectory(realDirectory, realPath)) {
      sendJson(res, 403, { ok: false, error: 'Forbidden' });
      return;
    }
    const stats = await fs.promises.stat(realPath);
    if (!stats.isFile()) {
      sendJson(res, 404, { ok: false, error: 'Not found' });
      return;
    }

    const ext = path.extname(realPath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
    });
    fs.createReadStream(realPath).pipe(res);
  } catch {
    sendJson(res, 404, { ok: false, error: 'Not found' });
  }
}

function assertResponseContentLength(response, maxBytes, errorCode) {
  const header = responseHeader(response, 'content-length');
  const contentLength = Number(header);
  if (header && Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new Error(errorCode);
  }
}

function hasReadableBody(body) {
  return Boolean(body && (
    typeof body.getReader === 'function'
    || typeof body[Symbol.asyncIterator] === 'function'
  ));
}

function chunkToBuffer(chunk) {
  if (typeof chunk === 'string') return Buffer.from(chunk, 'utf8');
  if (Buffer.isBuffer(chunk)) return chunk;
  if (chunk instanceof ArrayBuffer) return Buffer.from(chunk);
  if (ArrayBuffer.isView(chunk)) {
    return Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength);
  }
  throw new TypeError('Unsupported response chunk');
}

async function cancelResponseBody(body, reader) {
  try {
    if (reader) await reader.cancel();
    else if (typeof body?.cancel === 'function') await body.cancel();
    else body?.destroy?.();
  } catch {
    // The response may already be errored or its stream may be locked.
  }
}

async function readWebStream(body, maxBytes, errorCode) {
  const reader = body.getReader();
  const chunks = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = chunkToBuffer(value);
      if (totalBytes + chunk.length > maxBytes) {
        await cancelResponseBody(body, reader);
        throw new Error(errorCode);
      }
      chunks.push(chunk);
      totalBytes += chunk.length;
    }
  } catch (error) {
    if (error?.message !== errorCode) await cancelResponseBody(body, reader);
    throw error;
  } finally {
    reader.releaseLock?.();
  }
  return Buffer.concat(chunks, totalBytes).toString('utf8');
}

async function readAsyncIterable(body, maxBytes, errorCode) {
  const chunks = [];
  let totalBytes = 0;
  try {
    for await (const value of body) {
      const chunk = chunkToBuffer(value);
      if (totalBytes + chunk.length > maxBytes) {
        await cancelResponseBody(body);
        throw new Error(errorCode);
      }
      chunks.push(chunk);
      totalBytes += chunk.length;
    }
  } catch (error) {
    if (error?.message !== errorCode) await cancelResponseBody(body);
    throw error;
  }
  return Buffer.concat(chunks, totalBytes).toString('utf8');
}

async function readResponseText(response, maxBytes, errorCode) {
  assertResponseContentLength(response, maxBytes, errorCode);
  const body = response.body;
  if (hasReadableBody(body)) {
    if (typeof body.getReader === 'function') {
      return readWebStream(body, maxBytes, errorCode);
    }
    return readAsyncIterable(body, maxBytes, errorCode);
  }

  // Small test mocks sometimes expose only text(). Real Fetch responses use
  // the streaming paths above, so the limit is enforced while downloading.
  if (typeof response.text === 'function') {
    const text = await response.text();
    if (Buffer.byteLength(text, 'utf8') > maxBytes) throw new Error(errorCode);
    return text;
  }
  throw new Error(errorCode);
}

async function readJsonResponse(response, maxBytes, errorCode) {
  assertResponseContentLength(response, maxBytes, errorCode);
  if (hasReadableBody(response.body) || typeof response.text === 'function') {
    const text = await readResponseText(response, maxBytes, errorCode);
    return JSON.parse(text || '{}');
  }

  // Keep compatibility with small mocks that expose only json().
  if (typeof response.json === 'function') {
    const payload = await response.json();
    const serialized = JSON.stringify(payload);
    if (typeof serialized === 'string' && Buffer.byteLength(serialized, 'utf8') > maxBytes) {
      throw new Error(errorCode);
    }
    return payload;
  }
  throw new Error(errorCode);
}

async function readFirecrawlPayload(response) {
  return readJsonResponse(
    response,
    MAX_FIRECRAWL_PAYLOAD_BYTES,
    'FIRECRAWL_RESPONSE_TOO_LARGE',
  );
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function normalizeSearchResultItems(webResults, limit = SEARCH_RESULT_LIMIT) {
  const seenUrls = new Set();
  const results = [];
  for (const item of webResults) {
    if (!isPlainObject(item) || typeof item.url !== 'string') continue;
    const url = item.url.trim();
    const check = validatePublicUrl(url);
    if (!check.ok || seenUrls.has(check.url)) continue;
    seenUrls.add(check.url);

    results.push({
      title: typeof item.title === 'string' && item.title.trim()
        ? item.title.trim()
        : url,
      url: check.url,
      description: typeof item.description === 'string' ? item.description : '',
    });
    if (results.length >= limit) break;
  }
  return results;
}

function normalizeSearchResults(payload, limit = SEARCH_RESULT_LIMIT) {
  const webResults = payload?.data?.web;
  if (!Array.isArray(webResults)) return null;
  return normalizeSearchResultItems(webResults, limit);
}

function presentSearchResults(results, mode) {
  if (mode === 'web') return results.slice(0, SEARCH_RESULT_LIMIT);
  // Keep every real provider result. Aggregator pages stay visible below
  // concrete offers with their search-list label instead of disappearing.
  return classifySearchResults(results, mode).slice(0, SEARCH_RESULT_LIMIT);
}

async function fetchDuckDuckGoDirectTarget(targetUrl, fetchImpl, timeoutMs) {
  const response = await fetchImpl(targetUrl, {
    headers: {
      Accept: 'text/html,application/xhtml+xml',
      'Accept-Language': 'pl-PL,pl;q=0.9,en;q=0.8',
      'User-Agent': 'Mozilla/5.0 (compatible; TermsLint/1.0)',
    },
    signal: AbortSignal.timeout(timeoutMs),
    redirect: 'error',
  });
  if (response.status === 202) throw new Error('SEARCH_PROVIDER_CHALLENGE');
  if (!response.ok) throw new Error('UPSTREAM_ERROR');
  const html = await readLimitedText(response, MAX_SEARCH_RESPONSE_BYTES, 'SEARCH_RESPONSE_TOO_LARGE');
  if (isProviderChallenge(html)) throw new Error('SEARCH_PROVIDER_CHALLENGE');
  return html;
}

async function fetchDuckDuckGoDirect(query, fetchImpl, timeoutMs) {
  const searchUrl = new URL(PUBLIC_SEARCH_URL);
  searchUrl.searchParams.set('q', query);
  return fetchDuckDuckGoDirectTarget(searchUrl.toString(), fetchImpl, timeoutMs);
}

async function fetchDuckDuckGoReader(targetUrl, fetchImpl, timeoutMs) {
  // Reader fetches the public no-JS page and returns its HTML. The HTTP target
  // is intentional: DDG's no-JS endpoint is available through this reader flow,
  // while the HTTPS endpoint can return a bot challenge to datacenter clients.
  const response = await fetchImpl(`${JINA_READER_URL}${targetUrl}`, {
    headers: {
      Accept: 'text/html,application/xhtml+xml',
      'X-Return-Format': 'html',
      'X-No-Cache': 'true',
      'User-Agent': 'TermsLint/1.0',
    },
    signal: AbortSignal.timeout(timeoutMs),
    redirect: 'error',
  });
  if (response.status === 202) throw new Error('SEARCH_PROVIDER_CHALLENGE');
  if (!response.ok) throw new Error('UPSTREAM_ERROR');
  const html = await readLimitedText(response, MAX_SEARCH_RESPONSE_BYTES, 'SEARCH_RESPONSE_TOO_LARGE');
  if (isProviderChallenge(html)) throw new Error('SEARCH_PROVIDER_CHALLENGE');
  return html;
}

function duckDuckGoReaderTarget(fields) {
  const target = new URL(DDG_READER_TARGET_URL);
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(fields)) params.set(name, value);
  target.search = params.toString();
  return target.toString();
}

async function collectDuckDuckGoCandidates(firstHtml, firstItems, fetchImpl, timeoutMs) {
  const items = [...firstItems];
  let currentHtml = firstHtml;
  let normalized = normalizeSearchResultItems(items, SEARCH_CANDIDATE_LIMIT);
  let previousCount = normalized.length;

  // A small fixture without a continuation form is a complete response. Live
  // DDG pages have a Next form; follow it directly, using Reader only as a
  // fallback, and never invent a page or fill missing slots with fabricated results.
  for (let page = 1; page < MAX_DDG_PAGES; page += 1) {
    if (normalized.length >= SEARCH_CANDIDATE_LIMIT) break;
    const next = parseDuckDuckGoNextPage(currentHtml);
    if (!next) break;
    const nextTarget = new URL(PUBLIC_SEARCH_URL);
    const nextParams = new URLSearchParams();
    for (const [name, value] of Object.entries(next)) nextParams.set(name, value);
    nextTarget.search = nextParams.toString();
    let nextHtml;
    try {
      // Send the complete continuation form, including vqd. A bare s=10 GET
      // is not equivalent to the form and can return the first page again.
      nextHtml = await fetchDuckDuckGoDirectTarget(
        nextTarget.toString(),
        fetchImpl,
        timeoutMs,
      );
    } catch {
      try {
        nextHtml = await fetchDuckDuckGoReader(
          duckDuckGoReaderTarget(next),
          fetchImpl,
          timeoutMs,
        );
      } catch {
        // Keep the real results already obtained. A later page is optional and
        // must not turn a successful first response into a failed search.
        break;
      }
    }
    const nextItems = parseDuckDuckGoResults(nextHtml, SEARCH_CANDIDATE_LIMIT);
    if (!nextItems) break;
    items.push(...nextItems);
    normalized = normalizeSearchResultItems(items, SEARCH_CANDIDATE_LIMIT);
    currentHtml = nextHtml;
    if (normalized.length >= SEARCH_CANDIDATE_LIMIT || normalized.length === previousCount) break;
    previousCount = normalized.length;
  }

  return {
    items: normalizeSearchResultItems(items, SEARCH_CANDIDATE_LIMIT),
    provider: 'duckduckgo-html',
  };
}

async function searchDuckDuckGoCandidates(query, fetchImpl, timeoutMs) {
  let directHtml = null;
  let directError = null;
  try {
    directHtml = await fetchDuckDuckGoDirect(query, fetchImpl, timeoutMs);
  } catch (error) {
    directError = error;
  }

  // A single short retry handles DDG's transient no-JS challenge without
  // turning timeouts or persistent blocks into a long request loop.
  if (directError?.message === 'SEARCH_PROVIDER_CHALLENGE') {
    await new Promise((resolve) => setTimeout(resolve, SEARCH_PROVIDER_RETRY_DELAY_MS));
    try {
      directHtml = await fetchDuckDuckGoDirect(query, fetchImpl, timeoutMs);
      directError = null;
    } catch (error) {
      directHtml = null;
      directError = error;
    }
  }

  if (directHtml !== null) {
    const directItems = parseDuckDuckGoResults(directHtml, SEARCH_CANDIDATE_LIMIT);
    if (directItems) return collectDuckDuckGoCandidates(directHtml, directItems, fetchImpl, timeoutMs);
  }

  try {
    const firstTarget = new URL(DDG_READER_TARGET_URL);
    firstTarget.searchParams.set('q', query);
    const html = await fetchDuckDuckGoReader(firstTarget.toString(), fetchImpl, timeoutMs);
    const items = parseDuckDuckGoResults(html, SEARCH_CANDIDATE_LIMIT);
    if (!items) throw new Error('INVALID_UPSTREAM_RESPONSE');
    return await collectDuckDuckGoCandidates(html, items, fetchImpl, timeoutMs);
  } catch (error) {
    // Prefer the reader's error when the direct request was blocked; otherwise
    // retain the original direct-provider failure for the existing API mapping.
    if (directError?.message === 'SEARCH_PROVIDER_CHALLENGE'
      || error?.message === 'SEARCH_PROVIDER_CHALLENGE') {
      throw new Error('SEARCH_PROVIDER_CHALLENGE');
    }
    throw directError || error;
  }
}

async function readLimitedText(response, maxBytes, errorCode) {
  return readResponseText(response, maxBytes, errorCode);
}

async function searchPracujOffers(query, fetchImpl, timeoutMs) {
  // Remove generic job words, urgent markers, and search years before sending
  // the query to Pracuj. Otherwise the provider can return aggregate pages and
  // the browser falls back to a general index instead of concrete offers.
  const pracujQuery = buildPracujSearchQuery(query);
  if (!pracujQuery) return [];
  // Pracuj.pl canonicalizes query casing with a 301 redirect. Request the
  // normalized lowercase form directly.
  const searchUrl = `${PRACUJ_SEARCH_BASE_URL}${encodeURIComponent(pracujQuery)};kw`;
  const response = await fetchImpl(searchUrl, {
    headers: {
      Accept: 'text/html,application/xhtml+xml',
      'Accept-Language': 'pl-PL,pl;q=0.9,en;q=0.8',
      'User-Agent': 'Mozilla/5.0 (compatible; TermsLint/1.0)',
    },
    signal: AbortSignal.timeout(timeoutMs),
    redirect: 'error',
  });
  if (response.status === 202) throw new Error('SEARCH_PROVIDER_CHALLENGE');
  if (!response.ok) throw new Error(`PRACUJ_HTTP_${response.status}`);
  const contentType = responseHeader(response, 'content-type').toLowerCase();
  if (contentType && !contentType.includes('html') && !contentType.includes('xhtml')) {
    throw new Error('INVALID_UPSTREAM_RESPONSE');
  }
  const html = await readLimitedText(response, MAX_JOB_SEARCH_RESPONSE_BYTES, 'SEARCH_RESPONSE_TOO_LARGE');
  if (isProviderChallenge(html)) throw new Error('SEARCH_PROVIDER_CHALLENGE');
  const items = parsePracujJobOffers(html, PRACUJ_OFFERS_CANDIDATE_LIMIT);
  if (!items) throw new Error('INVALID_UPSTREAM_RESPONSE');
  // Normalize and deduplicate a bounded candidate set before filtering. The
  // final response has a separate limit so irrelevant cards at the top do not
  // hide relevant cards later in the provider response.
  const candidates = normalizeSearchResultItems(items, PRACUJ_OFFERS_CANDIDATE_LIMIT);
  return filterRelevantSearchResults(candidates, pracujQuery)
    .slice(0, PRACUJ_OFFERS_RESULT_LIMIT);
}

// Server-side fallback for the offers mode. Keep the same provider selection and
// query shaping as the existing job mode, but return data instead of writing a
// response so the offers endpoint can mark the fallback explicitly.
async function searchJobFallback(query, apiKey, fetchImpl, timeoutMs) {
  const providerQuery = buildJobSearchQuery(query);
  if (!apiKey) {
    const fallback = await searchDuckDuckGoCandidates(providerQuery, fetchImpl, timeoutMs);
    return {
      results: presentSearchResults(fallback.items, 'job'),
      provider: fallback.provider,
    };
  }

  const response = await fetchImpl(FIRECRAWL_SEARCH_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      query: providerQuery,
      limit: SEARCH_CANDIDATE_LIMIT,
      sources: [{ type: 'web' }],
    }),
    signal: AbortSignal.timeout(timeoutMs),
    redirect: 'error',
  });
  const payload = await readFirecrawlPayload(response);
  if (!response.ok || payload?.success === false) throw new Error('UPSTREAM_ERROR');
  const normalized = normalizeSearchResults(payload, SEARCH_CANDIDATE_LIMIT);
  if (!normalized) throw new Error('INVALID_UPSTREAM_RESPONSE');
  return {
    results: presentSearchResults(normalized, 'job'),
    provider: 'firecrawl',
  };
}

function responseHeader(response, name) {
  return response.headers?.get?.(name) || '';
}

function apiErrorPayload(error, fallbackMessage, statusCode = 502) {
  const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError';
  const tooLarge = error?.message === 'FIRECRAWL_RESPONSE_TOO_LARGE'
    || error?.message === 'SEARCH_RESPONSE_TOO_LARGE'
    || error?.message === 'PAGE_RESPONSE_TOO_LARGE';
  const invalidResponse = error?.message === 'INVALID_UPSTREAM_RESPONSE';
  const providerChallenge = error?.message === 'SEARCH_PROVIDER_CHALLENGE';
  if (providerChallenge) {
    return {
      statusCode: 503,
      payload: {
        ok: false,
        errorCode: 'SEARCH_PROVIDER_CHALLENGE',
        error: 'The search provider is showing a verification challenge. Try again later or paste the text manually.',
      },
    };
  }
  return {
    statusCode: timedOut ? 504 : tooLarge ? 422 : invalidResponse ? 502 : statusCode,
    payload: {
      ok: false,
      errorCode: timedOut ? 'UPSTREAM_TIMEOUT' : tooLarge ? 'RESPONSE_TOO_LARGE' : invalidResponse ? 'INVALID_UPSTREAM_RESPONSE' : 'UPSTREAM_ERROR',
      error: timedOut
        ? 'The web service timed out. Try again or paste the text manually.'
        : tooLarge
          ? 'The web service returned too much data. Paste the relevant text manually.'
          : invalidResponse
            ? 'The web service returned an unreadable response. Try again or paste the text manually.'
            : fallbackMessage,
    },
  };
}

// Fetch a public page directly when Firecrawl is not configured. Redirects are
// followed manually so every hop is checked against the same SSRF rules.
async function fetchDirectPage(rawUrl, fetchImpl, lookupImpl, timeoutMs) {
  let currentUrl = rawUrl;
  for (let hop = 0; hop <= MAX_DIRECT_FETCH_REDIRECTS; hop += 1) {
    const resolved = await assertPublicUrlResolvesPublic(currentUrl, lookupImpl);
    if (!resolved.ok) {
      const error = new Error('INVALID_PUBLIC_URL');
      error.publicUrlError = resolved.error;
      throw error;
    }
    currentUrl = resolved.url;
    const response = await fetchImpl(currentUrl, {
      headers: {
        Accept: 'text/html, text/plain;q=0.9, application/xhtml+xml;q=0.8',
        'User-Agent': 'TermsLint/1.0 (public offer reader)',
      },
      signal: AbortSignal.timeout(timeoutMs),
      redirect: 'manual',
    });

    const location = responseHeader(response, 'location');
    if ([301, 302, 303, 307, 308].includes(response.status) && location) {
      if (hop === MAX_DIRECT_FETCH_REDIRECTS) throw new Error('TOO_MANY_REDIRECTS');
      currentUrl = new URL(location, currentUrl).toString();
      continue;
    }
    if (!response.ok) {
      const error = new Error(`PAGE_HTTP_${response.status}`);
      error.pageStatus = response.status;
      throw error;
    }

    const contentType = responseHeader(response, 'content-type').toLowerCase();
    const text = await readLimitedText(response, MAX_MARKDOWN_BYTES, 'PAGE_RESPONSE_TOO_LARGE');
    const rawText = contentType.includes('html') || contentType.includes('xhtml')
      ? htmlToText(text)
      : text;
    return {
      rawText,
      sourceUrl: currentUrl,
      fetchedAt: new Date().toISOString(),
      sourceProvider: 'direct',
    };
  }
  throw new Error('TOO_MANY_REDIRECTS');
}

function validateGradbuddyBody(body) {
  if (!isPlainObject(body) || !isPlainObject(body.person)) {
    return { ok: false, error: 'Expected a JSON object with a person object.' };
  }
  const allowedTopLevelKeys = new Set(['person', 'partner']);
  if (Object.keys(body).some((key) => !allowedTopLevelKeys.has(key))) {
    return { ok: false, error: 'Only person and optional partner are allowed at the top level.' };
  }
  if (body.partner !== undefined) {
    if (
      typeof body.partner !== 'string'
      || body.partner.trim() === ''
      || body.partner.trim().length > 100
    ) {
      return { ok: false, error: 'partner must be a non-empty string of at most 100 characters.' };
    }
  }

  const person = body.person;
  const allowedPersonKeys = new Set([
    'college',
    'major',
    'degree_type',
    'state',
    'family_income',
    'parent_contribution',
  ]);
  if (Object.keys(person).some((key) => !allowedPersonKeys.has(key))) {
    return { ok: false, error: 'Only documented person fields are allowed.' };
  }
  for (const key of allowedPersonKeys) {
    if (!Object.prototype.hasOwnProperty.call(person, key)) {
      return { ok: false, error: `Missing required person field: ${key}.` };
    }
  }
  if (!Number.isInteger(person.college) || person.college <= 0) {
    return { ok: false, error: 'person.college must be a positive integer.' };
  }
  for (const key of ['major', 'degree_type']) {
    if (typeof person[key] !== 'string' || person[key].trim() === '') {
      return { ok: false, error: `person.${key} must be a non-empty string.` };
    }
  }
  if (typeof person.state !== 'string' || !/^[A-Z]{2}$/.test(person.state)) {
    return { ok: false, error: 'person.state must be a two-letter uppercase state code.' };
  }
  for (const key of ['family_income', 'parent_contribution']) {
    if (typeof person[key] !== 'number' || !Number.isFinite(person[key]) || person[key] < 0) {
      return { ok: false, error: `person.${key} must be a finite non-negative number.` };
    }
  }

  const payload = {
    person: {
      college: person.college,
      major: person.major.trim(),
      degree_type: person.degree_type.trim(),
      state: person.state,
      family_income: person.family_income,
      parent_contribution: person.parent_contribution,
    },
  };
  if (body.partner !== undefined) payload.partner = body.partner.trim();
  return { ok: true, payload };
}

async function readGradbuddyPayload(response) {
  return readJsonResponse(
    response,
    MAX_GRADBUDDY_RESPONSE_BYTES,
    'GRADBUDDY_RESPONSE_TOO_LARGE',
  );
}

function validateGradbuddyResponse(payload) {
  if (!isPlainObject(payload)) {
    return { ok: false, error: 'GradBuddy returned an invalid response.' };
  }
  if (payload.ok === false || payload.success === false) {
    return { ok: false, error: 'GradBuddy returned an error response.' };
  }

  if (payload.link !== undefined && payload.link !== null) {
    if (!isPlainObject(payload.link) || typeof payload.link.url !== 'string') {
      return { ok: false, error: 'GradBuddy returned an invalid response.' };
    }
    try {
      const linkUrl = new URL(payload.link.url);
      if (linkUrl.protocol !== 'https:') {
        return { ok: false, error: 'GradBuddy returned an invalid response.' };
      }
    } catch {
      return { ok: false, error: 'GradBuddy returned an invalid response.' };
    }
  }

  return { ok: true };
}

export function createAppHandler({
  apiKey = process.env.FIRECRAWL_API_KEY || '',
  fetchImpl = globalThis.fetch,
  lookupImpl = dns.lookup,
  fetchTimeoutMs = FETCH_TIMEOUT_MS,
  lookupTimeoutMs = DNS_TIMEOUT_MS,
  gradbuddyFetchImpl = globalThis.fetch,
  gradbuddyTimeoutMs = FETCH_TIMEOUT_MS,
  rateLimit,
} = {}) {
  const rateLimiter = rateLimit === false ? null : createRateLimiter(rateLimit);
  return async (req, res) => {
    try {
      const reqUrl = new URL(req.url || '/', 'http://localhost');

      if (req.method === 'GET' && reqUrl.pathname === '/api/health') {
        sendJson(res, 200, { ok: true, firecrawlConfigured: Boolean(apiKey) });
        return;
      }

      if (
        req.method === 'POST'
        && RATE_LIMITED_API_PATHS.has(reqUrl.pathname)
        && rateLimiter
      ) {
        const result = rateLimiter.consume(getClientKey(req));
        if (!result.allowed) {
          req.resume();
          sendJson(res, 429, {
            ok: false,
            errorCode: 'RATE_LIMIT_EXCEEDED',
            error: 'Too many requests. Please try again later.',
          }, { 'Retry-After': String(result.retryAfter) });
          return;
        }
      }

      if (req.method === 'POST' && reqUrl.pathname === '/api/gradbuddy-plan') {
        let body;
        try {
          body = await readJsonBody(req);
        } catch (error) {
          const tooLarge = error.message === 'PAYLOAD_TOO_LARGE';
          sendJson(res, tooLarge ? 413 : 400, {
            ok: false,
            error: tooLarge ? 'Request body too large.' : 'Invalid JSON body.',
          });
          return;
        }

        const check = validateGradbuddyBody(body);
        if (!check.ok) {
          sendJson(res, 400, { ok: false, error: check.error });
          return;
        }

        try {
          const response = await gradbuddyFetchImpl(GRADBUDDY_PLAN_URL, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify(check.payload),
            signal: AbortSignal.timeout(gradbuddyTimeoutMs),
            redirect: 'error',
          });

          if (!response.ok) {
            sendJson(res, 502, {
              ok: false,
              error: `GradBuddy request failed (${response.status}).`,
            });
            return;
          }

          const payload = await readGradbuddyPayload(response);
          const validation = validateGradbuddyResponse(payload);
          if (!validation.ok) {
            sendJson(res, 502, { ok: false, error: validation.error });
            return;
          }
          // Preserve GradBuddy's versioned response fields for the US comparison UI.
          sendJson(res, 200, { ...payload, ok: true });
        } catch (error) {
          const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError';
          const tooLarge = error.message === 'GRADBUDDY_RESPONSE_TOO_LARGE';
          sendJson(res, timedOut ? 504 : tooLarge ? 422 : 502, {
            ok: false,
            error: timedOut
              ? 'Timed out fetching plan via GradBuddy.'
              : tooLarge
                ? 'GradBuddy response was too large.'
                : 'Could not fetch plan via GradBuddy.',
          });
        }
        return;
      }

      if (req.method === 'POST' && reqUrl.pathname === '/api/search-web') {
        let body;
        try {
          body = await readJsonBody(req);
        } catch (error) {
          const tooLarge = error.message === 'PAYLOAD_TOO_LARGE';
          sendJson(res, tooLarge ? 413 : 400, {
            ok: false,
            error: tooLarge ? 'Request body too large.' : 'Invalid JSON body.',
          });
          return;
        }

        const check = validateSearchQuery(body?.query);
        if (!check.ok) {
          sendJson(res, 400, { ok: false, error: check.error });
          return;
        }
        const searchMode = body?.mode ?? 'web';
        if (!['web', 'offers', 'job', 'scholarship'].includes(searchMode)) {
          sendJson(res, 400, { ok: false, error: 'Search mode must be web, offers, job, or scholarship.' });
          return;
        }
        if (searchMode === 'offers') {
          try {
            const results = await searchPracujOffers(check.query, fetchImpl, fetchTimeoutMs);
            if (results.length > 0) {
              sendJson(res, 200, {
                ok: true,
                results,
                provider: 'pracuj-pl',
                searchType: 'offers',
              });
              return;
            }
            // An empty relevant Pracuj result has the same fallback behavior as
            // the browser: try the general job index before showing empty UI.
          } catch {
            // The general job index is the server-side fallback for provider
            // errors, challenges, timeouts, and unreadable responses.
          }

          try {
            const fallback = await searchJobFallback(
              check.query,
              apiKey,
              fetchImpl,
              fetchTimeoutMs,
            );
            sendJson(res, 200, {
              ok: true,
              results: fallback.results,
              provider: fallback.provider,
              searchType: 'offers',
              fallbackUsed: true,
              fallbackMode: 'job',
            });
          } catch (error) {
            const failure = apiErrorPayload(
              error,
              'Job offer search is temporarily unavailable. Try a public link or paste the offer text.',
            );
            sendJson(res, failure.statusCode, failure.payload);
          }
          return;
        }
        const providerQuery = searchMode === 'job' ? buildJobSearchQuery(check.query) : check.query;
        if (!apiKey) {
          // Firecrawl is optional. DuckDuckGo's public HTML results provide a
          // real search fallback without an API key or Firecrawl credits.
          try {
            const fallback = await searchDuckDuckGoCandidates(
              providerQuery,
              fetchImpl,
              fetchTimeoutMs,
            );
            sendJson(res, 200, {
              ok: true,
              results: presentSearchResults(fallback.items, searchMode),
              provider: fallback.provider,
              ...(searchMode === 'web' ? {} : { searchType: searchMode }),
            });
          } catch (error) {
            const failure = apiErrorPayload(
              error,
              'Web search is temporarily unavailable. Try a public link or paste the offer text.',
            );
            sendJson(res, failure.statusCode, failure.payload);
          }
          return;
        }

        try {
          const response = await fetchImpl(FIRECRAWL_SEARCH_URL, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${apiKey}`,
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify({
              query: providerQuery,
              limit: SEARCH_CANDIDATE_LIMIT,
              sources: [{ type: 'web' }],
            }),
            signal: AbortSignal.timeout(fetchTimeoutMs),
            redirect: 'error',
          });

          const payload = await readFirecrawlPayload(response);
          if (!response.ok || payload?.success === false) {
            sendJson(res, 502, {
              ok: false,
              error: `Firecrawl search request failed (${response.status}).`,
            });
            return;
          }

          const normalized = normalizeSearchResults(payload, SEARCH_CANDIDATE_LIMIT);
          if (!normalized) {
            sendJson(res, 502, {
              ok: false,
              error: 'Firecrawl search returned an invalid response.',
            });
            return;
          }
          const results = presentSearchResults(normalized, searchMode);
          sendJson(res, 200, {
            ok: true,
            results,
            ...(searchMode === 'web' ? {} : { searchType: searchMode }),
          });
        } catch (error) {
          const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError';
          const tooLarge = error.message === 'FIRECRAWL_RESPONSE_TOO_LARGE';
          sendJson(res, timedOut ? 504 : tooLarge ? 422 : 502, {
            ok: false,
            error: timedOut
              ? 'Timed out searching the web.'
              : tooLarge
                ? 'Firecrawl search response was too large.'
                : 'Could not search the web via Firecrawl.',
          });
        }
        return;
      }

      if (req.method === 'POST' && reqUrl.pathname === '/api/fetch-url') {
        let body;
        try {
          body = await readJsonBody(req);
        } catch (error) {
          const tooLarge = error.message === 'PAYLOAD_TOO_LARGE';
          sendJson(res, tooLarge ? 413 : 400, {
            ok: false,
            error: tooLarge ? 'Request body too large.' : 'Invalid JSON body.',
          });
          return;
        }

        const check = validatePublicUrl(body?.url);
        if (!check.ok) {
          sendJson(res, 400, { ok: false, error: check.error });
          return;
        }
        if (!apiKey) {
          try {
            const data = await fetchDirectPage(check.url, fetchImpl, lookupImpl, fetchTimeoutMs);
            if (!data.rawText.trim()) {
              sendJson(res, 422, {
                ok: false,
                errorCode: 'NO_READABLE_TEXT',
                error: 'The page returned no readable text. Paste the offer text manually instead.',
              });
              return;
            }
            sendJson(res, 200, { ok: true, sourceMode: 'live', ...data });
          } catch (error) {
            const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError';
            const tooLarge = error.message === 'PAGE_RESPONSE_TOO_LARGE';
            const invalidUrl = error.message === 'INVALID_PUBLIC_URL';
            const statusCode = timedOut ? 504 : tooLarge ? 422 : invalidUrl ? 400 : 502;
            sendJson(res, statusCode, {
              ok: false,
              errorCode: timedOut
                ? 'UPSTREAM_TIMEOUT'
                : tooLarge
                  ? 'RESPONSE_TOO_LARGE'
                  : invalidUrl
                    ? 'INVALID_PUBLIC_URL'
                    : 'URL_FETCH_FAILED',
              error: timedOut
                ? 'The page could not be fetched in time. Try again or paste the offer text.'
                : tooLarge
                  ? 'The page returned too much text. Paste the relevant offer text manually.'
                  : invalidUrl
                    ? error.publicUrlError || 'The public address is not allowed.'
                    : 'Could not fetch the public page. Check the link or paste the offer text manually.',
            });
          }
          return;
        }

        const resolved = await assertPublicUrlResolvesPublic(check.url, lookupImpl, lookupTimeoutMs);
        if (!resolved.ok) {
          sendJson(res, 400, { ok: false, error: resolved.error });
          return;
        }

        try {
          const response = await fetchImpl(FIRECRAWL_SCRAPE_URL, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${apiKey}`,
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify({ url: resolved.url, formats: ['markdown'] }),
            signal: AbortSignal.timeout(fetchTimeoutMs),
            redirect: 'error',
          });

          const payload = await readFirecrawlPayload(response);
          if (!response.ok || payload?.success === false) {
            sendJson(res, 502, {
              ok: false,
              error: `Firecrawl request failed (${response.status}).`,
            });
            return;
          }

          const rawText = payload?.data?.markdown;
          if (typeof rawText !== 'string' || !rawText.trim()) {
            sendJson(res, 422, {
              ok: false,
              error: 'Page returned no readable text. Paste offer text manually.',
            });
            return;
          }
          if (Buffer.byteLength(rawText, 'utf8') > MAX_MARKDOWN_BYTES) {
            sendJson(res, 422, {
              ok: false,
              error: 'Page returned too much text. Paste the relevant offer text manually.',
            });
            return;
          }

          const metadataUrl = payload?.data?.metadata?.sourceURL;
          const sourceUrl = validatePublicUrl(metadataUrl).ok ? metadataUrl : resolved.url;
          sendJson(res, 200, {
            ok: true,
            sourceMode: 'live',
            sourceUrl,
            fetchedAt: new Date().toISOString(),
            rawText,
          });
        } catch (error) {
          const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError';
          const tooLarge = error.message === 'FIRECRAWL_RESPONSE_TOO_LARGE';
          sendJson(res, timedOut ? 504 : tooLarge ? 422 : 502, {
            ok: false,
            error: timedOut
              ? 'Timed out fetching URL.'
              : tooLarge
                ? 'Firecrawl response was too large.'
                : 'Could not fetch URL via Firecrawl.',
          });
        }
        return;
      }

      if (req.method === 'GET') {
        await serveStatic(reqUrl.pathname, res);
        return;
      }

      sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    } catch {
      if (!res.headersSent) sendJson(res, 400, { ok: false, error: 'Invalid request.' });
      else res.end();
    }
  };
}

export function createAppServer(options = {}) {
  return http.createServer(createAppHandler(options));
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  loadLocalEnv();
  const port = Number(process.env.PORT || 3000);
  const server = createAppServer({ apiKey: process.env.FIRECRAWL_API_KEY || '' });
  server.listen(port, '0.0.0.0', () => {
    console.log(`TermsLint server listening on port ${port}`);
    console.log(`Firecrawl configured: ${Boolean(process.env.FIRECRAWL_API_KEY)}`);
  });
}