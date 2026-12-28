TermsLint
A rule-based job offer checker for students in Poland.

TermsLint checks pasted job offer text (Polish or English) against explicit, date-aware rules, including Poland's 2026 vs 2027 minimum wage thresholds and separate contract types: uop, zlecenie, dzielo, b2b. It highlights exact quotes to double-check, separates missing-field warnings from text-matched rules, evaluates ZUS and PIT conditions separately, and avoids guessing missing user context.

TermsLint was created for the Cosmo Hacks 2026 hackathon to help students and their local community better understand job offers and make more informed decisions.

Disclaimer: TermsLint is intended as decision support for everyday use — it is not legal, tax, or financial advice. no_flags_found does not mean an offer is safe or legally verified; it only means none of the configured rules matched. Always confirm final terms with the employer and official sources.

Status
 Repo setup & MVP specification (
SPEC.md
)
 Polish rule configuration, parser, deterministic rule engine and tests
 Web UI (HTML/CSS/JS) and design-token checks
 Copy-paste polite employer message templates (no AI)
 EN / PL UI toggle (source quotes stay in original language)
 Optional browser-only saving (localStorage) + Compare Offer A vs B
 Node.js backend + Firecrawl /v2/scrape API, with SSRF and path-traversal protections
 Paste-a-public-URL field in the UI (optional next step)
 Scholarship linter + clearly labeled local PLN simulation
 Separate US College Comparison via GradBuddy API
Stack
Language: JavaScript (Node.js + HTML/CSS/JS)
Tests: Built-in node --test; the backend uses only Node built-in modules
Run locally
Requires Node.js 18 or newer.

Copy 
.env.example
 to .env.
Edit .env locally and add your own Firecrawl API key. Never commit .env.
Run the tests and start the server:
Bash

npm test
npm start
The server uses PORT (default 3000). Choose another free port if needed, for example:

Bash

PORT=3010 npm start
Backend API
GET /api/health reports whether Firecrawl is configured on the server.
POST /api/fetch-url accepts a public HTTP(S) URL and returns readable markdown plus sourceMode: "live", sourceUrl, and fetchedAt.
FIRECRAWL_API_KEY stays server-side in .env; 
.env.example
 is blank and safe to commit.
Tests use injected mocks and local servers, so they consume zero Firecrawl credits.
The paste-public-URL field is not wired into the UI yet; pasted offer text remains supported.
AI Disclosure
Updated as the project progresses.

Used AI to help plan requirements, implement deterministic rules, UI and backend, catch edge cases (contract types, 2026 vs 2027 wage thresholds, ZUS vs PIT rules), and review tests. TermsLint remains decision support, not legal, tax, or financial advice.
Validation: locally, 54/54 tests passed (including cross-year wage and birthday boundaries), Chromium UI checks passed, and mocked backend checks used no real key or credits.