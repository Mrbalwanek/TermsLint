# TermsLint — MVP spec (draft)

## Why I'm building this
I'm 17 and in high school in Poland. I'm looking for my first part-time job and scholarships to help pay for my education. A lot of job posts leave out the contract type, show old hourly rates, or hide "18+" / "university students only" at the bottom.

TermsLint is meant to help me check offers before I sign anything. It gives decision support, not legal, tax, or financial advice.

## Alternatives I checked before starting
- OLX / Facebook groups: good for finding offers, but they don't flag missing contract details, outdated rates, or hidden age/student limits.
- PIP / ZUS / podatki.gov.pl: official sources, just slow to check for every listing.
- AI chatbots: can hallucinate legal rules or change answers depending on the prompt.

## What the MVP does
1. The user pastes offer text in Polish or English.
2. The user enters some context. Optional fields stay `null` when the answer is unknown:
   - `workDate` (required, `YYYY-MM-DD` or an approximate work period preset) - determines which minimum wage regulation applies.
   - `payoutDate` (optional, `YYYY-MM-DD`) - used for PIT Zero age-on-payout check.
   - **Age / birthday (privacy-friendly choice):**
     - If `dateOfBirth` is provided, it is the **source of truth**: `ageYearsOnWorkDate`, `under26ForZus` (`workDate < 26thBirthday`, per art. 112 KC), and `under26ForPit` (`payoutDate <= 26thBirthday`, per art. 12 § 4 OP) are computed deterministically. Conflicting manual flags return a validation error.
     - If `dateOfBirth` is omitted, user supplies manual `ageYearsOnWorkDate` (required), `under26ForZus` (`boolean | null`), and `under26ForPit` (`boolean | null`).
   - `educationStatus`: `high_school` | `university_student` | `phd_or_postgrad` | `gap_between_degrees` | `not_a_student` | `unknown`
   - `isOwnEmployerOrBeneficiary`: `boolean | null` (covers both own `uop` employer and work performed for own employer through a third party, per art. 8 ust. 2a)
   - PIT-specific optional fields (when `null`, PIT status returns `unknown` rather than assuming eligibility):
     - `annualQualifyingIncomeWithinLimit`: `boolean | null` (<= 85,528 PLN/year combined across qualifying incomes)
     - `singleContractUpTo200PLN`: `boolean | null` (single contract <= 200 PLN gross with a non-employee -> flat 12% tax, art. 30 ust. 1 pkt 5a)
     - `isNonEmployeeContractor`: `boolean | null` (required for the small-contract flat-tax branch; distinguish a contractor from your own employer)
     - `isNonResidentFlatTax`: `boolean | null` (non-resident lump-sum case)
3. The parser finds:
   - `contractType`: `uop` (employment), `zlecenie` (mandate/service), `dzielo` (specific task), `b2b`, or `unknown`;
   - `payType`: `hourly`, `monthly`, or `unknown`;
   - `payMin` / `payMax`: the lower and upper pay bounds;
   - `grossNetExplicit`: `gross`, `net`, or `unknown`;
   - `weeklyHours`, `uopFte` (`1.0`, `0.75`, `0.5`, or `0.25`), and notable text phrases.

   The pay amount is not treated as gross until `grossNetExplicit` is known. The older names `grossMinPay` / `grossMaxPay` are accepted only as deprecated override aliases.
4. Every parsed field can be overridden manually: `contractType`, `payType`, `payMin`, `payMax`, `grossNetExplicit`, `weeklyHours`, `uopFte`, `commissionOnly`, `selfScheduled`.
   An explicit `null` clears the parsed value. Enum fields become `unknown`; numeric and boolean fields stay `null`.
5. Status meanings:
   - `no_flags_found`: `flags` and `missingFields` are empty, and neither ZUS nor PIT is `unknown`. This does **not** mean "safe" or "legally verified".
   - `needs_review`: information is missing or ambiguous, a contract/pay combination is unsupported, an info flag is present, or ZUS/PIT needs more context.
   - `red_flags`: a configured statutory minimum check found a clear mismatch for the confirmed contract type and work date.
   - Incomplete extraction (`contractType === 'unknown'`, missing pay, or missing `workDate`) cannot return `no_flags_found`. Info flags stay in `flags` and produce `needs_review`.
