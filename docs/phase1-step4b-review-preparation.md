# Phase 1 Step 4A independent identity check and Step 4B review preparation

Status: **DRAFT_BLOCKED_PENDING_STEP4A_SIGNOFF**. This work is a review aid, not an accepted crosswalk, a clinical judgment, a regulatory disposition or a release gate pass. The Step 4A work in PR #754 remains subject to review and required checks. Qualified regulatory reviewer enrollment and acceptance are tracked in issue #755.

## Independent identity check

A second implementation uses Python ElementTree rather than the JavaScript extractor. It reads the compressed, content-addressed December 11, 2026 eCFR Part 4 XML fixture and verifies both compressed and decompressed checksums. The Appendix B first-cell identities and leading schedule table/paragraph identities are independently extracted, compared as sets and checked for section attribution:

| Check | Observed |
| --- | ---: |
| Appendix B distinct identities | 752 |
| Schedule-entry distinct identities | 729 |
| XML section nodes including reserved ranges | 101 |
| Appendix B identity mismatch | 0 |
| Schedule-entry identity mismatch | 0 |
| Missing operative section attribution | 0 |

The check covers membership and source integrity, not every note or exception, interpretation, legal effective date or source authenticity beyond the pinned bytes. It does not independently retrieve the XML from the publisher or reconcile the official legal edition; those remain reviewer work.

## Review universe

The generated review preparation artifact pins the historical catalog and queue, all inputs, edition, and the XML digest. Every existing catalog identity and every regulatory reconciliation candidate is represented independently, including quarantined pointers and non-code artifacts. Exact normalized full preferred name or alias to extracted code title equality is a deliberately conservative discovery method. Normalization folds case, punctuation and whitespace; it does not infer missing synonyms, clinical equivalence or service connection.

| SCF-side queue status | Count |
| --- | ---: |
| Exact label candidate(s) | 109 |
| No exact label candidate | 707 |
| Quarantined pointer | 3 |
| Total | 819 |

| Regulatory-side queue status | Count |
| --- | ---: |
| Active code with exact label candidate(s) | 111 |
| Active code without exact label candidate | 605 |
| Pending exclusion review (all other identities) | 45 |
| Total | 761 |

The two indexes share 114 candidate pairs: 111 active, two transitional and one conflicting. Section corroboration is recorded separately (111 matching sections, two no match, one uncited). The latter figures are independent, not interchangeable. Nonactive candidate pairs are retained only to expose review conflicts. An unmatched title does not establish a catalog gap or a no-direct-code disposition. Section-only references never generate a pair.

## Required review sequence

1. Complete PR #754 required checks, independent qualified regulatory review and Step 4A sign-off. Reconcile the pinned source with applicable official legal edition and subsequent amendments; record pending exclusion and effective-date decisions in the governing review register. Do not infer sign-off from this artifact.
2. After Step 4A authorization, review both directions of the candidate queue. For each candidate determine precise identity granularity, code applicability, effective authority, clinical terminology and required facts. Record conflicts, multiple candidates, incorrect labels, and no-direct-code or analogous-review dispositions separately. Do not use a lexical candidate as a VA rating determination.
3. Research the unresolved records using qualified reviewers and official sources. No exact candidate may indicate a synonym, group code, residual, manifestation, procedure, ambiguity or true missing catalog identity. Only a reviewed missing identity may enter Step 4C's admission process.
4. Record the qualified reviewer decision, source locator and checksum, edition, effective-date evidence, rationale, review date and reopening triggers in the versioned regulatory layer. Do not alter the historical baseline queue or clinical KB to store these decisions.
5. Use an independent coverage test against the complete source inventory before counting any final dispositions. All pending exclusions remain pending; all mapping approvals remain NOT_GRANTED. Step 4I and Phase 1 exit remain blocked.

## Reproduction

Run from the repository root:

```sh
python3 scripts/regulatory/build-step4b-review-queue.py --check
python3 -m unittest discover -s tests -p 'test_step4b_review_preparation.py'
```

To deliberately rebuild the draft after an authorized input revision, run the builder without the check flag and review the diff. The check mode never writes. No network calls, Tiger DEV writes, clinical mapping, identity admission or regulatory approvals are performed.

### Supplemental graphic acquisition gate (#757)

The [dated eCFR-linked PNG manifest](regulatory-source-review/pinned-edition-graphics/manifest.json) is now a mandatory validation input to the Step 4B candidate builder. All nine source assets must be present, hash-valid, correctly bound to the pinned edition and unapproved. The frozen Step 4B candidate output and its source digest lineage are unchanged; acquired images do not approve any exclusion, mapping, code, or clinical/rating result. DC 6100 remains a disputed reference-only exclusion pending qualified regulatory reconciliation.
