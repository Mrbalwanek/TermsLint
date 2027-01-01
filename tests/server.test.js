import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertPublicUrlResolvesPublic,
  validatePublicUrl,
  createAppServer,
} from '../server.js';

const publicLookup = async () => [{ address: '93.184.216.34', family: 4 }];

async function withServer(options, fn) {
  const server = createAppServer(options);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections?.();
    });
  }
}

function postJson(baseUrl, body, raw = false) {
  return fetch(`${baseUrl}/api/fetch-url`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Connection: 'close' },
    body: raw ? body : JSON.stringify(body),
  });
}

function postSearchJson(baseUrl, body, raw = false) {
  return fetch(`${baseUrl}/api/search-web`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Connection: 'close' },
    body: raw ? body : JSON.stringify(body),
  });
}

test('validatePublicUrl allows public web URLs and blocks local, private, credential, and login hosts', () => {
  assert.equal(validatePublicUrl('https://example.com/job').ok, true);
  assert.equal(validatePublicUrl('http://example.com/job').ok, true);
  assert.equal(validatePublicUrl('ftp://example.com').ok, false);
  assert.equal(validatePublicUrl('http://localhost:3000/test').ok, false);
  assert.equal(validatePublicUrl('http://localhost./test').ok, false);
  assert.equal(validatePublicUrl('http://127.0.0.1/admin').ok, false);
  assert.equal(validatePublicUrl('http://10.0.0.4/admin').ok, false);
  assert.equal(validatePublicUrl('http://192.168.1.10/x').ok, false);
  assert.equal(validatePublicUrl('http://172.16.0.1/x').ok, false);
  assert.equal(validatePublicUrl('http://[::1]/x').ok, false);
  assert.equal(validatePublicUrl('http://[::ffff:127.0.0.1]/x').ok, false);
  assert.equal(validatePublicUrl('http://[2001:db8::1]/x').ok, false);
  assert.equal(validatePublicUrl('http://192.0.2.1/x').ok, false);
  assert.equal(validatePublicUrl('http://198.51.100.1/x').ok, false);
  assert.equal(validatePublicUrl('http://203.0.113.1/x').ok, false);
  assert.equal(validatePublicUrl('https://user:pass@example.com/job').ok, false);
  assert.equal(validatePublicUrl('https://www.facebook.com/groups/123').ok, false);
  assert.equal(validatePublicUrl('https://linkedin.com/jobs/view/1').ok, false);
});

test('POST /api/search-web validates the query without calling Firecrawl', async () => {
  let fetchCalls = 0;
  await withServer({
    apiKey: 'test-key-never-real',
    fetchImpl: async () => { fetchCalls += 1; throw new Error('must not fetch'); },
  }, async (baseUrl) => {
    for (const body of [
      {},
      { query: '   ' },
      { query: 42 },
      { query: 'x'.repeat(501) },
    ]) {
      const res = await postSearchJson(baseUrl, body);
      assert.equal(res.status, 400);
      assert.equal((await res.json()).ok, false);
    }
    const invalidJson = await postSearchJson(baseUrl, '{', true);
    assert.equal(invalidJson.status, 400);
    assert.equal(fetchCalls, 0);
  });
});

test('POST /api/search-web uses the public HTML fallback without an API key', async () => {
  let request;
  await withServer({
    apiKey: '',
    fetchImpl: async (url, options) => {
      request = { url, options };
      return {
        ok: true,
        status: 200,
        text: async () => `<!doctype html><html><body>
          <a class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fexample.com%2Fjob%3Fa%3D1%26b%3D2&amp;rut=abc">Student offer</a>
          <a class="result__snippet" href="#">Paid zlecenie</a>
          <a class="result__a" href="http://127.0.0.1/job">Private result</a>
          <a class="result__snippet" href="#">filtered</a>
        </body></html>`,
      };
    },
  }, async (baseUrl) => {
    const res = await postSearchJson(baseUrl, { query: 'student jobs' });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.ok, true);
    assert.equal(data.provider, 'duckduckgo-html');
    assert.deepEqual(data.results, [{
      title: 'Student offer',
      url: 'https://example.com/job?a=1&b=2',
      description: 'Paid zlecenie',
    }]);
  });
  const requestUrl = new URL(request.url);
  assert.equal(requestUrl.origin, 'https://html.duckduckgo.com');
  assert.equal(requestUrl.searchParams.get('q'), 'student jobs');
  assert.equal(request.options.redirect, 'error');
});

