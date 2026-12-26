# TermsLint - MVP specification

## Why I'm building this
I'm 17 and in high school in Poland. I'm looking for my first part-time job and scholarships to earn my own money and help pay for my education. Job posts often leave out the contract type, list old hourly rates, or say "18+" / "university students only" at the very bottom.

TermsLint provides decision support for everyday use - not legal, tax, or financial advice. It checks offer text against explicit rules so I can see what to double-check before signing.

## Alternatives I checked before starting
- OLX / Facebook groups: good for finding offers, but they don't flag missing contract details, outdated rates, or hidden age/student limits.
- PIP / ZUS / podatki.gov.pl: official sources, just slow to check for every listing.
- AI chatbots: can hallucinate legal rules or change answers depending on the prompt.

## MVP scope (Check Offer)
1. User pastes offer text (Polish or English).
2. User provides context (no silent guessing; leave optional fields `null` if unknown):
   - `workDate` (required, `YYYY-MM-DD`) - determines which minimum wage regulation applies.
   - `payoutDate` (optional, `YYYY-MM-DD`) - used for PIT Zero age-on-payout check.
   - **Age / birthday (privacy-friendly choice):**
     - If `dateOfBirth` is provided, it is the **source of truth**: `ageYearsOnWorkDate`, `under26ForZus` (`workDate < 26thBirthday`, per art. 112 KC), and `under26ForPit` (`payoutDate <= 26thBirthday`, per art. 12 § 4 OP) are computed deterministically. Conflicting manual flags return a validation error.
     - If `dateOfBirth` is omitted, user supplies manual `ageYearsOnWorkDate` (required), `under26ForZus` (`boolean | null`), and `under26ForPit` (`boolean | null`).
   - `educationStatus`: `high_school` | `university_student` | `phd_or_postgrad` | `gap_between_degrees` | `not_a_student` | `unknown`
   - `isOwnEmployerOrBeneficiary`: `boolean | null` (covers both own `uop` employer and work performed for own employer through a third party, per art. 8 ust. 2a)
   - PIT-specific optional fields (when `null`, PIT status returns `unknown` rather than assuming eligibility):
     - `annualQualifyingIncomeWithinLimit`: `boolean | null` (<= 85,528 PLN/year combined across qualifying incomes)
     - `singleContractUpTo200PLN`: `boolean | null` (single contract <= 200 PLN gross with a non-employee -> flat 12% tax, art. 30 ust. 1 pkt 5a)
     - `isNonResidentFlatTax`: `boolean | null` (non-resident lump-sum case)
3. Parser extracts `contractType` (`uop` employment contract, `zlecenie` mandate/service contract, `dzielo` specific-task contract, `b2b` business-to-business, or `unknown`), `payType` (`hourly` | `monthly` | `unknown`), `grossMinPay` / `grossMaxPay` (lower bound checked), `grossNetExplicit` (`gross` | `net` | `unknown`), `weeklyHours`, `uopFte` (`1.0` | `0.75` | `0.5` | `0.25`), and notable text phrases.
4. **Manual override** for every parsed field: `contractType`, `payType`, `grossMinPay`, `grossMaxPay`, `grossNetExplicit`, `weeklyHours`, `uopFte`, `commissionOnly`, `selfScheduled`.
5. Honest statuses:
   - `no_flags_found` (does NOT mean "safe" or "legally verified")
   - `needs_review` (missing info, incomplete extraction, ambiguous gross/net, or issue to verify)
   - `red_flags` (clear mismatch with a statutory minimum threshold for a confirmed contract type and work date)
   - Incomplete extraction (`contractType === 'unknown'`, missing pay, or missing `workDate`) can **never** return `no_flags_found`.
6. Two distinct flag types:
   - **Missing-field flags** (`MISSING_CONTRACT_TYPE`, `MISSING_PAY`, `AMBIGUOUS_GROSS_NET`): `quote: null`.
   - **Text-matched flags** (age/student limits, night work, unpaid trial, substance-over-title cues): exact non-empty `quote` found in `rawText`.
   - `officialSourceUrl` and `effectiveFrom` are set for statutory rules and `null` for heuristic notes.