6. Flag and source rules:
   - Missing-field flags (`MISSING_CONTRACT_TYPE`, `MISSING_PAY`, `AMBIGUOUS_GROSS_NET`) use `quote: null`.
   - Text-matched flags (age/student limits, night work, unpaid trial, substance-over-title cues) use the exact non-empty `quote` from `rawText`.
   - Derived flags (minimum wage, unsupported combinations, and informational notes) use the exact pay quote only when pay fields were not overridden; otherwise `quote: null`.
   - `officialSourceUrl` and `effectiveFrom` come from configured rules. They are `null` for heuristic notes or missing metadata. An informational source is not legal verification.
7. Separate ZUS & PIT evaluation (both take `contractType` into account; no overconfident `gross ≈ net` claim):
   - `zus`: `{ status: 'exempt_if_conditions_met' | 'typically_applies' | 'not_applicable_standalone' | 'unknown', reasons[], sourceLaw }`
     - On `uop`: `typically_applies`.
     - On standalone `dzielo` with non-employer (`isOwnEmployerOrBeneficiary === false`): `not_applicable_standalone`.
     - On `zlecenie`: `exempt_if_conditions_met` only when `educationStatus` is `high_school` or `university_student`, `under26ForZus === true`, AND `isOwnEmployerOrBeneficiary === false`. If any required input is `null`/`unknown`, returns `unknown`.
   - `pit`: `{ status: 'exempt_if_conditions_met' | 'taxable_standard' | 'flat_12_small_contract' | 'excluded_b2b' | 'unknown', reasons[], sourceLaw }`
     - On `b2b`: `excluded_b2b`.
     - When `singleContractUpTo200PLN === true` on `zlecenie` and `isNonEmployeeContractor === true`: `flat_12_small_contract` (for this contract only; does not disable PIT Zero on other income).
     - When `under26ForPit === false`: `taxable_standard`.
     - When `under26ForPit === true`, qualifying contract, `singleContractUpTo200PLN === false`, `isNonResidentFlatTax === false`, and `annualQualifyingIncomeWithinLimit === true`: `exempt_if_conditions_met` (`educationStatus` is NOT required for PIT Zero).
     - Otherwise if any required input is `null`: `unknown`.
   - Summary note (not a guaranteed calculation): reminds user that other deductions (e.g. PPK, voluntary sickness insurance, tax costs) can affect final take-home pay.

## Data model & validation
- **Input:** `{ rawText, sourceMode: 'pasted' | 'synthetic' | 'live', sourceUrl: string | null, fetchedAt: string | null, context: { workDate, payoutDate?, dateOfBirth?, ageYearsOnWorkDate?, under26ForZus?, under26ForPit?, educationStatus, isOwnEmployerOrBeneficiary, annualQualifyingIncomeWithinLimit, singleContractUpTo200PLN, isNonEmployeeContractor, isNonResidentFlatTax }, overrides: { contractType?, payType?, payMin?, payMax?, grossNetExplicit?, weeklyHours?, uopFte?, commissionOnly?, selfScheduled? } }`
  - For `sourceMode: 'live'`, `sourceUrl` and `fetchedAt` are populated by the backend.
- **Output:** `{ status, missingFields[], flags[], parsed, effectiveOffer, statusBadges[], deductionSummary: { zus, pit, notes[] } }`