test('POST /api/search-web follows DDG continuation and caps unique results at 30', async () => {
  const requests = [];
  const htmlResponse = (html) => ({ ok: true, status: 200, text: async () => html });
  const page = (start, count, hasNext) => {
    const cards = Array.from({ length: count }, (_, index) => {
      const number = start + index;
      return `<a class="result__a" href="https://example.com/job-${number}">Offer ${number}</a>
        <a class="result__snippet" href="#">Terms ${number}</a>`;
    }).join('');
    const nextOffset = start + count;
    const form = hasNext ? `<form action="/html/" method="post">
      <input type="hidden" name="q" value="student jobs">
      <input type="hidden" name="s" value="${nextOffset}">
      <input type="hidden" name="nextParams" value="">
      <input type="hidden" name="v" value="l">
      <input type="hidden" name="o" value="json">
      <input type="hidden" name="dc" value="${nextOffset + 1}">
      <input type="hidden" name="api" value="d.js">
      <input type="hidden" name="vqd" value="test-vqd">
      <input type="hidden" name="kl" value="wt-wt">
    </form>` : '';
    return `<!doctype html><html><body>${cards}${form}</body></html>`;
  };

  await withServer({
    apiKey: '',
    fetchImpl: async (url, options) => {
      requests.push({ url, options });
      const parsed = new URL(url);
      if (parsed.hostname !== 'html.duckduckgo.com') {
        throw new Error(`Unexpected provider URL: ${url}`);
      }
      const offset = Number(parsed.searchParams.get('s') || 0);
      if (offset === 0) return htmlResponse(page(0, 20, true));
      if (offset === 20) return htmlResponse(page(20, 20, true));
      if (offset === 40) return htmlResponse(page(40, 20, false));
      throw new Error(`Unexpected offset: ${offset}`);
    },
  }, async (baseUrl) => {
    const res = await postSearchJson(baseUrl, { query: 'student jobs', mode: 'web' });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.provider, 'duckduckgo-html');
    assert.equal(data.results.length, 30);
    assert.equal(new Set(data.results.map((result) => result.url)).size, 30);
    assert.deepEqual(data.results.map((result) => result.url), Array.from(
      { length: 30 },
      (_, index) => `https://example.com/job-${index}`,
    ));
  });

  assert.equal(requests.length, 3);
  for (const [index, request] of requests.slice(1).entries()) {
    const url = new URL(request.url);
    assert.equal(url.searchParams.get('s'), String((index + 1) * 20));
    assert.equal(url.searchParams.get('vqd'), 'test-vqd');
    assert.equal(url.searchParams.get('q'), 'student jobs');
    assert.equal(request.options.redirect, 'error');
  }
});

test('POST /api/search-web retries a transient DDG challenge once', async () => {
  let calls = 0;
  await withServer({
    apiKey: '',
    fetchImpl: async () => {
      calls += 1;
      if (calls === 1) return { ok: false, status: 202, text: async () => 'Anomaly' };
      return {
        ok: true,
        status: 200,
        text: async () => `<!doctype html><html><body>
          <a class="result__a" href="https://example.com/recovered">Recovered offer</a>
          <a class="result__snippet" href="#">Real terms</a>
        </body></html>`,
      };
    },
  }, async (baseUrl) => {
    const res = await postSearchJson(baseUrl, { query: 'student', mode: 'web' });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.ok, true);
    assert.deepEqual(data.results, [{
      title: 'Recovered offer',
      url: 'https://example.com/recovered',
      description: 'Real terms',
    }]);
  });
  assert.equal(calls, 2);
});

