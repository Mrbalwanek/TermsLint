import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildJobSearchQuery,
  buildPracujSearchQuery,
  classifySearchResults,
  decodeEntities,
  filterRelevantSearchResults,
  filterSearchResults,
  htmlToText,
  parseDuckDuckGoResults,
  parseDuckDuckGoNextPage,
  parsePracujJobOffers,
  trimRelatedListings,
} from '../src/web.js';

test('HTML fallback and related-listing trimming preserve readable offer text', () => {
  const text = htmlToText(`<!doctype html><html><head><style>secret</style><script>alert(1)</script></head>
    <body><h1>Oferta</h1><p>Umowa zlecenie &amp; 35 zł brutto/h</p><ul><li>18+</li><li>bezpłatny dzień próbny</li></ul></body></html>`);
  assert.match(text, /Umowa zlecenie & 35 zł brutto\/h/);
  assert.match(text, /bezpłatny dzień próbny/);
  assert.doesNotMatch(text, /alert|secret|<script/);

  const mainOffer = 'Umowa zlecenie, stawka 31,40–35 zł brutto/h';
  const withRelated = `${mainOffer}\n### Więcej od tego ogłoszeniodawcy\nUmowa o pracę, 4 000 zł miesięcznie`;
  assert.deepEqual(trimRelatedListings(withRelated), { text: mainOffer, trimmed: true });
  assert.deepEqual(trimRelatedListings(`Offer\n**Podobne ogłoszenia**\nOther job`), {
    text: 'Offer',
    trimmed: true,
  });
  assert.deepEqual(trimRelatedListings(`Offer\n### **Podobne ogłoszenia** ###\nOther job`), {
    text: 'Offer',
    trimmed: true,
  });
  assert.equal(trimRelatedListings('Offer mentioning similar jobs in its description').trimmed, false);
  assert.equal(trimRelatedListings(mainOffer).trimmed, false);
});

test('live related-listing trimming recognizes Pracuj heading variants', () => {
  const mainOffer = 'Giganci Programowania: umowa o dzieło, 35,00–150,00 zł brutto/godz.';
  const otherOffers = 'Umowa o pracę, 2 400 zł miesięcznie\n166 zł/h';
  for (const heading of [
    '## Sprawdź podobne oferty:',
    'Podobne oferty pracy',
    '## Inne oferty tego pracodawcy:',
    'Więcej ofert pracy',
    '## More jobs like this:',
  ]) {
    assert.deepEqual(
      trimRelatedListings(`${mainOffer}\n${heading}\n${otherOffers}`),
      { text: mainOffer, trimmed: true },
      heading,
    );
  }
});

test('DuckDuckGo fallback unwraps redirects and pairs titles with snippets', () => {
  const html = `<!doctype html><html><body><div class="result">
    <a class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fexample.com%2Fjob%3Fa%3D1%26b%3D2&amp;rut=abc">Offer &amp; terms</a>
    <a class="result__snippet" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fexample.com%2Fjob">Pay &lt; 20 PLN</a>
    </div></body></html>`;
  assert.deepEqual(parseDuckDuckGoResults(html), [{
    title: 'Offer & terms',
    url: 'https://example.com/job?a=1&b=2',
    description: 'Pay < 20 PLN',
  }]);
  assert.equal(parseDuckDuckGoResults('<html><body>captcha</body></html>'), null);
  assert.equal(decodeEntities('&#x1F600;'), '😀');
});

test('DuckDuckGo parser excludes sponsored cards and reads the continuation form', () => {
  const html = `<!doctype html><html><body>
    <div class="result result--ad">
      <a class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fduckduckgo.com%2Fy.js%3Fad_domain%3Dexample.com">Sponsored</a>
      <a class="result__snippet" href="#">Advertisement</a>
    </div>
    <div class="result">
      <a class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fexample.com%2Fjob">Organic offer</a>
      <a class="result__snippet" href="#">Real offer terms</a>
    </div>
    <form action="/html/" method="post">
      <input type="hidden" name="q" value="student jobs">
      <input type="hidden" name="s" value="10">
      <input type="hidden" name="nextParams" value="">
      <input type="hidden" name="v" value="l">
      <input type="hidden" name="o" value="json">
      <input type="hidden" name="dc" value="11">
      <input type="hidden" name="api" value="d.js">
      <input type="hidden" name="vqd" value="test-vqd">
      <input type="hidden" name="kl" value="wt-wt">
      <input type="submit" value="Next">
    </form>
  </body></html>`;
  assert.deepEqual(parseDuckDuckGoResults(html), [{
    title: 'Organic offer',
    url: 'https://example.com/job',
    description: 'Real offer terms',
  }]);
  assert.deepEqual(parseDuckDuckGoNextPage(html), {
    q: 'student jobs',
    s: '10',
    nextParams: '',
    v: 'l',
    o: 'json',
    dc: '11',
    api: 'd.js',
    vqd: 'test-vqd',
    kl: 'wt-wt',
  });
  assert.equal(parseDuckDuckGoNextPage('<html><body>No results</body></html>'), null);
});

