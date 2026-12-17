# Step 4A publication-date provenance correction

Status: **regulatory review required**. This engineering correction does not
approve mappings, exclusions, effective-date applicability or the inventory.

## Finding

Extractor 2.0.0 used the last dated Appendix A code event as
`amendmentPublicationDate`. Appendix A describes amendment and effective-date
events, not necessarily the publication date of the corresponding Federal
Register document. The two fields must not be equated.

Examples independently located in Government Publishing Office records:

| Source | Published | Rule effective |
| --- | --- | --- |
| [85 FR 76453, 2020-25450](https://www.govinfo.gov/app/details/FR-2020-11-30/2020-25450) (musculoskeletal final rule) | 2020-11-30 | 2021-02-07 |
| [89 FR 19735, 2024-05138](https://www.govinfo.gov/app/details/FR-2024-03-20/2024-05138) (digestive final rule) | 2024-03-20 | 2024-05-19 |

The [musculoskeletal rule text](https://www.govinfo.gov/content/pkg/FR-2020-11-30/html/2020-25450.htm)
includes removal entries for diagnostic codes 5018, 5020 and 5022;
the [digestive rule text](https://www.govinfo.gov/content/pkg/FR-2024-03-20/html/2024-05138.htm)
includes removal entries for 7305 and 7306. Both rules must be reviewed with
their subsequent corrections and amendments before applying them to a claim.
For example, the musculoskeletal rule's Appendix A amendment row for 5020
reports November 30, 2020, while the rule's general effective date is
February 7, 2021. The reviewer must reconcile this specific date discrepancy,
including the [December 2020 correction](https://www.govinfo.gov/app/details/FR-2020-12-29/2020-26907)
and [February 2021 correction](https://www.govinfo.gov/app/details/FR-2021-02-04/2021-01289).
Do not infer a case applicability window from either date.

## Engineering change

Extractor 2.0.1 sets all publication-date fields to null until independently
verified, code-specific publication evidence is admitted in a reviewed authority
register. The source event dates remain in `amendmentDateEvidence` and the
existing effective-date evidence fields, with their original locators and
verification statuses. A pinned Appendix A evidence flag is not a legal
effective-date decision. The strict Step 4A schema rejects any non-null
publication-date claim and a regression test checks an actual affected code.

All 453 formerly populated publication dates are now null. Counts and
identities, existing publication state, exclusion records, source XML and the
medical catalog remain unchanged. The pending catalog-admission preflight is
refreshed using the existing CLI because the generated data digest changed.

The source links above were checked against GovInfo metadata and text, not
downloaded as checksum-pinned amendment artifacts. This is a focused finding,
not a complete reconciliation of the official legal edition, corrections or
code-level effective dates. Issue #755 remains open for that work.