test('POST /api/search-web returns direct and fallback job offers in offers mode', async () => {
  const requests = [];
  const html = `<!doctype html><html><body>
    <div data-test="section-offers">
      <div data-test="default-offer">
        <h2 data-test="offer-title"><a data-test="link-offer-title" href="https://www.pracuj.pl/praca/student-oferta,oferta,123?s=tracking">Student offer</a></h2>
        <div data-test="offer-salary">35 zł brutto / godz.</div>
        <h3 data-test="text-company-name">Example company</h3>
        <h4 data-test="text-region">Warszawa</h4>
      </div>
    </div>
    <a href="https://example.com/article">An article, not an offer</a>
  </body></html>`;
  await withServer({
    apiKey: '',
    fetchImpl: async (url, options) => {
      requests.push({ url, options });
      return {
        ok: true,
        status: 200,
        headers: { get: () => 'text/html; charset=utf-8' },
        text: async () => html,
      };
    },
  }, async (baseUrl) => {
    const res = await postSearchJson(baseUrl, { query: 'Student Zlecenie', mode: 'offers' });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.provider, 'pracuj-pl');
    assert.equal(data.searchType, 'offers');
    assert.deepEqual(data.results, [{
      title: 'Student offer',
      url: 'https://www.pracuj.pl/praca/student-oferta,oferta,123',
      description: 'Example company · Warszawa · 35 zł brutto / godz.',
    }]);
    const invalid = await postSearchJson(baseUrl, { query: 'student', mode: 'other' });
    assert.equal(invalid.status, 400);
    const yearResponse = await postSearchJson(baseUrl, { query: 'praca warszawa 2027', mode: 'offers' });
    assert.equal(yearResponse.status, 200);
    assert.equal((await yearResponse.json()).results.length, 1);
  });
  assert.equal(requests[0].url, 'https://www.pracuj.pl/praca/student%20zlecenie;kw');
  assert.equal(requests[1].url, 'https://www.pracuj.pl/praca/warszawa;kw');
  assert.equal(requests[0].options.redirect, 'error');
  assert.equal(requests[1].options.redirect, 'error');

  const firecrawlRequests = [];
  await withServer({
    apiKey: 'test-key-never-real',
    fetchImpl: async (url, options) => {
      firecrawlRequests.push({ url, options });
      if (String(url).includes('pracuj.pl')) {
        return { ok: false, status: 403, text: async () => 'blocked' };
      }
      if (String(url).includes('firecrawl.dev')) {
        return {
          ok: true,
          status: 200,
          text: async () => JSON.stringify({
            success: true,
            data: {
              web: [{
                title: 'Fallback offer',
                url: 'https://example.com/job',
                description: 'Umowa zlecenie',
              }],
            },
          }),
        };
      }
      throw new Error(`Unexpected URL: ${url}`);
    },
  }, async (baseUrl) => {
    const res = await postSearchJson(baseUrl, { query: 'student zlecenie', mode: 'offers' });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.ok, true);
    assert.equal(data.fallbackUsed, true);
    assert.equal(data.fallbackMode, 'job');
    assert.equal(data.provider, 'firecrawl');
    assert.equal(data.searchType, 'offers');
    assert.deepEqual(data.results, [{
      title: 'Fallback offer',
      url: 'https://example.com/job',
      description: 'Umowa zlecenie',
      category: 'likely_listing',
    }]);
  });
  assert.equal(firecrawlRequests.length, 2);
  assert.match(firecrawlRequests[1].url, /api\.firecrawl\.dev\/v2\/search/);
  assert.deepEqual(JSON.parse(firecrawlRequests[1].options.body), {
    query: 'student zlecenie oferta pracy',
    limit: 60,
    sources: [{ type: 'web' }],
  });

  const duckDuckGoRequests = [];
  await withServer({
    apiKey: '',
    fetchImpl: async (url, options) => {
      duckDuckGoRequests.push({ url, options });
      if (String(url).includes('pracuj.pl')) {
        return {
          ok: true,
          status: 200,
          headers: { get: () => 'text/html; charset=utf-8' },
          text: async () => '<html><body><div data-test="section-offers"></div></body></html>',
        };
      }
      if (String(url).includes('duckduckgo.com')) {
        return {
          ok: true,
          status: 200,
          text: async () => `<!doctype html><html><body>
            <a class="result__a" href="https://example.com/ddg-job">DDG offer</a>
            <a class="result__snippet" href="#">Umowa zlecenie</a>
          </body></html>`,
        };
      }
      throw new Error(`Unexpected URL: ${url}`);
    },
  }, async (baseUrl) => {
    const res = await postSearchJson(baseUrl, { query: 'student zlecenie', mode: 'offers' });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.ok, true);
    assert.equal(data.fallbackUsed, true);
    assert.equal(data.provider, 'duckduckgo-html');
    assert.equal(data.results[0].title, 'DDG offer');
    assert.equal(data.results[0].category, 'likely_listing');
  });
  assert.equal(duckDuckGoRequests.length, 2);
  assert.equal(
    new URL(duckDuckGoRequests[1].url).searchParams.get('q'),
    'student zlecenie oferta pracy',
  );
});