test('Pracuj parser returns offer cards and filters non-offer links', () => {
  const html = `<!doctype html><html><body>
    <div data-test="section-offers">
      <div data-test="default-offer">
        <h2 data-test="offer-title"><a data-test="link-offer-title" href="https://www.pracuj.pl/praca/example-oferta,oferta,123?s=tracking">Example &amp; Co</a></h2>
        <div data-test="offer-salary">35 zł brutto / godz.</div>
        <h3 data-test="text-company-name">Example &amp; Co</h3>
        <h4 data-test="text-region">Warszawa</h4>
        <ul><li data-test="offer-additional-info-0">Umowa zlecenie</li></ul>
      </div>
      <div data-test="default-offer">
        <h2 data-test="offer-title"><a data-test="link-offer-title" href="https://www.pracuj.pl/praca/second-oferta,oferta,456">Second offer</a></h2>
        <h3 data-test="text-company-name">Second company</h3>
        <h4 data-test="text-region">Kraków</h4>
      </div>
      <a data-test="link-company-profile" href="https://pracodawcy.pracuj.pl/company/123">Company profile</a>
    </div>
  </body></html>`;
  assert.deepEqual(parsePracujJobOffers(html), [
    {
      title: 'Example & Co',
      url: 'https://www.pracuj.pl/praca/example-oferta,oferta,123',
      description: 'Example & Co · Warszawa · 35 zł brutto / godz. · Umowa zlecenie',
    },
    {
      title: 'Second offer',
      url: 'https://www.pracuj.pl/praca/second-oferta,oferta,456',
      description: 'Second company · Kraków',
    },
  ]);
  assert.deepEqual(parsePracujJobOffers('<html><body><div data-test="section-offers"></div></body></html>'), []);
  assert.equal(parsePracujJobOffers('<html><body>captcha</body></html>'), null);
  assert.equal(parsePracujJobOffers('<html><body><p>Not a job board</p></body></html>'), null);
});

test('job fallback uses one general index query and deterministic listing classification', () => {
  const query = buildJobSearchQuery('student');
  assert.equal(query, 'student oferta pracy');
  assert.equal(query.includes('site:'), false);
  assert.equal(query.includes('-poradnik'), false);

  const results = classifySearchResults([
    { title: 'Poradnik', url: 'https://example.com/poradnik', description: 'Jak napisać CV' },
    { title: 'Pracuj offer', url: 'https://www.pracuj.pl/praca/student-oferta,oferta,123', description: 'Umowa zlecenie' },
    { title: 'Other opening', url: 'https://example.com/opening', description: 'Student job offer' },
    { title: 'General information', url: 'https://example.com/info', description: 'Company information' },
  ], 'job');
  assert.deepEqual(results.map((result) => result.title), [
    'Pracuj offer',
    'Other opening',
    'Poradnik',
    'General information',
  ]);
  assert.deepEqual(results.map((result) => result.category), [
    'likely_listing',
    'likely_listing',
    'article_or_info',
    'article_or_info',
  ]);
  assert.equal(classifySearchResults([
    { title: 'Kierowca', url: 'https://example.com/oferta/123', description: '' },
  ], 'job')[0].category, 'likely_listing');
  assert.equal(classifySearchResults([
    { title: 'Scholarship article', url: 'https://example.com/article', description: 'Scholarship' },
  ], 'scholarship')[0].category, 'article_or_info');
});

