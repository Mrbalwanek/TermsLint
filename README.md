# TermsLint

TermsLint is a decision-support tool for students in Poland. Paste a job offer in Polish or English and it will show you what is missing, which details are worth another look, and how the configured ZUS and PIT rules apply. It does not guess missing information or make a legal decision for you.

There is also a scholarship checker with a clearly labelled local PLN simulation, plus a separate US College Plan module powered by GradBuddy.

TermsLint was created for the **Cosmo Hacks 2026** hackathon (Middle/High School Division) to help students and their communities make more informed decisions about work and education.

> **A quick but important note:** TermsLint is decision support, not legal, tax, or financial advice. `no_flags_found` does **not** mean that an offer is safe or legally verified — it only means that none of the configured checks found a flag or missing/unknown result. Always confirm the final terms with the employer and official sources.

## For judges

- **Problem:** Students and other first-time workers in Poland often receive incomplete or ambiguous job offers. They need a quick way to identify missing contract/pay details, ambiguous rates, and items that require professional or employer review without treating an automated result as legal advice.
- **Users:** Pupils and university students, people looking for their first part-time job, and classmates or mentors helping them compare offers. The interface supports English and Polish; source quotations remain in their original language.
- **Architecture:** The browser UI is in `public/`. `src/parser.js` and `src/engine.js` provide deterministic parsing and rule evaluation using `rules/pl.json`. The optional Node.js server in `server.js` provides public-link/search fetching; it does not make legal verdicts with an LLM. Optional saving stays in browser `localStorage`.
- **Earlier work:** The project began with the MVP problem statement in `SPEC.md` and a deterministic Polish rule engine, then added the responsive EN/PL interface, scholarship checker, public-link/search backend, and automated tests. See `SPEC.md` and the repository history for the project trail.
- **Tests:** `npm test` covers parsing, date-aware rules, ZUS/PIT uncertainty, scholarships, server safety, and provider parsing. `npm run test:ui` covers the browser flow, including synthetic `unknown`/`needs_review` examples, scholarship status/deadline colors, aligned context controls, scholarship search clearing without source switching, scroll-stable pagination, the scholarship clear/reset action, and manual-text recovery when search or link APIs return a provider challenge. Tests use mocks and do not require Firecrawl credits.
- **Limitations:** This is a configured decision-support checklist, not a complete legal, tax, or financial audit. Missing context produces `unknown` or `needs_review` instead of a guessed answer. Provider challenges do not block the manual **Text** flow. See [Legal review and uncertainty](./LEGAL_REVIEW.md) for the checked sources and the remaining verification scope.

## What you can do

### Job Offers

Search the web, open a public link, or paste offer text. TermsLint parses the offer, applies date-aware rules, and shows the exact quotes and review flags behind its findings.

### Scholarships

Search for, fetch, or paste scholarship text and regulations. The app extracts deadlines, required documents, GPA and eligibility cues. An optional payout-period selector shows amounts found without multiplying them, or calculates a separate local PLN estimate using 10, 12, or a custom number of months for monthly PLN evidence.

### US College Plan

Request a plan through GradBuddy. This module is intentionally separate from Polish pay and scholarship data.

The interface also includes:

- Search, public-link, and manual-text options.
- English and Polish labels, while keeping source quotations in their original language.
- Polite, copy-paste employer message templates based on triggered flags — no AI writing required.
- Optional saving in your browser with `localStorage`, plus an Offer A vs Offer B comparison. Saving is off by default, keeps at most 10 offers, and never sends them to a server database.

The current version includes the Polish rule configuration and offer engine, separate ZUS/PIT checks, the responsive EN/PL web UI, safe public-link fetching, Pracuj.pl search with a general web fallback, scholarship evaluation, GradBuddy, and browser-only saving/comparison. The detailed technical contract is in [SPEC.md](./SPEC.md).

## Tech stack

- JavaScript for the Node.js backend and browser HTML/CSS/JS modules.
- Node.js **18 or newer**.
- Tests with the built-in `node --test` runner.
- No backend npm dependencies are required; external HTTP services are optional or separately configured.
- Rules live in `rules/pl.json`, and the browser entry point is `public/index.html`.

## Run it locally

### Set up the environment

Copy `.env.example` to `.env` and edit the copy. Never commit `.env`.

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

The example file contains a blank `FIRECRAWL_API_KEY` and `PORT=3000`.