test('POST /api/search-web job mode keeps and ranks aggregator results below offers', async () => {
  let request;
  await withServer({
    apiKey: '',
    fetchImpl: async (url, options) => {
      request = { url, options };
      return {
        ok: true,
        status: 200,
        text: async () => `<!doctype html><html><body>
          <a class="result__a" href="https://example.com/poradnik">Poradnik</a>
          <a class="result__snippet" href="#">Jak napisać CV</a>
          <a class="result__a" href="https://pl.jooble.org/jobs/warszawa">Jobs in Warsaw</a>
          <a class="result__snippet" href="#">Multiple offers</a>
          <a class="result__a" href="https://www.pracuj.pl/praca/student-oferta,oferta,123">Pracuj offer</a>
          <a class="result__snippet" href="#">Umowa zlecenie</a>
          <a class="result__a" href="https://rocketjobs.pl/oferta/123">RocketJobs opening</a>
          <a class="result__snippet" href="#">Student job offer</a>
        </body></html>`,
      };
    },
  }, async (baseUrl) => {
    const res = await postSearchJson(baseUrl, { query: 'student', mode: 'job' });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.searchType, 'job');
    assert.deepEqual(data.results.map((result) => result.title), [
      'Pracuj offer',
      'RocketJobs opening',
      'Jobs in Warsaw',
      'Poradnik',
    ]);
    assert.deepEqual(data.results.map((result) => result.category), [
      'likely_listing',
      'likely_listing',
      'search_list',
      'article_or_info',
    ]);
  });
  const requestUrl = new URL(request.url);
  assert.match(requestUrl.searchParams.get('q'), /student oferta pracy/);
  assert.doesNotMatch(requestUrl.searchParams.get('q'), /site:/);
});

test('POST /api/search-web scholarship mode preserves PDF and aktualnosci results', async () => {
  await withServer({
    apiKey: '',
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      text: async () => `<!doctype html><html><body>
        <a class="result__a" href="https://example.com/regulamin.pdf">Wzór wniosku</a>
        <a class="result__snippet" href="#">Regulamin stypendialny</a>
        <a class="result__a" href="https://example.com/aktualnosci/stypendia">Nowe stypendia</a>
        <a class="result__snippet" href="#">Aktualności</a>
        <a class="result__a" href="https://example.com/poradnik">Poradnik o stypendiach</a>
        <a class="result__snippet" href="#">Jak napisać wniosek</a>
      </body></html>`,
    }),
  }, async (baseUrl) => {
    const res = await postSearchJson(baseUrl, { query: 'stypendium', mode: 'scholarship' });
    assert.equal(res.status, 200);
    const data = await res.json();
    const byUrl = new Map(data.results.map((result) => [result.url, result.category]));
    assert.equal(byUrl.get('https://example.com/regulamin.pdf'), 'likely_listing');
    assert.equal(byUrl.get('https://example.com/aktualnosci/stypendia'), 'likely_listing');
    assert.equal(byUrl.get('https://example.com/poradnik'), 'article_or_info');
  });
});