test('job classification labels search lists below individual offers', () => {
  const results = classifySearchResults([
    { title: 'Poradnik', url: 'https://example.com/poradnik', description: 'Jak napisać CV' },
    {
      title: 'Praca w Warszawie – Aktualne oferty pracy',
      url: 'https://pl.jooble.org/jobs/warszawa',
      description: '25 różnych ogłoszeń',
    },
    {
      title: 'Student offer',
      url: 'https://www.pracuj.pl/praca/student-oferta,oferta,123',
      description: 'Umowa zlecenie',
    },
    { title: 'Jobs in Warsaw', url: 'https://example.com/jobs?q=student', description: '' },
    { title: 'Warsaw category', url: 'https://example.com/praca/warszawa', description: '' },
  ], 'job');

  assert.deepEqual(results.map((result) => result.title), [
    'Student offer',
    'Praca w Warszawie – Aktualne oferty pracy',
    'Jobs in Warsaw',
    'Warsaw category',
    'Poradnik',
  ]);
  assert.deepEqual(results.map((result) => result.category), [
    'likely_listing',
    'search_list',
    'search_list',
    'search_list',
    'article_or_info',
  ]);
  assert.equal(classifySearchResults([{
    title: 'Kierowca',
    url: 'https://example.com/oferta/123',
    description: '',
  }], 'job')[0].category, 'likely_listing');
  assert.equal(classifySearchResults([{
    title: 'Praca',
    url: 'https://jooble.pl/praca',
    description: '',
  }], 'job')[0].category, 'search_list');

  const marketplacePages = [
    {
      title: 'Praca IT w Warszawie - oferty Styczeń 2027',
      url: 'https://bulldogjob.pl/companies/jobs/s/city,Warszawa',
      description: '',
    },
    {
      title: 'Praca Warszawa - 25555 ofert pracy w Warszawie',
      url: 'https://www.nuzle.pl/warszawa.html',
      description: '',
    },
    {
      title: 'Praca Warszawa, Polska - 738 ofert pracy',
      url: 'https://www.crawljobs.com/pl/praca-miasto/pl/warszawa',
      description: '',
    },
    {
      title: 'Praca w mieście Warszawa - WorkOpus',
      url: 'https://workopus.com.pl/pl/praca/miasto/warszawa',
      description: 'Na tej stronie znajdziesz 3 aktualnych ofert pracy',
    },
    {
      title: 'Praca w Warszawie',
      url: 'https://flagma.pl/vacancies/warszawa/',
      description: '108 868 ofert pracy',
    },
    {
      title: 'Praca Raz W Tygodniu - Warszawa | Grudzień 2026',
      url: 'https://megapraca.pl/praca-raz-w-tygodniu/warszawa',
      description: '392 dostępnych ofert pracy',
    },
    {
      title: 'Praca Job Offers - Warszawa | Grudzień 2026 | Pilne Oferty',
      url: 'https://megapraca.pl/praca-job-offers/warszawa',
      description: '31 dostępnych ofert pracy',
    },
    {
      title: 'Praca warszawa (zarobki na poziomie 16.000-20.000 ...',
      url: 'https://www.pracuj.pl/praca/warszawa%20(zarobki%20na%20poziomie%2016.000-20.000%20miesiecznie);wp',
      description: '',
    },
    {
      title: 'Oferta pracy - Wojewódzki Urząd Pracy w Warszawie - Wortal PSZ',
      url: 'https://wupwarszawa.praca.gov.pl/dla-bezrobotnych-i-poszukujacych-pracy/posrednictwo-pracy/oferta-pracy',
      description: '',
    },
  ];
  const classifiedMarketplacePages = classifySearchResults(marketplacePages, 'job');
  for (const result of classifiedMarketplacePages) {
    assert.equal(result.category, 'search_list', result.url);
  }
  assert.equal(classifySearchResults([{
    title: 'Student offer',
    url: 'https://www.pracuj.pl/praca/student-oferta,oferta,123',
    description: 'Umowa zlecenie',
  }], 'job')[0].category, 'likely_listing');
});

