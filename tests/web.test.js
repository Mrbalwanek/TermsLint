import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeEntities, htmlToText, parseDuckDuckGoResults } from '../src/web.js';

test('HTML fallback removes executable content and preserves readable offer text', () => {
  const text = htmlToText(`<!doctype html><html><head><style>secret</style><script>alert(1)</script></head>
    <body><h1>Oferta</h1><p>Umowa zlecenie &amp; 35 zł brutto/h</p><ul><li>18+</li><li>bezpłatny dzień próbny</li></ul></body></html>`);
  assert.match(text, /Umowa zlecenie & 35 zł brutto\/h/);
  assert.match(text, /bezpłatny dzień próbny/);
  assert.doesNotMatch(text, /alert|secret|<script/);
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