7. Separate ZUS & PIT evaluation (both take `contractType` into account; no overconfident `gross ≈ net` claim):
   - `zus`: `{ status: 'exempt_if_conditions_met' | 'typically_applies' | 'not_applicable_standalone' | 'unknown', reasons[], sourceLaw }`
     - On `uop`: `typically_applies`.
     - On standalone `dzielo` with non-employer (`isOwnEmployerOrBeneficiary === false`): `not_applicable_standalone`.
     - On `zlecenie`: `exempt_if_conditions_met` only when `educationStatus` is `high_school` or `university_student`, `under26ForZus === true`, AND `isOwnEmployerOrBeneficiary === false`. If any required input is `null`/`unknown`, returns `unknown`.
   - `pit`: `{ status: 'exempt_if_conditions_met' | 'taxable_standard' | 'flat_12_small_contract' | 'excluded_b2b' | 'unknown', reasons[], sourceLaw }`
     - On `b2b`: `excluded_b2b`.
     - When `singleContractUpTo200PLN === true` (non-employee): `flat_12_small_contract` (for this contract only; does not disable PIT Zero on other income).
     - When `under26ForPit === false`: `taxable_standard`.
     - When `under26ForPit === true`, qualifying contract, `singleContractUpTo200PLN === false`, `isNonResidentFlatTax === false`, and `annualQualifyingIncomeWithinLimit === true`: `exempt_if_conditions_met` (`educationStatus` is NOT required for PIT Zero).
     - Otherwise if any required input is `null`: `unknown`.
   - Summary note (not a guaranteed calculation): reminds user that other deductions (e.g. PPK, voluntary sickness insurance, tax costs) can affect final take-home pay.

## Data model & validation
- **Input:** `{ rawText, sourceMode: 'pasted' | 'synthetic' | 'live', sourceUrl: string | null, fetchedAt: string | null, context: { workDate, payoutDate?, dateOfBirth?, ageYearsOnWorkDate?, under26ForZus?, under26ForPit?, educationStatus, isOwnEmployerOrBeneficiary, annualQualifyingIncomeWithinLimit, singleContractUpTo200PLN, isNonResidentFlatTax }, overrides: { contractType?, payType?, grossMinPay?, grossMaxPay?, grossNetExplicit?, weeklyHours?, uopFte?, commissionOnly?, selfScheduled? } }`
  - For `sourceMode: 'live'`, `sourceUrl` and `fetchedAt` are populated by the backend.
- **Output:** `{ status, missingFields[], flags[], parsed, effectiveOffer, statusBadges[], deductionSummary: { zus, pit, notes[] } }`

## Planned later stages (after MVP works & passes tests)
- Polite copy-paste employer message templates (from triggered flags, no AI).
- EN / PL UI toggle (quotes stay in original language).
- Optional `Save in this browser` (`localStorage`) + `Compare Offer A vs B` (zero server storage).
- Public URL fetching via Node.js backend + Firecrawl (`.env`, no login-walled sites).
- Polish scholarship linter + clearly labeled local PLN simulation.
- Separate US College Comparison via GradBuddy API (after checking exact docs at `uat.gradbuddy.io/developers`).

## Legal references to store in `rules/pl.json`
- 2026 minimum wage (`4,806 PLN/mo` uop full-time; `31.40 PLN/h` covered zlecenie/services): `Dz.U. 2025 poz. 1242` (`https://dziennikustaw.gov.pl/DU/2025/1242`)
- 2027 minimum wage (`4,950 PLN/mo` uop full-time; `32.30 PLN/h` covered zlecenie/services): `Dz.U. 2026 poz. 1213` (`https://www.dziennikustaw.gov.pl/DU/2026/1213`)
- Minimum wage Act (`art. 8d ust. 1 pkt 1 & ust. 3` commission-only + self-scheduled exception): `Dz.U. 2024 poz. 1773` (`https://api.sejm.gov.pl/eli/acts/DU/2024/1773/text.html`)
- ZUS (`art. 6 ust. 4`, `art. 8 ust. 2a` own employer/beneficiary, `art. 112 KC` 26th-birthday boundary): `zus.pl` (sources verified per rule entry)
- PIT Zero (`art. 21 ust. 1 pkt 148`, 85,528 PLN/yr limit, `art. 12 § 4 OP` includes 26th birthday) & small-contract flat 12% (`art. 30 ust. 1 pkt 5a` & `ust. 10`): `podatki.gov.pl` (sources verified per rule entry)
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
- **UI tests (separate: `tests/ui-tokens.test.js`):**
  - CSS files only use colors declared in `public/tokens.css`.