# Step 4A source-review packet — pending exclusions and graphic coverage

Status: **BLOCKED_PENDING_QUALIFIED_REVIEW_AND_GRAPHIC_SOURCE_RECONCILIATION**.

Research leads only; no clinical or regulatory disposition is approved. This is not a complete legal-edition reconciliation, and the official source links have not been provisioned as checksum-pinned documents. The 2025 annual CFR evidence is historical relative to the 2026-12-11 XML edition.

- Pinned XML SHA-256: `dd3e05f1952d0f4c4fc75c45423b943e048f9a45140dc455ee29ab19b864af57`
- Diagnostic inventory SHA-256: `1455c89dc4b541fb470dbad9a8783c339ae4154a8af36b9537b6a6687e397ba0`
- Exclusion ledger SHA-256: `7b22332ef3549891f41d724118e216a4121a2ef3a959f115a514e2a0d68bbc8c`
- Pending exclusion records: **45**; approved: **0**.
- Graphic references located: **9**; image bytes independently pinned and reviewed in this packet: **0**.

## Completeness blocker: graphical schedule content

Tracked in [issue #757](https://github.com/richardparslow-commits/Secondary_Condition_Finder/issues/757) and the qualified-review gate #755.

The XML contains references, not embedded graphic bytes. The text-parser parity result therefore does not cover these figures. The official annual CFR and 1999 final rule identify DC 6100 in Table VII; the proposed dangling-reference exclusion is disputed by that evidence. The exact pinned-edition graphic bytes were not successfully obtained. Do not treat this as a final current-code reclassification or as verified rating coverage.

| Section | Referenced graphic | Disposition |
| --- | --- | --- |
| 4.71 | `/graphics/ec04no91.001.gif` | Pending source-byte acquisition and review |
| 4.71 | `/graphics/ec04no91.002.gif` | Pending source-byte acquisition and review |
| 4.71a | `/graphics/ec04no91.004.gif` | Pending source-byte acquisition and review |
| 4.71a | `/graphics/ec04no91.003.gif` | Pending source-byte acquisition and review |
| 4.71a | `/graphics/er27au03.003.gif` | Pending source-byte acquisition and review |
| 4.76a | `/graphics/ec04no91.005.gif` | Pending source-byte acquisition and review |
| 4.77 | `/graphics/ec04no91.006.gif` | Pending source-byte acquisition and review |
| 4.85 | `/graphics/er11my99.005.gif` | Pending source-byte acquisition and review |
| 4.85 | `/graphics/er11my99.006.gif` | Pending source-byte acquisition and review |

Before Step 4A acceptance: acquire each figure from official source, pin edition/URL/byte length/SHA-256, inspect human-readable content and extract any diagnostic code, rating table, note or rule. Independently reconcile against the text-only inventory and reopen affected exclusions, effective dates, tests and denominators. Do not count nine placeholder references as nine reviewed figures.

## Official-source research groups

### Musculoskeletal

Records: 3. Verify each removal and its effective date; 5020 Appendix A date differs from the general rule effective date.

- [85 FR 76453 final rule](https://www.govinfo.gov/content/pkg/FR-2020-11-30/html/2020-25450.htm)
- [85 FR 85523 correction](https://www.govinfo.gov/content/pkg/FR-2020-12-29/html/2020-26907.htm)
- [86 FR 8142 correction](https://www.govinfo.gov/content/pkg/FR-2021-02-04/html/2021-01289.htm)

### Eye

Records: 22. Distinguish historical codes, duplicate index titles and operative rows; locate code-specific amendment instructions. The 2008 agenda entry is a locator, not the underlying final rule.

- [73 FR 66543 locator (official regulatory agenda)](https://www.reginfo.gov/public/do/eAgendaViewRule?RIN=2900-AH43&pubId=200904)
- [83 FR 15316 final rule](https://www.govinfo.gov/content/pkg/FR-2018-04-10/html/2018-06928.htm)
- [2025 CFR section 4.79](https://www.govinfo.gov/content/pkg/CFR-2025-title38-vol1/xhtml/CFR-2025-title38-vol1-sec4-79.html)

### Hearing

Records: 2. Priority: DC 6100 is printed in Table VII of the official 2025 CFR and 1999 final rule. The pinned XML represents tables as graphics. Do not approve its proposed exclusion. Reconcile the exact graphic bytes, intervening final rules and separate-evaluation notes.

- [1999 final rule, Table VII, printed page 25209](https://www.govinfo.gov/content/pkg/FR-1999-05-11/pdf/99-11768.pdf#page=8)
- [2025 CFR section 4.85 Table VII](https://www.govinfo.gov/content/pkg/CFR-2025-title38-vol1/pdf/CFR-2025-title38-vol1-sec4-85.pdf#page=4)
- [68 FR 25822 final-rule locator](https://www.reginfo.gov/public/do/eAgendaViewRule?RIN=2900-AK86&pubId=200310)

### Digestive

Records: 8. Check individual removal instructions and claim-period applicability against the final rule and corrections.

- [89 FR 19735 final rule](https://www.govinfo.gov/content/pkg/FR-2024-03-20/html/2024-05138.htm)

### Hematologic

Records: 1. Verify the instruction removing 7700, historical claims, and applicable subsequent amendments; no automatic substitute code.

- [83 FR 54250 final rule](https://www.govinfo.gov/content/pkg/FR-2018-10-29/html/2018-23517.htm)

### Skin

Records: 1. Review removal and legacy applicability; reconcile surviving cross-references in the pinned schedule without inferring current standalone evaluation.

- [73 FR 54708 final rule](https://www.govinfo.gov/content/pkg/FR-2008-09-23/html/E8-21980.htm)
- [77 FR 2910 applicability correction](https://www.govinfo.gov/content/pkg/FR-2012-01-20/pdf/2012-994.pdf#page=1)
- [2018 skin final rule](https://www.govinfo.gov/content/pkg/FR-2018-07-13/pdf/2018-14957.pdf)

### Mental

Records: 7. Compare each code in the 2014 rule, the current operative schedule and Appendix A; resolve 9208 and 9326 conflicting authority without deciding medical identity.

- [79 FR 45093 interim final rule](https://www.govinfo.gov/app/details/FR-2014-08-04/2014-18150)
- [80 FR 14308 final rule](https://www.govinfo.gov/content/pkg/FR-2015-03-19/pdf/FR-2015-03-19.pdf#page=25)

### Numbering

Records: 1. Review numbering-range language and analogous-code rules; distinguish a numbering artifact from a rated identity.

- [2025 CFR section 4.27](https://www.govinfo.gov/content/pkg/CFR-2025-title38-vol1/xhtml/CFR-2025-title38-vol1-sec4-27.html)

## Item-level review index

Every row is pending. The category is the existing inventory proposal, not a reviewed exclusion. Record the individual official locator and source digest, edition, effective/applicability evidence, decision, rationale, reviewer and review date in the controlled reviewer register; no decision is written here.

| Identity | Proposed category | XML source locator | Research group | Decision |
| --- | --- | --- | --- | --- |
| 5018 | removed_index_row | 38 CFR 4.71a DIV8 | musculoskeletal | Pending |
| 5020 | removed_index_row | 38 CFR 4.71a DIV8 | musculoskeletal | Pending |
| 5022 | removed_index_row | 38 CFR 4.71a DIV8 | musculoskeletal | Pending |
| 6003 | transitional_no_operative_row | Appendix B to Part 4 DIV9 | eye | Pending |
| 6004 | transitional_no_operative_row | Appendix B to Part 4 DIV9 | eye | Pending |
| 6005 | transitional_no_operative_row | Appendix B to Part 4 DIV9 | eye | Pending |
| 6028 | transitional_no_operative_row | Appendix B to Part 4 DIV9 | eye | Pending |
| 6031 | transitional_no_operative_row | Appendix B to Part 4 DIV9 | eye | Pending |
| 6033 | transitional_no_operative_row | Appendix B to Part 4 DIV9 | eye | Pending |
| 6064 | duplicate_index_title | 38 CFR 4.79 DIV8 | eye | Pending |
| 6065 | duplicate_index_title | 38 CFR 4.79 DIV8 | eye | Pending |
| 6067 | transitional_no_operative_row | Appendix B to Part 4 DIV9 | eye | Pending |
| 6068 | duplicate_index_title | Appendix B to Part 4 DIV9 | eye | Pending |
| 6069 | duplicate_index_title | Appendix B to Part 4 DIV9 | eye | Pending |
| 6070 | transitional_no_operative_row | Appendix B to Part 4 DIV9 | eye | Pending |
| 6071 | transitional_no_operative_row | Appendix B to Part 4 DIV9 | eye | Pending |
| 6072 | duplicate_index_title | Appendix B to Part 4 DIV9 | eye | Pending |
| 6073 | duplicate_index_title | Appendix B to Part 4 DIV9 | eye | Pending |
| 6074 | transitional_no_operative_row | Appendix B to Part 4 DIV9 | eye | Pending |
| 6075 | duplicate_index_title | Appendix B to Part 4 DIV9 | eye | Pending |
| 6076 | duplicate_index_title | Appendix B to Part 4 DIV9 | eye | Pending |
| 6077 | transitional_no_operative_row | Appendix B to Part 4 DIV9 | eye | Pending |
| 6078 | duplicate_index_title | Appendix B to Part 4 DIV9 | eye | Pending |
| 6079 | transitional_no_operative_row | Appendix B to Part 4 DIV9 | eye | Pending |
| 6092 | transitional_no_operative_row | Appendix B to Part 4 DIV9 | eye | Pending |
| 6100 | dangling_cross_reference | 38 CFR 4.87 DIV8 | hearing | Pending |
| 6260 | conflicting_authorities | 38 CFR 4.87 DIV8 | hearing | Pending |
| 7305 | removed_index_row | Appendix B to Part 4 DIV9 | digestive | Pending |
| 7306 | removed_index_row | Appendix B to Part 4 DIV9 | digestive | Pending |
| 7316 | removed_index_row | Appendix B to Part 4 DIV9 | digestive | Pending |
| 7321 | removed_index_row | Appendix B to Part 4 DIV9 | digestive | Pending |
| 7322 | removed_index_row | Appendix B to Part 4 DIV9 | digestive | Pending |
| 7324 | removed_index_row | Appendix B to Part 4 DIV9 | digestive | Pending |
| 7339 | removed_index_row | Appendix B to Part 4 DIV9 | digestive | Pending |
| 7340 | removed_index_row | Appendix B to Part 4 DIV9 | digestive | Pending |
| 7700 | removed_index_row | Appendix B to Part 4 DIV9 | hematologic | Pending |
| 7803 | dangling_cross_reference | 38 CFR 4.118 DIV8 | skin | Pending |
| 9202 | removed_schedule_entry | 38 CFR 4.130 DIV8 | mental | Pending |
| 9203 | removed_schedule_entry | 38 CFR 4.130 DIV8 | mental | Pending |
| 9204 | removed_schedule_entry | 38 CFR 4.130 DIV8 | mental | Pending |
| 9205 | removed_schedule_entry | 38 CFR 4.130 DIV8 | mental | Pending |
| 9208 | conflicting_authorities | 38 CFR 4.130 DIV8 | mental | Pending |
| 9326 | conflicting_authorities | 38 CFR 4.130 DIV8 | mental | Pending |
| 9327 | removed_schedule_entry | 38 CFR 4.130 DIV8 | mental | Pending |
| 9999 | non_code_numbering_artifact | 38 CFR 4.27 DIV8 | numbering | Pending |

## Reviewer acceptance

Finish the official legal-edition and Federal Register amendment/correction reconciliation, including intervening actions through the pinned date. Assess all 45 exclusion proposals individually and all graphic content; attach attributable qualified review. This packet makes no claim that every source or applicable date has been verified.