## Later stages — now implemented
- **Polite copy-paste employer message templates:** generated deterministically from triggered flags in EN or PL, with no AI. The UI includes a copy button and a manual-selection fallback when clipboard access is unavailable.
- **EN / PL UI toggle:** the interface has three tabs — Job Offers, Scholarships, and US College Plan. The Polish-data modules support Search, Link, and Text; quotes and unknown provider-provided text stay in their original language. Known GradBuddy plan explanation templates are localized with the UI.
- **Optional `Save in this browser` (`localStorage`) + `Compare Offer A vs B`:** saving is disabled by default, keeps at most 10 offers, and uses zero server storage. Comparison is factual and does not choose a winner.
- **Public URL fetching via Node.js backend + Firecrawl (`.env`, no login-walled sites):** `/api/fetch-url` also supports direct public HTML/text fetching without Firecrawl. It validates HTTP(S) URLs, blocks credentials and local/private/special-purpose addresses, rechecks DNS answers and every redirect hop, and limits request/response sizes. Failed fetches offer **Open page** and **Paste text manually** recovery.
- **Search and hybrid Jobs flow:** `/api/search-web` supports `web`, `offers`, `job`, and `scholarship`. Jobs first tries the strict Pracuj.pl `offers` parser, examines up to 60 candidates, filters loosely related multi-term cards, and returns at most 30 unique relevant offers, then uses the general job-index `job` flow only when that request fails or returns no relevant offers. The fallback uses a short `oferta pracy` query. Firecrawl is optional; without a key, general search uses the public DuckDuckGo HTML endpoint, follows its `vqd` continuation form (up to six pages), retries one transient challenge after a short delay, and can use Jina Reader as a fallback transport. Every mode normalizes/deduplicates up to 60 candidates and returns at most 30 real results; sponsored cards and private/login-walled URLs are excluded, and missing slots are never filled with synthetic data. Results are deterministically classified and ranked as `likely_listing` → `search_list` (aggregator) → `article_or_info`; aggregator/search-list pages remain in API job results with a clear search-list label. The Pracuj request itself is cleaned of generic job words, urgent markers, and the 2026/2027 search years before fetching, and relevance filtering does not require those words in card text. In the Job Offers UI, aggregate cards are optional behind a “Show aggregate pages” toggle; aggregator-only results show refinement guidance with examples such as “kasjer Warszawa” or “praca weekendowa”. Result-card descriptions are limited to 220 characters in the UI. Searches with no provider results show a truthful empty state. No separate OLX, Gowork, Jooble, RocketJobs, or Facebook scrapers are used.
- **Polish scholarship linter + optional local PLN amount estimate:** the parser extracts PL/EN deadlines, amounts/currencies, GPA, six document categories, eligibility cues, and exact evidence quotes. It separates income thresholds from payout amounts, preserves monthly ranges without inventing a single total, and avoids false document or adult-age cues from registration/deadline wording. The engine checks deadlines and available profile context without inventing eligibility. Student-only listings request missing education context and flag a non-student selection. The payout period defaults to showing PLN amounts found without multiplying them; school-year, full-year, or custom periods multiply a single unambiguous monthly PLN amount only when explicitly selected. USD/EUR amounts are not converted or mixed into the local PLN display. The scholarship UI aligns context controls, provides a Clear reset that also removes search query/results without switching the selected source, separate search-result clearing, scroll-stable pagination, and status/deadline summary tiles colored by result and remaining time.
- **Separate US College Plan via GradBuddy API:** `/api/gradbuddy-plan` forwards to `https://plan.gradbuddy.io/v1/plan`, validates the request and response envelope, and exposes safe errors and HTTPS result links. US college data is kept separate from Polish job and scholarship evaluation.
- **Safety and source limits:** public-URL/SSRF protections remain in place; robots.txt and provider terms must be reviewed before adding or changing sources. Real companies are never labelled `SCAM` or `TRAP`, demo fixtures are synthetic test data, and no LLM makes legal verdicts.

## Draft legal references for `rules/pl.json`
These are working references, not a legal verification. Check current official texts before relying on them.

- 2026 minimum wage (`4,806 PLN/mo` uop full-time; `31.40 PLN/h` covered zlecenie/services): `Dz.U. 2025 poz. 1242` (`https://dziennikustaw.gov.pl/DU/2025/1242`)
- 2027 minimum wage (`4,950 PLN/mo` uop full-time; `32.30 PLN/h` covered zlecenie/services): `Dz.U. 2026 poz. 1213` (`https://www.dziennikustaw.gov.pl/DU/2026/1213`)
- Minimum wage Act (`art. 8d ust. 1 pkt 1 & ust. 3` commission-only + self-scheduled exception): `Dz.U. 2024 poz. 1773` (`https://api.sejm.gov.pl/eli/acts/DU/2024/1773/text.html`)
- Informational `dzielo` scope note: PIP, *Formy zatrudnienia oraz podstawowe prawa i obowiązki* (`https://www.pip.gov.pl/dla-pracownikow/niezbednik-pracownika/formy-zatrudnienia-oraz-podstawowe-prawa-i-obowiazki`); this is a review source, not a legal verdict.
- ZUS (`art. 6 ust. 4`, `art. 8 ust. 2a` own employer/beneficiary, `art. 112 KC` 26th-birthday boundary): `zus.pl` URLs are stored in `rules/pl.json`; verify the current official text before relying on a rule.
- PIT Zero (`art. 21 ust. 1 pkt 148`, 85,528 PLN/yr limit, `art. 12 § 4 OP` includes 26th birthday) & small-contract flat 12% (`art. 30 ust. 1 pkt 5a` & `ust. 10`): `podatki.gov.pl` URLs are stored in `rules/pl.json`; verify the current official text before relying on a rule.
- Minor labor night-work ban (`art. 203 KP`) & substance-over-title (`art. 22 § 1, § 1¹ & § 1² KP`): `Dz.U. 2026 poz. 1245` - flagged as `needs_review` with exact quote.

