# TermsLint

A planned rule-based job offer checker for students in Poland.

TermsLint will check pasted job offer text (Polish or English) against explicit, date-aware rules (including Poland's 2026 vs 2027 minimum wage thresholds and separate contract types: `uop`, `zlecenie`, `dzielo`, `b2b`). It is planned to highlight exact quotes to double-check, separate missing-field warnings from text-matched rules, evaluate ZUS and PIT conditions separately, and avoid guessing missing user context.

> **Disclaimer:** TermsLint is intended as decision support for everyday use — it is **not** legal, tax, or financial advice. `no_flags_found` does **not** mean an offer is safe or legally verified; it only means none of the configured rules matched. Always confirm final terms with the employer and official sources.

## Status
- [x] Repo setup & MVP specification (`SPEC.md`)
- [ ] Phase 1: Verify official sources & add `rules/pl.json`, parser, rule engine, deterministic tests
- [ ] Phase 1: Web UI (`HTML/CSS/JS`) + design token check (`tokens.css`)
- [ ] Later: Copy-paste polite employer message templates (no AI)
- [ ] Later: EN / PL UI toggle (quotes stay in original language)
- [ ] Later: Optional browser-only saving (`localStorage`) + Compare Offer A vs B
- [ ] Later: Public URL fetching via Node.js backend + Firecrawl (`.env`, no login sites)
- [ ] Later: Scholarship linter + clearly labeled local PLN simulation
- [ ] Later: Separate US College Comparison via GradBuddy API

## Planned Stack
- **Language:** JavaScript (`Node.js` + `HTML/CSS/JS`)
- **Tests:** Built-in `node --test`

## AI Disclosure
*Updated as the project progresses.*
- **So far (planning & docs):** Used AI to help plan requirements, catch edge cases (contract types, 2026 vs 2027 wage thresholds, ZUS vs PIT rules), and review my `SPEC.md` and `README.md` drafts.