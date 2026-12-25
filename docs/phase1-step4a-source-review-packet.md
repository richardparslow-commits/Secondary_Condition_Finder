# Step 4A source-review packet — pending exclusions and graphic coverage

Status: **BLOCKED_PENDING_QUALIFIED_REVIEW_AND_GRAPHIC_SOURCE_RECONCILIATION**.

Research leads only; no clinical or regulatory disposition is approved. This is not a complete legal-edition reconciliation, and most official source links have not been provisioned as checksum-pinned documents. The pinned 2025 annual CFR PDF is historical relative to the 2026-12-11 XML edition.

- Pinned XML SHA-256: `dd3e05f1952d0f4c4fc75c45423b943e048f9a45140dc455ee29ab19b864af57`
- Diagnostic inventory SHA-256: `1455c89dc4b541fb470dbad9a8783c339ae4154a8af36b9537b6a6687e397ba0`
- Exclusion ledger SHA-256: `7b22332ef3549891f41d724118e216a4121a2ef3a959f115a514e2a0d68bbc8c`
- Pending exclusion records: **45**; approved: **0**.
- Graphic references located: **9**; exact legacy XML GIF bytes verified: **0**; historical graphic matches: **9**; qualified approvals: **0**.
- Dated eCFR-linked Federal Register PNGs verified: **9**; no coverage or qualified approval inferred.

## Completeness blocker: graphical schedule content