test('POST /api/search-web returns a safe results list from a mocked Firecrawl response', async () => {
  let request;
  const mockFetch = async (url, options) => {
    request = { url, options };
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify({
        success: true,
        data: {
          web: [
            {
              title: 'Official offer',
              url: 'https://example.com/job',
              description: 'Official offer details',
            },
            {
              title: 'Facebook group',
              url: 'https://www.facebook.com/groups/123',
              description: 'Must be filtered',
            },
            {
              title: 'Local page',
              url: 'http://localhost:3000/job',
              description: 'Must be filtered',
            },
            {
              title: 'Private address',
              url: 'http://127.0.0.1/job',
              description: 'Must be filtered',
            },
            {
              title: 'Scholarship',
              url: 'https://example.org/scholarship',
              description: 'Scholarship details',
            },
            { title: 'Missing URL' },
          ],
        },
      }),
    };
  };

  await withServer({ apiKey: 'test-key-never-real', fetchImpl: mockFetch }, async (baseUrl) => {
    const res = await postSearchJson(baseUrl, { query: '  student jobs  ' });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.ok, true);
    assert.deepEqual(data.results, [
      {
        title: 'Official offer',
        url: 'https://example.com/job',
        description: 'Official offer details',
      },
      {
        title: 'Scholarship',
        url: 'https://example.org/scholarship',
        description: 'Scholarship details',
      },
    ]);
  });

  assert.equal(request.url, 'https://api.firecrawl.dev/v2/search');
  assert.equal(request.options.headers.Authorization, 'Bearer test-key-never-real');
  assert.equal(request.options.redirect, 'error');
  assert.deepEqual(JSON.parse(request.options.body), {
    query: 'student jobs',
    limit: 60,
    sources: [{ type: 'web' }],
  });
});

test('POST /api/search-web does not expose upstream error details', async () => {
  await withServer({
    apiKey: 'test-key-never-real',
    fetchImpl: async () => ({
      ok: false,
      status: 429,
      text: async () => JSON.stringify({ success: false, error: 'secret upstream detail' }),
    }),
  }, async (baseUrl) => {
    const res = await postSearchJson(baseUrl, { query: 'scholarships' });
    assert.equal(res.status, 502);
    const data = await res.json();
    assert.equal(data.ok, false);
    assert.equal(JSON.stringify(data).includes('secret upstream detail'), false);
  });
});

test('POST /api/fetch-url reads a public HTML page without an API key', async () => {
  let request;
  await withServer({
    apiKey: '',
    lookupImpl: publicLookup,
    fetchImpl: async (url, options) => {
      request = { url, options };
      return {
        ok: true,
        status: 200,
        headers: { get: (name) => name === 'content-type' ? 'text/html; charset=utf-8' : '' },
        text: async () => '<html><head><style>hidden</style></head><body><h1>Offer</h1><p>Umowa zlecenie, 35 zł brutto/h.</p><script>bad()</script></body></html>',
      };
    },
  }, async (baseUrl) => {
    const res = await postJson(baseUrl, { url: 'https://example.com/job' });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.ok, true);
    assert.equal(data.sourceMode, 'live');
    assert.equal(data.sourceProvider, 'direct');
    assert.match(data.rawText, /Umowa zlecenie, 35 zł brutto\/h/);
    assert.doesNotMatch(data.rawText, /bad\(\)|hidden/);
  });
  assert.equal(request.url, 'https://example.com/job');
  assert.equal(request.options.redirect, 'manual');
});