Firecrawl is optional. If you add a key, general `web`/`job`/`scholarship` searches use Firecrawl `/v2/search`, and URL fetching uses `/v2/scrape`. Without a key, general search uses the public DuckDuckGo HTML endpoint and fetching uses the server’s direct public-page reader. DuckDuckGo continuation forms are followed with their `vqd` offset, with one delayed retry for a transient challenge; if that transport fails, the optional Jina Reader fallback can read the same public no-JS page (the query is sent to that third-party reader only in this fallback). Persistent provider blocks return a safe error rather than fabricated results. Pracuj.pl Job Offers search (`offers`) parses Pracuj.pl directly and does not call Firecrawl. GradBuddy is a separate external service used only by the US College Plan module.

### Test and start

```bash
npm test
npm start
```

Then open `http://localhost:3000/public/index.html`, or just the server root, which redirects there. That page is the current three-tab dashboard — Job Offers, Scholarships, and US College Plan — with Search/Link/Text source options.

The default port is `3000`. On Bash, choose another port with:

```bash
PORT=3010 npm start
```

On Windows PowerShell:

```powershell
$env:PORT="3010"; npm.cmd start
```

Keep the server terminal open while you use the app.

## Deploy to Vercel

The repository includes a Vercel configuration, a catch-all Node.js handler in `api/[...path].js`, and the `npm run build:vercel` build script. The build publishes the UI at the output root and also keeps `/public/...` compatibility paths, while copying `src` and `rules` for browser imports. The local `npm start` workflow remains supported.

After these changes are committed and pushed:

1. Import the GitHub repository in Vercel and choose the Node.js runtime. The included `vercel.json` sets the install, build, and output settings; confirm them if the dashboard shows overrides.
2. Add `FIRECRAWL_API_KEY` under **Project → Settings → Environment Variables** if you want Firecrawl. It is optional; without a key, the existing public fallbacks remain available.
3. Deploy and check `/api/health`, the root URL, and the Search, Link, and Text flows. In the Vercel build, `/` serves the UI directly without a redirect; `/public/index.html` remains available for compatibility. The local Node.js server still redirects its root to `/public/index.html`.

For a local Vercel-compatible check with Node.js 22, run `npx vercel dev`. The API rate limiter is in memory and is best-effort across serverless instances; strict global rate limiting would require a shared store.

## Using the app

### Job Offers

1. Pick **Search**, **Link**, or **Text**.
2. For search, try a query such as `umowa zlecenie student`. The UI tries Pracuj.pl first and uses the general job index if that search fails or returns no offers.
3. Choose **Load & check** on a result. If fetching fails, use **Open page** or **Paste text manually** instead.
4. Add the work-start and other requested context, then run the check.
5. Review missing fields, exact quotes, ZUS/PIT results, and any overrides before deciding.

You can enter an exact work-start date or an approximate period. Approximate periods produce review information rather than pretending to know an exact date.

### Scholarships

1. Choose **Search**, **Link**, or **Text** and provide the scholarship text or regulations.
2. Add the reference date and any optional age, GPA, education status, and simulation months.
3. Evaluate the scholarship and review deadlines, documents, eligibility cues, and the separate **Local PLN Simulation**.

The simulation is only an estimate and is never mixed with US college data.

### US College Plan

Open **US College Plan**, choose an example university or enter a custom college ID, fill in the form, and request a plan. Review the returned explanation and official GradBuddy link. Polish offer and scholarship data are not used here.

## Backend API

The server exposes JSON endpoints under `/api` and serves static files from `public`, `src`, and `rules`.

| Endpoint | What it does |
| --- | --- |
| `GET /api/health` | Returns `{ "ok": true, "firecrawlConfigured": boolean }` without exposing the key. |
| `POST /api/search-web` | Searches the web or Pracuj.pl. Accepts `{ "query": "...", "mode": "web" }`; `mode` defaults to `web`. |
| `POST /api/fetch-url` | Fetches a public HTTP(S) URL and returns readable text with source metadata. Accepts `{ "url": "https://example.com/offer" }`. |
| `POST /api/gradbuddy-plan` | Sends a US college plan request to GradBuddy and returns the validated response with `ok: true`. |

### Search modes

`POST /api/search-web` supports:

| Mode | What happens |
| --- | --- |
| `web` | The existing general-web search, without job/scholarship classification. |
| `offers` | Parses public Pracuj.pl offer cards, filters loosely related multi-term results, and returns clean offer URLs. |
| `job` | Searches a general job index with a short `oferta pracy` query and labels results as `likely_listing`, `search_list`, or `article_or_info`. Aggregator/search-list pages remain in the API results, ranked below individual offers with a clear search-list label. In the Job Offers UI they are optional behind a “Show aggregate pages” toggle; aggregator-only results show refinement guidance instead of a wall of cards. |
| `scholarship` | Searches a general scholarship index with the same labels; PDF and `/aktualnosci/` results are preserved. |