Tracked in [issue #757](https://github.com/richardparslow-commits/Secondary_Condition_Finder/issues/757) and the qualified-review gate #755.

The XML contains references, not embedded graphic bytes. The text-parser parity result therefore does not cover these figures. The official annual CFR and 1999 final rule identify DC 6100 in Table VII; the proposed dangling-reference exclusion is disputed by that evidence. The legacy XML GIF bytes remain unavailable, but the dated eCFR pages link to nine acquired Federal Register PNGs. Do not treat this as a final current-code reclassification or as verified rating coverage.

| Section | Referenced graphic | Disposition |
| --- | --- | --- |
| 4.71 | `/graphics/ec04no91.001.gif` | Dated-page-linked PNG acquired; qualified review pending |
| 4.71 | `/graphics/ec04no91.002.gif` | Dated-page-linked PNG acquired; qualified review pending |
| 4.71a | `/graphics/ec04no91.004.gif` | Dated-page-linked PNG acquired; qualified review pending |
| 4.71a | `/graphics/ec04no91.003.gif` | Dated-page-linked PNG acquired; qualified review pending |
| 4.71a | `/graphics/er27au03.003.gif` | Dated-page-linked PNG acquired; qualified review pending |
| 4.76a | `/graphics/ec04no91.005.gif` | Dated-page-linked PNG acquired; qualified review pending |
| 4.77 | `/graphics/ec04no91.006.gif` | Dated-page-linked PNG acquired; qualified review pending |
| 4.85 | `/graphics/er11my99.005.gif` | Dated-page-linked PNG acquired; qualified review pending |
| 4.85 | `/graphics/er11my99.006.gif` | Dated-page-linked PNG acquired; qualified review pending |

### Dated eCFR page-linked graphics (December 11, 2026)

[Pinned PNG evidence manifest](regulatory-source-review/pinned-edition-graphics/manifest.json) records the exact dated section, publisher URL, SHA-256, byte length, pixel dimensions, and AI-attributed visual observation for all nine graphics. The files were acquired December 25, 2026 from the original-size Federal Register links displayed by the dated eCFR sections, not from guessed GIF endpoints. This is direct publisher-linked evidence for the pinned edition, not authenticated annual-edition legal acceptance or proof that original GIF bytes were identical at the pin date.

| Section | Dated page-linked PNG | Observation |
| --- | --- | --- |
| [4.71](https://www.ecfr.gov/on/2026-12-11/title-38/chapter-I/part-4/subpart-B/subject-group-ECFRd3005f7d828ea7b/section-4.71) | [EC04NO91.001.png](regulatory-source-review/pinned-edition-graphics/EC04NO91.001.png) | Plate I upper-extremity measurement angles; no independent diagnostic code observed. |
| [4.71](https://www.ecfr.gov/on/2026-12-11/title-38/chapter-I/part-4/subpart-B/subject-group-ECFRd3005f7d828ea7b/section-4.71) | [EC04NO91.002.png](regulatory-source-review/pinned-edition-graphics/EC04NO91.002.png) | Plate II lower-extremity measurement angles; no independent diagnostic code observed. |
| [4.71a](https://www.ecfr.gov/on/2026-12-11/title-38/chapter-I/part-4/subpart-B/subject-group-ECFRd3005f7d828ea7b/section-4.71a) | [EC04NO91.004.png](regulatory-source-review/pinned-edition-graphics/EC04NO91.004.png) | Plate III right hand, volar surface; anatomy rather than an independent rating rule. |
| [4.71a](https://www.ecfr.gov/on/2026-12-11/title-38/chapter-I/part-4/subpart-B/subject-group-ECFRd3005f7d828ea7b/section-4.71a) | [EC04NO91.003.png](regulatory-source-review/pinned-edition-graphics/EC04NO91.003.png) | Plate IV right foot, dorsal surface; anatomy rather than an independent rating rule. |
| [4.71a](https://www.ecfr.gov/on/2026-12-11/title-38/chapter-I/part-4/subpart-B/subject-group-ECFRd3005f7d828ea7b/section-4.71a) | [ER27AU03.003.png](regulatory-source-review/pinned-edition-graphics/ER27AU03.003.png) | Plate V cervical and thoracolumbar motion; normal angles, not disability-rating thresholds. |
| [4.76a](https://www.ecfr.gov/on/2026-12-11/title-38/chapter-I/part-4/subpart-B/subject-group-ECFRaef02c2cebadb31/section-4.76a) | [EC04NO91.005.png](regulatory-source-review/pinned-edition-graphics/EC04NO91.005.png) | Figure 1 normal and contracted visual-field examples; contour geometry not digitized. |
| [4.77](https://www.ecfr.gov/on/2026-12-11/title-38/chapter-I/part-4/subpart-B/subject-group-ECFRaef02c2cebadb31/section-4.77) | [EC04NO91.006.png](regulatory-source-review/pinned-edition-graphics/EC04NO91.006.png) | Figure 2 Goldmann perimeter chart and acuity legend; geometry and applicability remain unreviewed. |
| [4.85](https://www.ecfr.gov/on/2026-12-11/title-38/chapter-I/part-4/subpart-B/subject-group-ECFR378242b2776122d/section-4.85) | [ER11MY99.005.png](regulatory-source-review/pinned-edition-graphics/ER11MY99.005.png) | Tables VI and VIA, with applicability footnote referring to sections 4.85 and 4.86. |
| [4.85](https://www.ecfr.gov/on/2026-12-11/title-38/chapter-I/part-4/subpart-B/subject-group-ECFR378242b2776122d/section-4.85) | [ER11MY99.006.png](regulatory-source-review/pinned-edition-graphics/ER11MY99.006.png) | Table VII explicitly displays diagnostic code 6100 and the special monthly compensation review footnote; exclusion remains disputed. |

The directly linked Table VII visibly identifies DC 6100. An AI-attributed visual transcription of all 158 populated hearing-table cells and 55 blank cells in the two linked PNGs matches the prior candidate transcription. Retain its disputed exclusion and review-only status until qualified regulatory reconciliation. All nine files are source evidence, not coverage credit; no geometry or rating inference is made. Step 4B preparation now validates this supplemental manifest and all image bytes before generating candidates, with historical output and denominator unchanged.

Reproduce byte, format, scope and fail-closed checks with `python3 scripts/regulatory/verify-step4a-pinned-graphics.py`.

### Historical official graphic evidence (not current-edition proof)

[GovInfo 2025 annual CFR source PDF](regulatory-source-review/CFR-2025-title38-vol1-part4.pdf) and [graphic evidence manifest](regulatory-source-review/graphic-evidence-2025.json) are pinned in Git. All nine PDF footer identifiers match the XML references; the images were visually inspected for research leads. The direct eCFR request returned an HTML access-request page and the 2026 annual PDF endpoint returned a not-found page. No exact 2026 GIF bytes were acquired in that historical acquisition attempt. Do not infer unchanged legal content from matching identifiers alone.

- PDF SHA-256: `5c7fd15041f7cb1088e25527ff92ec468a27a8d73a505fb555931449230b65e2` (1480578 bytes).
- Decoded RGB pixel hashes are reproducible derivative evidence, not original GIF hashes. The PDF remains the source artifact.
- DC 6100 appears explicitly in Table VII, printed page 460. Reopen the proposed exclusion for qualified reconciliation; this is not a current-edition classification.

| XML graphic | Annual CFR printed page | Visual research lead |
| --- | --- | --- |
| `/graphics/ec04no91.001.gif` | 429 | Plate I — upper-extremity range of motion: Measurement reference: joint movement and normal angles. |
| `/graphics/ec04no91.002.gif` | 430 | Plate II — lower-extremity range of motion: Measurement reference: ankle, knee and hip movement. |
| `/graphics/ec04no91.004.gif` | 435 | Plate III — bones of right hand: Anatomical reference for finger amputation and hand evaluation. |
| `/graphics/ec04no91.003.gif` | 437 | Plate IV — bones of right foot: Anatomical reference for foot amputation evaluation. |
| `/graphics/er27au03.003.gif` | 443 | Plate V — cervical and thoracolumbar spine range of motion: Measurement reference: spinal flexion, extension, lateral flexion and rotation. |
| `/graphics/ec04no91.005.gif` | 451 | Figure 1 — visual field chart: Visual-field measurement and example; inspect rules for concentric contraction. |
| `/graphics/ec04no91.006.gif` | 453 | Figure 2 — Goldmann perimeter chart: Visual acuity/diplopia chart with rating legend; reconcile § 4.77/4.78 context. |
| `/graphics/er11my99.005.gif` | 459 | Tables VI and VIA — hearing impairment numeric designations: Numeric designation lookup tables and applicability footnote; reconcile §§ 4.85–4.86. |
| `/graphics/er11my99.006.gif` | 460 | Table VII — hearing impairment percentage evaluation: Explicit diagnostic code 6100 and rating matrix; special monthly compensation footnote; reconcile § 3.350. |

### Intervening amendment reconciliation (engineering evidence)

[Source manifest](regulatory-source-review/amendment-evidence/source-manifest.json) and [comparison report](regulatory-source-review/amendment-evidence/comparison-report.json) pin the July 1, 2025 eCFR Part 4 XML, version and correction indexes, Federal Register search response and all five linked GovInfo documents. The December 11, 2026 XML is the existing pinned source.

- All 101 XML section/range identifiers match between editions. The only changed serialized section element is § 4.10, whose operative text matches after the February 27, 2026 rescission (91 FR 9712); its source citation changed.
- All five graphic-bearing sections have identical serialized XML elements and the same nine graphic references. The Part 4 version index lists only the two § 4.10 events in the interval; the correction index lists no intervening corrections to the five sections.
- The Federal Register Part 4 query returned five records across one page: three proposals (§§ 4.118, 4.116, 4.104) and two rules (§ 4.10 interim rule and rescission). GovInfo amendatory text was checked for each. Proposals are not treated as enacted amendments.
- These mutually supporting sources are strong edition-equivalence evidence for the regulatory text and graphic reference identifiers. Indexed results are not proof against every possible unindexed action; unchanged references do not establish byte identity or exclude image replacement. Exact GIF verification remains zero, and qualified regulatory review is pending. Do not promote DC 6100 or close the gate solely from this engineering comparison.

Reproduce with `python3 scripts/regulatory/verify-step4a-amendment-evidence.py --check`.

Reproduce offline byte and scope verification with `python3 scripts/regulatory/verify-step4a-graphic-evidence.py`. With the recorded pypdf version and Pillow installed, add `--extract` to reproduce decoded pixel hashes and footer locators.

### Structured graphic candidates (review only)

[Graphic candidate register](regulatory-source-review/graphic-candidate-register.json) contains nine candidates with source locators, range-of-motion labels, anatomical labels, visual-field example values, the Goldmann chart legend, and all 158 populated hearing table cells (81 in VI, 11 in VIA, 66 in VII; 55 printed blank cells remain null). The [1999 original hearing final rule](regulatory-source-review/FR-1999-05-11-99-11768.pdf) is checksum-pinned and visibly corroborates the three hearing tables. DC 6100 is explicitly disputed, not promoted. No runtime or coverage eligibility is granted.

A limited [local MedGemma public-image cross-check](regulatory-source-review/medgemma-graphic-crosscheck.json) matched DC 6100 and the first printed Table VII cell after an initial unparseable response. Model digest matched before and after inference. No patient data or claim assessment was used. This two-field check carries no approval or coverage credit and is not a full-table model benchmark.

[Visual chart review geometry](regulatory-source-review/pinned-edition-graphics/visual-chart-review.json) independently reconciles Figure 1’s eight text-defined principal meridians and published left-eye example (180 degrees / 8 = 22.5 degrees) against the normal right-eye figure and the separate 16-meridian examination requirement. Figure 2 reconciles seven DC 6090 entries and four visual sectors, plus the 4.78 applicability notes. This is polar reference geometry, not patient measurement or pixel contour digitization: exact ray boundaries, fractional-band handling and outside-40-degree cases remain unresolved; no interpolation. All nine candidates require qualified review of the dated-page-linked PNG evidence or accepted legally authoritative equivalent scope, and rule/applicability verification. Historical comparison is not clinical approval. Reproduce the register with `python3 scripts/regulatory/build-step4a-graphic-candidates.py --check`; the offline CI tests check every populated hearing cell against the original rule transcription and preserve blank cells.

Before Step 4A acceptance: review the nine acquired source figures and their pinned edition/URL/byte length/SHA-256, independently verify every diagnostic code, rating table, note or rule, and resolve legal-edition applicability. Independently reconcile against the text-only inventory and reopen affected exclusions, effective dates, tests and denominators. Do not count nine placeholder references as nine reviewed figures.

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