test('POST /api/fetch-url returns live markdown from a mocked Firecrawl response', async () => {
  let request;
  const mockFetch = async (url, options) => {
    request = { url, options };
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify({
        success: true,
        data: {
          markdown: 'Umowa zlecenie, 35 zł brutto/h',
          metadata: { sourceURL: 'https://example.com/job' },
        },
      }),
    };
  };

  await withServer({ apiKey: 'test-key-never-real', fetchImpl: mockFetch, lookupImpl: publicLookup }, async (baseUrl) => {
    const res = await postJson(baseUrl, { url: 'https://example.com/job' });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.ok, true);
    assert.equal(data.sourceMode, 'live');
    assert.equal(data.sourceUrl, 'https://example.com/job');
    assert.match(data.rawText, /35 zł brutto\/h/);
    assert.ok(data.fetchedAt);
  });

  assert.equal(request.url, 'https://api.firecrawl.dev/v2/scrape');
  assert.equal(request.options.headers.Authorization, 'Bearer test-key-never-real');
  assert.equal(request.options.redirect, 'error');
  assert.deepEqual(JSON.parse(request.options.body), {
    url: 'https://example.com/job',
    formats: ['markdown'],
  });
});

test('POST /api/fetch-url rejects a hostname resolving to a private address', async () => {
  let fetchCalls = 0;
  await withServer({
    apiKey: 'test-key-never-real',
    lookupImpl: async () => [{ address: '127.0.0.1', family: 4 }],
    fetchImpl: async () => { fetchCalls += 1; throw new Error('must not fetch'); },
  }, async (baseUrl) => {
    const res = await postJson(baseUrl, { url: 'https://example.com/job' });
    assert.equal(res.status, 400);
    assert.equal((await res.json()).ok, false);
    assert.equal(fetchCalls, 0);
  });
});

test('static server serves the app but blocks .env, traversal, and malformed encoding', async () => {
  await withServer({ apiKey: '' }, async (baseUrl) => {
    const root = await fetch(`${baseUrl}/`, { redirect: 'manual' });
    assert.equal(root.status, 302);
    assert.equal(root.headers.get('location'), '/public/index.html');

    const app = await fetch(`${baseUrl}/public/index.html`);
    assert.equal(app.status, 200);
    assert.match(await app.text(), /TermsLint/);

    for (const pathname of ['/.env', '/public/%2e%2e/package.json', '/public/%2E%2E%2fpackage.json']) {
      const res = await fetch(`${baseUrl}${pathname}`);
      assert.equal(res.status, 404, pathname);
    }
    const malformed = await fetch(`${baseUrl}/public/%E0%A4%A`);
    assert.equal(malformed.status, 400);
  });
});

test('POST /api/fetch-url rejects invalid JSON and oversized bodies', async () => {
  await withServer({ apiKey: '' }, async (baseUrl) => {
    const invalid = await postJson(baseUrl, '{', true);
    assert.equal(invalid.status, 400);

    const oversized = await postJson(baseUrl, {
      url: 'https://example.com/job',
      padding: 'x'.repeat(17_000),
    });
    assert.equal(oversized.status, 413);
  });
});

test('GET /api/health reports configuration without exposing the key', async () => {
  await withServer({ apiKey: 'test-key-never-real' }, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.deepEqual(data, { ok: true, firecrawlConfigured: true });
    assert.equal(JSON.stringify(data).includes('test-key-never-real'), false);
  });
});

test('DNS resolution rejects malformed answers and timeouts', async () => {
  const malformed = await assertPublicUrlResolvesPublic(
    'https://example.com/job',
    async () => [{ address: 'not-an-ip' }],
    50,
  );
  assert.equal(malformed.ok, false);

  const timedOut = await assertPublicUrlResolvesPublic(
    'https://example.com/job',
    () => new Promise(() => {}),
    5,
  );
  assert.equal(timedOut.ok, false);
});

test('POST /api/fetch-url returns a safe failure for the manual fallback UI', async () => {
  await withServer({
    apiKey: '',
    lookupImpl: publicLookup,
    fetchImpl: async () => { throw new Error('secret upstream detail'); },
  }, async (baseUrl) => {
    const res = await postJson(baseUrl, { url: 'https://example.com/job' });
    assert.equal(res.status, 502);
    const data = await res.json();
    assert.equal(data.ok, false);
    assert.equal(data.errorCode, 'URL_FETCH_FAILED');
    assert.match(data.error, /paste the offer text manually/i);
    assert.equal(JSON.stringify(data).includes('secret upstream detail'), false);
  });
});