Results look like `{ title, url, description, category? }`. Each mode examines up to 60 normalized candidates, deduplicates them, and returns at most 30 real provider results. `offers` removes generic job words, urgent markers, and the 2026/2027 search years from the Pracuj query before fetching, then examines up to 60 Pracuj.pl candidates and filters loosely related multi-term cards without requiring those noise words in the card text. It returns at most 30 relevant results. DuckDuckGo pagination can examine up to six pages; sponsored cards, private/login-walled URLs, and duplicates are excluded. Missing results are never replaced with synthetic cards. In the browser, Job Offers uses `offers` first and `job` only as a fallback.

For example:

```bash
curl -X POST http://localhost:3000/api/search-web \
  -H 'Content-Type: application/json' \
  -d '{\"query\":\"student\",\"mode\":\"job\"}'
```

### URL fetching

A successful fetch includes fields such as:

```json
{
  "ok": true,
  "sourceMode": "live",
  "sourceUrl": "https://example.com/offer",
  "fetchedAt": "2026-01-01T12:00:00.000Z",
  "rawText": "Readable offer text..."
}
```

Direct fetching without Firecrawl may also include `sourceProvider: "direct"`. With Firecrawl, the server requests markdown from `/v2/scrape`.

### GradBuddy

The US College Plan form sends a `person` object with `college`, `major`, `degree_type`, `state`, `family_income`, and `parent_contribution`; an optional `partner` string is also accepted. The backend forwards it to `https://plan.gradbuddy.io/v1/plan`, checks the response, and only accepts an HTTPS result link.

## Safety, privacy, and sources

- `FIRECRAWL_API_KEY` stays on the server in `.env`. `.env` is Git-ignored, and `.env.example` is blank.
- URL checks block local/private/special-purpose addresses, URLs with credentials, and login-walled hosts such as Facebook, Instagram, and LinkedIn.
- DNS answers are checked for private addresses. Direct-fetch redirects are followed manually, with every hop checked again.
- Request bodies and upstream responses have size limits. Static file serving also blocks traversal and symlink escapes.
- Search-result URLs go through the same public-URL validation before being returned.
- TermsLint uses public Pracuj.pl offer cards and generic search/index endpoints. It does not call undocumented third-party private APIs.
- It does not use portal-specific scrapers/adapters for OLX, Gowork, Jooble, RocketJobs, Facebook, or similar services. Review a source’s current robots.txt, terms, and public endpoints before adding it.
- Offers are not stored on a server. Optional `localStorage` saving stays disabled until you turn it on.

Search providers can rate-limit requests, show challenges, or return unreadable pages. That is why **Open page** and **Paste text manually** remain available when fetching does not work.

## Tests and validation

```bash
npm test
npm run test:ui
```

The Node.js tests use `node --test`, injected fetch/DNS mocks, and local HTTP servers. The Playwright tests use mocked browser API responses. You do not need a real Firecrawl key or credits.

Current version: **142/142 Node.js tests passing** and **23/23 Playwright browser tests passing**. Coverage includes offer parsing and overrides, date and birthday boundaries, minimum-wage rules, ZUS/PIT matrices, exact quotes, scholarship evaluation, real-listing income/range/document/eligibility and missing-context parsing, scholarship status/deadline colors, aligned context controls, scholarship search clearing without source switching, scroll-stable pagination, scholarship clear/reset, GradBuddy, server/SSRF protections, search classification/filtering (aggregator/search-list pages are retained in the API and ranked below concrete offers, with an optional UI toggle), pre-fetch Pracuj query cleaning and year/generic-word-tolerant relevance filtering, three-card pagination, 220-character result descriptions, aggregator/search-list labeling in scholarship mode, and UI token checks.

Chromium smoke checks with mocked API responses also cover Pracuj-first search, fallback search, filtering, fetch-failure recovery, and truthful empty states. During validation, real API probes returned HTTP 200 with 30 unique results for `web`, `job`, `offers`, and `scholarship` queries; provider result counts can vary when an upstream page is unavailable.

## AI disclosure

AI helped with planning, implementation, edge-case review, and tests, including contract types, 2026 vs 2027 wage thresholds, and ZUS vs PIT rules. TermsLint itself does not use an LLM to make legal verdicts.

TermsLint remains decision support, not legal, tax, or financial advice.