## Rules & limits
- Don't label real companies "SCAM" or "TRAP". Label demo fixtures as synthetic test data. No LLM making legal verdicts.

## Tests
- **Rule & logic tests (`tests/rules.test.js`, via `node --test`):**
  - Date-aware `zlecenie` (`31.40 PLN/h`: no min-wage flag on `2026-12-20`, flagged on `2027-01-05`).
  - Date-aware `uop` FTE proration (`2,403 PLN` on `0.5` FTE passes on `2026-12-20`, flagged on `2027-01-05`).
  - Commission exception (positive & negative: both flags true skips hourly min; only `commissionOnly: true` still checks hourly min).
  - Range pay (`30-35 PLN/h`) checks lower bound (`30`).
  - Incomplete text never returns `no_flags_found` (`missingFields` populated, `needs_review`).
  - Missing `gross`/`net` triggers `AMBIGUOUS_GROSS_NET` (`quote: null`).
  - Age & education tested separately: `"18+"` triggers on `age: 17` even if `university_student`; `"university students only"` triggers on `age: 19, high_school`, passes on `age: 19, university_student`.
  - Night work for `age: 17` checked across `uop` (`needs_review`, `art. 203 KP`), `zlecenie` (`needs_review`, note KP scope), and `dzielo` (`needs_review`, note KP scope).
  - Substance-over-title (positive & negative on `zlecenie`).
  - Exact 26th-birthday boundary test: `dateOfBirth: '2000-05-10'`, `workDate & payoutDate: '2026-05-10'` -> `under26ForZus: false`, `under26ForPit: true`! On `'2026-05-09'` -> both `true`. On `'2026-05-11'` -> both `false`.
  - Date vs manual flag conflict returns validation error.
  - ZUS & PIT matrix including `null` inputs returning `unknown`, `singleContractUpTo200PLN: true` returning `flat_12_small_contract`, `annualQualifyingIncomeWithinLimit: false` returning `taxable_standard`, `isOwnEmployerOrBeneficiary: true` disabling ZUS exemption while keeping PIT Zero eligibility check separate, and `b2b` returning `excluded_b2b`.
  - Missing-field flags have `quote: null`; text-matched flags have exact `quote` present in `rawText`.
  - Override validation rejects unknown/invalid fields; explicit `null` clears parsed values; deprecated `grossMinPay`/`grossMaxPay` names map to `payMin`/`payMax`.
  - Unknown ZUS or PIT prevents `no_flags_found`; info flags produce `needs_review`; unsupported contract/pay combinations produce review flags.
- **Regression tests (`tests/regressions.test.js`, via `node --test`):** immediate negation, reversed scholarship ranges, period inference, DuckDuckGo snippet/URL safety, and search-list URL classification.
- **UI tests (`tests/ui-tokens.test.js` via `node --test`, and `tests/ui-accessibility.spec.js` via Playwright):**
  - CSS files only use colors declared in `public/tokens.css`.
  - Browser flows cover three-card pagination with preserved scroll position, filtering, 220-character result descriptions, aggregator-only job results hidden behind an optional toggle with refinement guidance, aggregator/search-list labeling when shown and in scholarship mode, language switching, accessibility, scholarship status/deadline colors, aligned context controls, scholarship search clearing without source switching, and the scholarship clear/reset action.

The full suite also covers parser, server, scholarships (including the real-listing regression for income thresholds, monthly ranges, document/adult-wording false positives, and missing education/GPA context), and GradBuddy; current result: **142/142 Node.js tests passing** and **23/23 Playwright browser tests passing**.