// Small, dependency-free helpers for the optional web-input fallback.
// These functions only parse data returned by a provider; they never execute
// provider-supplied markup or scripts.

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

function duckDuckGoTarget(rawHref) {
  const href = decodeEntities(rawHref).trim();
  if (!href) return '';
  try {
    const parsed = new URL(href, 'https://duckduckgo.com');
    const isRedirect = /(^|\.)duckduckgo\.com$/i.test(parsed.hostname)
      && parsed.pathname.startsWith('/l/');
    const target = isRedirect ? parsed.searchParams.get('uddg') : '';
    return target || href;
  } catch {
    return '';
  }
}

function htmlAttribute(attributes, name) {
  const match = attributes.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return match ? decodeEntities(match[1] ?? match[2] ?? match[3] ?? '') : '';
}

// DuckDuckGo's HTML result page is used only as a no-key fallback. Pair title
// and snippet anchors by their result order and unwrap its uddg redirect links.
export function parseDuckDuckGoResults(html) {
  if (typeof html !== 'string' || !/<html\b/i.test(html)) return null;
  const hasResultAnchors = /class=["'][^"']*result__a/i.test(html);
  if (!hasResultAnchors && /(?:captcha|challenge|anomaly|verify your browser)/i.test(html)) return null;

  const titles = [];
  const snippets = [];
  for (const match of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)) {
    const classes = htmlAttribute(match[1], 'class');
    if (/(?:^|\s)result__a(?:\s|$)/.test(classes)) {
      titles.push({
        title: htmlToText(match[2]),
        url: duckDuckGoTarget(htmlAttribute(match[1], 'href')),
      });
    }
    if (/(?:^|\s)result__snippet(?:\s|$)/.test(classes)) {
      snippets.push(htmlToText(match[2]));
    }
  }
  if (titles.length === 0) {
    return /result__a|No results|Bra[kk] wynik/i.test(html) ? [] : null;
  }

  const seenUrls = new Set();
  const results = [];
  for (let index = 0; index < titles.length && results.length < 20; index += 1) {
    const item = titles[index];
    if (!item.url || seenUrls.has(item.url)) continue;
    seenUrls.add(item.url);
    results.push({
      title: item.title || item.url,
      url: item.url,
      description: snippets[index] || '',
    });
  }
  return results;
}