import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createAppServer } from '../server.js';
import { parseDuckDuckGoResults, parsePracujJobOffers } from '../src/web.js';

function fixture(name) {
  return readFile(new URL(`./fixtures/providers/${name}`, import.meta.url), 'utf8');
}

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

function postSearch(baseUrl, body) {
  return fetch(`${baseUrl}/api/search-web`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Connection: 'close' },
    body: JSON.stringify(body),
  });
}

function pendingFetch(_url, options) {
  return new Promise((_, reject) => {
    const abort = () => reject(new DOMException('Aborted', 'TimeoutError'));
    if (options.signal.aborted) abort();
    else options.signal.addEventListener('abort', abort, { once: true });
  });
}

test('DuckDuckGo fixtures parse normal and changed markup', async () => {
  const html = await fixture('duckduckgo-results.html');
  assert.deepEqual(parseDuckDuckGoResults(html), [
    {
      title: 'Offer & terms',
      url: 'https://example.com/job?a=1&b=2',
      description: 'Pay < 20 PLN',
    },
    {
      title: 'New structure',
      url: 'https://example.net/new-offer',
      description: 'New snippet',
    },
  ]);
});

test('DuckDuckGo fixtures reject CAPTCHA and unreadable responses and accept empty results', async () => {
  assert.equal(parseDuckDuckGoResults(await fixture('duckduckgo-captcha.html')), null);
  assert.equal(parseDuckDuckGoResults(await fixture('unreadable.txt')), null);
  assert.deepEqual(parseDuckDuckGoResults(await fixture('duckduckgo-empty.html')), []);
});

test('DuckDuckGo API filters invalid URLs from the provider fixture', async () => {
  const html = await fixture('duckduckgo-invalid-urls.html');
  await withServer({
    apiKey: '',
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      text: async () => html,
    }),
  }, async (baseUrl) => {
    const res = await postSearch(baseUrl, { query: 'student' });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.deepEqual(data.results, [{
      title: 'Valid result',
      url: 'https://example.com/valid',
      description: '',
    }]);
  });
});

test('Pracuj fixture parses offer cards and removes tracking parameters', async () => {
  const html = await fixture('pracuj-results.html');
  assert.deepEqual(parsePracujJobOffers(html), [{
    title: 'Example & Co',
    url: 'https://www.pracuj.pl/praca/example-oferta,oferta,123',
    description: 'Example & Co · Warszawa · 35 zł brutto / godz. · Umowa zlecenie',
  }]);
});

test('Pracuj fixture parses changed HTML structure', async () => {
  const html = await fixture('pracuj-structure-change.html');
  assert.deepEqual(parsePracujJobOffers(html), [{
    title: 'Changed structure',
    url: 'https://pracuj.pl/praca/changed-oferta,oferta,456',
    description: 'Changed & Co · Kraków · 40 zł brutto / godz. · Umowa o pracę',
  }]);

  const withHrChallengeLink = html.replace(
    '</body>',
    '<a data-test="linkHrChallenges">HR Challenges</a></body>',
  );
  assert.equal(parsePracujJobOffers(withHrChallengeLink)?.[0]?.title, 'Changed structure');
});

test('Pracuj fixtures reject CAPTCHA and unreadable responses and accept empty results', async () => {
  assert.equal(parsePracujJobOffers(await fixture('pracuj-captcha.html')), null);
  assert.equal(parsePracujJobOffers('<html><body>Just a moment...</body></html>'), null);
  assert.equal(parsePracujJobOffers(await fixture('unreadable.txt')), null);
  assert.deepEqual(parsePracujJobOffers(await fixture('pracuj-empty.html')), []);
});

test('Pracuj fixture skips invalid and credential-bearing offer URLs', async () => {
  const html = await fixture('pracuj-invalid-urls.html');
  assert.deepEqual(parsePracujJobOffers(html), [{
    title: 'Valid offer',
    url: 'https://www.pracuj.pl/praca/valid-oferta,oferta,4',
    description: '',
  }]);
});

