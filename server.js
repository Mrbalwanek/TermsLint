import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import dns from 'node:dns/promises';
import net from 'node:net';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));
const MAX_BODY_BYTES = 16 * 1024;
const MAX_MARKDOWN_CHARS = 1_000_000;
const FETCH_TIMEOUT_MS = 15_000;
const DNS_TIMEOUT_MS = 5_000;
const GRADBUDDY_PLAN_URL = 'https://plan.gradbuddy.io/v1/plan';
const MAX_GRADBUDDY_RESPONSE_CHARS = 1_000_000;
const FIRECRAWL_SEARCH_URL = 'https://api.firecrawl.dev/v2/search';
const SEARCH_QUERY_MAX_CHARS = 500;
const SEARCH_RESULT_LIMIT = 5;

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

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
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

async function readFirecrawlPayload(response) {
  if (typeof response.text === 'function') {
    const text = await response.text();
    if (text.length > MAX_MARKDOWN_CHARS * 2) throw new Error('FIRECRAWL_RESPONSE_TOO_LARGE');
    return JSON.parse(text || '{}');
  }
  // Keep the small mock-friendly fallback used by Node tests.
  return response.json();
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function normalizeSearchResults(payload) {
  const webResults = payload?.data?.web;
  if (!Array.isArray(webResults)) return null;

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
      url,
      description: typeof item.description === 'string' ? item.description : '',
    });
    if (results.length >= SEARCH_RESULT_LIMIT) break;
  }
  return results;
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

  const payload = { person: body.person };
  if (body.partner !== undefined) payload.partner = body.partner.trim();
  return { ok: true, payload };
}

async function readGradbuddyPayload(response) {
  const contentLengthHeader = response.headers?.get?.('content-length');
  const contentLength = contentLengthHeader == null ? NaN : Number(contentLengthHeader);
  if (Number.isFinite(contentLength) && contentLength > MAX_GRADBUDDY_RESPONSE_CHARS) {
    throw new Error('GRADBUDDY_RESPONSE_TOO_LARGE');
  }

  if (typeof response.text === 'function') {
    const text = await response.text();
    if (text.length > MAX_GRADBUDDY_RESPONSE_CHARS) {
      throw new Error('GRADBUDDY_RESPONSE_TOO_LARGE');
    }
    return JSON.parse(text || '{}');
  }

  const payload = await response.json();
  const serialized = JSON.stringify(payload);
  if (typeof serialized === 'string' && serialized.length > MAX_GRADBUDDY_RESPONSE_CHARS) {
    throw new Error('GRADBUDDY_RESPONSE_TOO_LARGE');
  }
  return payload;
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

export function createAppServer({
  apiKey = process.env.FIRECRAWL_API_KEY || '',
  fetchImpl = globalThis.fetch,
  lookupImpl = dns.lookup,
  fetchTimeoutMs = FETCH_TIMEOUT_MS,
  lookupTimeoutMs = DNS_TIMEOUT_MS,
  gradbuddyFetchImpl = globalThis.fetch,
  gradbuddyTimeoutMs = FETCH_TIMEOUT_MS,
} = {}) {
  return http.createServer(async (req, res) => {
    try {
      const reqUrl = new URL(req.url || '/', 'http://localhost');

      if (req.method === 'GET' && reqUrl.pathname === '/api/health') {
        sendJson(res, 200, { ok: true, firecrawlConfigured: Boolean(apiKey) });
        return;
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
        if (!apiKey) {
          sendJson(res, 503, {
            ok: false,
            error: 'FIRECRAWL_API_KEY is not configured on the server. Search is unavailable.',
          });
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
              query: check.query,
              limit: SEARCH_RESULT_LIMIT,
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

          const results = normalizeSearchResults(payload);
          if (!results) {
            sendJson(res, 502, {
              ok: false,
              error: 'Firecrawl search returned an invalid response.',
            });
            return;
          }
          sendJson(res, 200, { ok: true, results });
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
          sendJson(res, 503, {
            ok: false,
            error: 'FIRECRAWL_API_KEY is not configured on the server. Paste offer text manually instead.',
          });
          return;
        }

        const resolved = await assertPublicUrlResolvesPublic(check.url, lookupImpl, lookupTimeoutMs);
        if (!resolved.ok) {
          sendJson(res, 400, { ok: false, error: resolved.error });
          return;
        }

        try {
          const response = await fetchImpl('https://api.firecrawl.dev/v2/scrape', {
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
          if (rawText.length > MAX_MARKDOWN_CHARS) {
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
  });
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