test('Firecrawl timeout returns a safe 504 response', async () => {
  await withServer({
    apiKey: 'test-key-never-real',
    lookupImpl: publicLookup,
    fetchTimeoutMs: 10,
    fetchImpl: (_url, options) => new Promise((_, reject) => {
      const abort = () => reject(new DOMException('Aborted', 'TimeoutError'));
      if (options.signal.aborted) abort();
      else options.signal.addEventListener('abort', abort, { once: true });
    }),
  }, async (baseUrl) => {
    const res = await postJson(baseUrl, { url: 'https://example.com/job' });
    assert.equal(res.status, 504);
    const data = await res.json();
    assert.equal(data.ok, false);
    assert.equal(data.error, 'Timed out fetching URL.');
  });
});

test('Firecrawl upstream errors do not expose response details', async () => {
  await withServer({
    apiKey: 'test-key-never-real',
    lookupImpl: publicLookup,
    fetchImpl: async () => ({
      ok: false,
      status: 429,
      text: async () => JSON.stringify({ success: false, error: 'secret upstream detail' }),
    }),
  }, async (baseUrl) => {
    const res = await postJson(baseUrl, { url: 'https://example.com/job' });
    assert.equal(res.status, 502);
    const data = await res.json();
    assert.equal(data.ok, false);
    assert.equal(data.error, 'Firecrawl request failed (429).');
    assert.equal(JSON.stringify(data).includes('secret upstream detail'), false);
  });
});

function infiniteByteStream(chunkSize, onCancel) {
  return new ReadableStream({
    pull(controller) {
      controller.enqueue(new Uint8Array(chunkSize).fill(120));
    },
    cancel: onCancel,
  });
}

test('direct upstream responses stop downloading at the byte limit', async () => {
  let cancelled = false;
  let textCalled = false;
  const body = infiniteByteStream(600_000, () => { cancelled = true; });

  await withServer({
    apiKey: '',
    lookupImpl: publicLookup,
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      headers: { get: () => null },
      body,
      text: async () => {
        textCalled = true;
        return '';
      },
    }),
  }, async (baseUrl) => {
    const res = await postJson(baseUrl, { url: 'https://example.com/job' });
    assert.equal(res.status, 422);
    assert.equal((await res.json()).errorCode, 'RESPONSE_TOO_LARGE');
  });

  assert.equal(cancelled, true);
  assert.equal(textCalled, false);
});

test('Firecrawl responses use the streaming byte limit', async () => {
  let cancelled = false;
  const body = infiniteByteStream(1_100_000, () => { cancelled = true; });

  await withServer({
    apiKey: 'test-key-never-real',
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      headers: { get: () => null },
      body,
      text: async () => {
        throw new Error('text() must not buffer a streamed response');
      },
    }),
  }, async (baseUrl) => {
    const res = await postSearchJson(baseUrl, { query: 'student' });
    assert.equal(res.status, 422);
    assert.equal((await res.json()).error, 'Firecrawl search response was too large.');
  });

  assert.equal(cancelled, true);
});

test('API rate limiting returns 429 with Retry-After and resets', async () => {
  let now = 0;
  await withServer({
    apiKey: '',
    rateLimit: { maxRequests: 2, windowMs: 60_000, now: () => now },
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      text: async () => '<html><body>No results</body></html>',
    }),
  }, async (baseUrl) => {
    for (let index = 0; index < 2; index += 1) {
      const res = await postSearchJson(baseUrl, { query: 'student' });
      assert.equal(res.status, 200);
    }

    const limited = await postSearchJson(baseUrl, { query: 'student' });
    assert.equal(limited.status, 429);
    assert.equal(limited.headers.get('retry-after'), '60');
    assert.equal((await limited.json()).errorCode, 'RATE_LIMIT_EXCEEDED');

    now = 60_000;
    const afterReset = await postSearchJson(baseUrl, { query: 'student' });
    assert.equal(afterReset.status, 200);
  });
});