test('job classification keeps tax explainers out of likely listings', () => {
  const [result] = classifySearchResults([{
    title: 'Umowa zlecenie dla studenta 2026: ZUS, PIT i kwota na rękę',
    url: 'https://studentwpracy.pl/umowa-zlecenie-student.html',
    description: 'Sprawdź wyliczenie wynagrodzenia.',
  }], 'job');
  assert.equal(result.category, 'article_or_info');

  const [minimumWageArticle] = classifySearchResults([{
    title: 'Minimalne wynagrodzenie za pracę od 1 stycznia 2027 r. oraz ...',
    url: 'https://www.praca.gov.pl/oferta-pracy/minimalne-wynagrodzenie-2027',
    description: 'Minimalne wynagrodzenie będzie wynosić 4 950 zł. Jak zgłosić ofertę pracy do Urzędu Pracy?',
  }], 'job');
  assert.equal(minimumWageArticle.category, 'article_or_info');

  const [manpowerSearchList] = classifySearchResults([{
    title: 'Praca Warszawa | Znajdź pracę w Warszawie z ...',
    url: 'https://www.manpower.pl/praca-w-warszawie',
    description: 'Sprawdź aktualne oferty pracy w mieście Warszawa.',
  }], 'job');
  assert.equal(manpowerSearchList.category, 'search_list');
});

test('Pracuj relevance filtering rejects unrelated cards without reducing single-term recall', () => {
  const byTitle = {
    title: 'Student offer',
    url: 'https://www.pracuj.pl/praca/student-oferta,oferta,123',
    description: 'Example company',
  };
  const byText = {
    title: 'Opening',
    url: 'https://www.pracuj.pl/praca/opening-oferta,oferta,456',
    description: 'Umowa zlecenie dla studenta',
  };
  const unrelated = {
    title: 'Telefoniczny doradca',
    url: 'https://www.pracuj.pl/praca/telefoniczny-doradca,oferta,789',
    description: 'Umowa o pracę, Umowa zlecenie',
  };
  assert.deepEqual(
    filterRelevantSearchResults([unrelated, byTitle, byText], 'umowa zlecenie student'),
    [byTitle, byText],
  );
  assert.deepEqual(filterRelevantSearchResults([unrelated], 'student'), [unrelated]);
});

test('Pracuj relevance filtering ignores job noise and search years', () => {
  assert.equal(buildPracujSearchQuery('praca warszawa 2027'), 'warszawa');
  assert.equal(buildPracujSearchQuery('pilne praca warszawa 2026'), 'warszawa');
  assert.equal(buildPracujSearchQuery('kasjer Warszawa'), 'kasjer warszawa');

  const warsawOffer = {
    title: 'Konsultant w sklepie',
    url: 'https://www.pracuj.pl/praca/konsultant-warszawa-oferta,oferta,123',
    description: 'Example company',
  };
  const unrelated = {
    title: 'Telefoniczny doradca',
    url: 'https://www.pracuj.pl/praca/telefoniczny-doradca-oferta,oferta,789',
    description: 'Umowa o pracę, Umowa zlecenie',
  };

  for (const query of [
    'praca warszawa 2027',
    'praca warszawa 2026',
    'pilne praca warszawa 2027',
  ]) {
    assert.deepEqual(
      filterRelevantSearchResults([unrelated, warsawOffer], query),
      [warsawOffer],
      query,
    );
  }
});

test('scholarship classification keeps PDF and aktualnosci documents and filtering is optional', () => {
  const results = classifySearchResults([
    { title: 'Poradnik o stypendiach', url: 'https://example.com/poradnik', description: 'Jak napisać wniosek' },
    { title: 'Wzór wniosku', url: 'https://example.com/regulamin.pdf', description: 'Regulamin stypendialny' },
    { title: 'Nowe stypendia', url: 'https://example.com/aktualnosci/stypendia', description: 'Aktualności' },
    { title: 'Official scholarship', url: 'https://example.com/scholarship', description: 'Application regulations' },
  ], 'scholarship');
  const byUrl = new Map(results.map((result) => [result.url, result.category]));
  assert.equal(byUrl.get('https://example.com/regulamin.pdf'), 'likely_listing');
  assert.equal(byUrl.get('https://example.com/aktualnosci/stypendia'), 'likely_listing');
  assert.equal(byUrl.get('https://example.com/poradnik'), 'article_or_info');

  const visible = filterSearchResults(results, { hideArticlesOrInfo: true });
  assert.equal(visible.some((result) => result.url.endsWith('/poradnik')), false);
  assert.ok(visible.some((result) => result.url.endsWith('.pdf')));
  assert.ok(visible.some((result) => result.url.includes('/aktualnosci/')));
  assert.equal(filterSearchResults(results).length, results.length);
});