# Legal review and uncertainty

Review date: **2026-12-26** (Europe/Warsaw).

This is a limited source check for the TermsLint demo, **not legal, tax, or financial advice** and not a provision-by-provision audit. The engine evaluates only the configured rules and the context supplied by the user. It must never turn `no_flags_found` into a claim that an offer is safe or legally verified.

## Sources checked

| Area | Official source | What the check established | Remaining limit |
| --- | --- | --- | --- |
| Minimum wage in 2026 | [Dz.U. 2025 poz. 1242](https://dziennikustaw.gov.pl/DU/2025/1242/D2025000124201.pdf), § 1–2 | From 2026-01-01: PLN 4,806 monthly and PLN 31.40 hourly. | This confirms the thresholds, not every exception or an individual contract's classification. |
| Minimum wage in 2027 | [Dz.U. 2026 poz. 1213](https://www.dziennikustaw.gov.pl/DU/2026/1213/D2026000121301.pdf), § 1–2 | From 2027-01-01: PLN 4,950 monthly and PLN 32.30 hourly. | Future/individual cases still require the exact work date and applicable exception. |
| PIT Zero for young people | [podatki.gov.pl — Ulga dla młodych](https://podatki.gov.pl/ulgi-i-odliczenia/ulga-dla-mlodych-pit) | The official guide describes the under-26 condition, revenues through the 26th birthday **inclusive**, the PLN 85,528 annual limit, and the listed employment/`zlecenie` titles. It also notes that the limit is combined with other reliefs. | The UI's boolean `annualQualifyingIncomeWithinLimit` is a simplification. Other reliefs, revenues, payer details, and the small-contract/non-resident branches are not fully audited here. |
| ZUS and civil contracts | [ZUS — Poradnik umów cywilnoprawnych, updated 2026-01-01](https://www.zus.pl/documents/10182/167567/Poradnik_umowy_cywilnoprawne/) | The official guide contains detailed rules for own-employer situations, other insurance titles, and business activity. | TermsLint is not a full ZUS calculator. Missing or conflicting context must remain `unknown`/`needs_review`; no blanket exemption is claimed. |
| `dzielo` review note | [PIP — Formy zatrudnienia](https://www.pip.gov.pl/dla-pracownikow/niezbednik-pracownika/formy-zatrudnienia-oraz-podstawowe-prawa-i-obowiazki) | The direct page returned a verification challenge during this review, so the page was not treated as freshly verified evidence. | The existing `dzielo` message remains an informational review note, not a legal conclusion. |

## Not verified in this pass

- Every article reference and consolidated text in `rules/pl.json`.
- The complete commission-only/self-scheduled exception and all its factual conditions.
- All B2B, non-resident, own-employer, multiple-contract, and other ZUS/PIT interactions.
- The legal classification of a real contract based only on its title or a short offer text.

These are reasons to show uncertainty, not reasons to invent an answer.

## Demo contract

The synthetic examples in **Job Offers → Text** deliberately include more than a clean result:

- **Incomplete / unknown** (`vague`) can produce missing contract/pay fields and `unknown` ZUS/PIT results, with overall `needs_review`.
- **Rate range / review** (`range`) can produce a review flag when a rate range crosses a configured threshold.
- **Minor / review** (`minor`) can produce review findings rather than an idealized clean report.

The examples are synthetic test data. The manual **Text** path uses the local parser and rules and does not depend on Pracuj.pl, DuckDuckGo, or Firecrawl being available.