test('Pracuj API filters loosely related cards before returning offers', async () => {
  const html = `<!doctype html><html><body>
    <div data-test="section-offers">
      <div data-test="default-offer">
        <a data-test="link-offer-title" href="https://www.pracuj.pl/praca/telefoniczny-doradca,oferta,1">Telefoniczny doradca</a>
        <div data-test="offer-additional-info-1">Umowa o pracę, Umowa zlecenie</div>
      </div>
      <div data-test="default-offer">
        <a data-test="link-offer-title" href="https://www.pracuj.pl/praca/student-zlecenie,oferta,2">Student zlecenie</a>
        <div data-test="offer-salary">35 zł brutto / godz.</div>
      </div>
    </div>
  </body></html>`;
  await withServer({
    apiKey: '',
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      text: async () => html,
    }),
  }, async (baseUrl) => {
    const res = await postSearch(baseUrl, {
      query: 'umowa zlecenie student',
      mode: 'offers',
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.deepEqual(data.results.map((result) => result.title), ['Student zlecenie']);
  });
});

test('Pracuj API filters candidates before limiting and returns unique relevant offers', async () => {
  const irrelevantCards = Array.from({ length: 5 }, (_, index) => `
    <div data-test="default-offer">
      <a data-test="link-offer-title" href="https://www.pracuj.pl/praca/telefoniczny-doradca-${index}-oferta,oferta,${index}">Telefoniczny doradca ${index}</a>
      <div data-test="offer-additional-info-1">Umowa o pracę, Umowa zlecenie</div>
    </div>`);
  const relevantCards = Array.from({ length: 35 }, (_, index) => {
    const id = index + 1;
    return `
    <div data-test="default-offer">
      <a data-test="link-offer-title" href="https://www.pracuj.pl/praca/student-zlecenie-${id}-oferta,oferta,${id}">Student zlecenie ${id}</a>
      <div data-test="offer-additional-info-1">Umowa zlecenie dla studenta</div>
    </div>`;
  });
  const cards = [
    ...irrelevantCards,
    relevantCards[0],
    relevantCards[0],
    ...relevantCards.slice(1),
  ];
  const html = `<!doctype html><html><body><div data-test="section-offers">
    ${cards.join('')}
  </div></body></html>`;

  await withServer({
    apiKey: '',
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      text: async () => html,
    }),
  }, async (baseUrl) => {
    const res = await postSearch(baseUrl, {
      query: 'umowa zlecenie student',
      mode: 'offers',
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.results.length, 30);
    assert.equal(new Set(data.results.map((result) => result.url)).size, 30);
    assert.ok(data.results.every((result) => (
      result.title.startsWith('Student zlecenie ')
      && result.url.includes('student-zlecenie-')
    )));
  });
});

test('DuckDuckGo and Pracuj API timeouts return safe 504 responses', async () => {
  await withServer({
    apiKey: '',
    fetchImpl: pendingFetch,
    fetchTimeoutMs: 10,
  }, async (baseUrl) => {
    for (const body of [
      { query: 'student' },
      { query: 'student', mode: 'offers' },
    ]) {
      const res = await postSearch(baseUrl, body);
      assert.equal(res.status, 504);
      const data = await res.json();
      assert.equal(data.ok, false);
      assert.equal(data.errorCode, 'UPSTREAM_TIMEOUT');
    }
  });
});

test('DuckDuckGo and Pracuj API report provider challenges', async () => {
  await withServer({
    apiKey: '',
    fetchImpl: async () => ({
      ok: true,
      status: 202,
      text: async () => '<html><body>Anomaly</body></html>',
    }),
  }, async (baseUrl) => {
    for (const body of [
      { query: 'student', mode: 'job' },
      { query: 'student', mode: 'offers' },
    ]) {
      const res = await postSearch(baseUrl, body);
      assert.equal(res.status, 503);
      const data = await res.json();
      assert.equal(data.ok, false);
      assert.equal(data.errorCode, 'SEARCH_PROVIDER_CHALLENGE');
    }
  });
});