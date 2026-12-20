import { createHash } from "node:crypto";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import snapshot from "../docs/citation-decay-518-review-inputs.json";
import recordedSnapshot from "../docs/citation-decay-518-dispositions-2026-12-15.json";
import currentSnapshot from "../docs/citation-decay-518-dispositions-2026-12-19.json";
import transportEvidence from "../docs/citation-decay-518-evidence-2026-11-09.json";
import { buildReport } from "../scripts/audit-citation-decay";
import { findDigestExemption, loadDigestExemptions } from "../scripts/lib/citation-digest-exemptions";

type Reference = Record<string, unknown> & { verified?: boolean; sourceUrl?: string; contentDigest?: string };
type Suggestion = {
  conditionId: string; rank: number; sourceReferences?: Reference[];
  rationale: string; nexusClaim: unknown; causalMechanism: unknown; evidentiaryProfile: unknown;
};
type Mapping = { id: string; draft: boolean; suggestions?: Suggestion[] };
const PACKET = "docs/citation-decay-518-review-packet.md";
const packet = readFileSync(PACKET, "utf8");
const sha256 = (bytes: string | Buffer) => createHash("sha256").update(bytes).digest("hex");
const files = readdirSync("data/knowledge-base").filter(file => file.endsWith(".json")).sort().map(file => ({
  file, data: JSON.parse(readFileSync(`data/knowledge-base/${file}`, "utf8")) as Mapping,
}));
const loaded = loadDigestExemptions();
// Inventory matching is not exemption validation or approval.
const inventoryPatterns = loaded.entries.map((entry: { urlPattern: string }) => ({ entry, regex: new RegExp(entry.urlPattern) }));
const rows = files.flatMap(({ file, data }) => (data.suggestions ?? []).flatMap((suggestion, i) =>
  (suggestion.sourceReferences ?? []).map((reference, j) => ({
    path: `data/knowledge-base/${file}`, jsonPointer: `/suggestions/${i}/sourceReferences/${j}`,
    primary: data.id, target: suggestion.conditionId, rank: suggestion.rank, draft: data.draft,
    reference, suggestion,
  })),
));

function matchInventory(id: string) {
  return rows.filter(row => {
    if (row.reference.verified !== true) return false;
    const match = findDigestExemption(row.reference.sourceUrl, inventoryPatterns);
    return match && !match.mismatchedHost && match.entry.id === id;
  }).map(({ path, jsonPointer, primary, target, rank, draft, reference }) => ({
    path, jsonPointer, primary, target, rank, draft,
    sourceUrl: reference.sourceUrl, sourceCheckedOn: reference.sourceCheckedOn,
    verificationScope: reference.verificationScope,
  }));
}

describe("#518 historical packet and current dispositions", () => {
  it("binds the current audit inputs and all top-level corpus bytes to the disposition snapshot", () => {
    for (const input of currentSnapshot.inputFiles) {
      expect(sha256(readFileSync(input.path)), `Review input changed: ${input.path}; regenerate the disposition snapshot`).toBe(input.sha256);
    }
    const corpusFiles = files.map(({ file }) => ({ path: `data/knowledge-base/${file}`, sha256: sha256(readFileSync(`data/knowledge-base/${file}`)) }));
    expect(corpusFiles).toHaveLength(currentSnapshot.corpusBinding.fileCount);
    expect(sha256(JSON.stringify(corpusFiles))).toBe(currentSnapshot.corpusBinding.sha256);
  });

  it("preserves the unsigned historical proposals and binds recorded dispositions and potential uses separately", () => {
    expect(snapshot.exemptions).toHaveLength(3);
    expect(loaded.entries).toHaveLength(3);
    expect(recordedSnapshot.potentialReferenceUses).toEqual([392, 1, 1]);
    for (const [index, entry] of snapshot.exemptions.entries()) {
      const inventory = matchInventory(entry.proposal.id);
      expect(recordedSnapshot.inventories[index].affectedReferences).toEqual(inventory);
      expect(recordedSnapshot.inventories[index].uniqueSourceUrls).toBe(new Set(inventory.map(row => row.sourceUrl)).size);
      expect(entry.verifiedReferenceUses).toBe(entry.affectedReferences.length);
      expect(entry.proposal.review).toMatchObject({ status: "pending-qualified-human", reviewer: null, reviewedOn: null });
      expect(recordedSnapshot.potentialReferenceUses[index]).toBe(inventory.length);
      expect(loaded.entries[index].review).toMatchObject({ status: "approved", reviewedOn: "2026-12-06" });
      expect(packet).toContain(entry.proposal.id);
      expect(packet).toContain(entry.proposal.urlPattern);
      for (const url of entry.proposal.assessment.sampleUrls) expect(packet).toContain(url);
    }
    expect(snapshot.exemptions.map(entry => entry.verifiedReferenceUses)).toEqual([392, 1, 1]);
    expect(snapshot.exemptions.map(entry => entry.uniqueSourceUrls)).toEqual([358, 1, 1]);
  });

  it("identifies all four Cornell reference uses with exact pointers, metadata, and relationship context", () => {
    const expected = rows.filter(row => row.reference.verified === true && row.reference.sourceUrl === "https://www.law.cornell.edu/cfr/text/38/3.310")
      .map(({ suggestion, ...row }, i) => ({
        worksheetId: `C${i + 1}`, ...row, rationale: suggestion.rationale,
        nexusClaim: suggestion.nexusClaim, causalMechanism: suggestion.causalMechanism,
        evidentiaryProfile: suggestion.evidentiaryProfile,
      }));
    expect(expected).toHaveLength(4);
    expect(snapshot.cornellReferences).toHaveLength(4);
    const stripReverification = (r: (typeof expected)[number]) => {
      const restRef = { ...r.reference };
      delete restRef.sourceCheckedOn;
      delete restRef.contentDigest;
      return { ...r, reference: restRef };
    };
    expect(snapshot.cornellReferences.map(stripReverification)).toEqual(expected.map(stripReverification));
    for (const liveRow of expected) {
      expect(liveRow.reference.sourceCheckedOn).toBe("2026-12-19");
      expect(liveRow.reference.contentDigest).toBe("sha256-9b456ed4233f4f807fc59fc920888e90037e8e1ead4b93d820bdf4257f9fde1d");
    }
    for (const row of snapshot.cornellReferences) {
      expect(packet).toContain(`### ${row.worksheetId} — ${row.primary} → ${row.target}`);
      expect(packet).toContain(row.path.replace(/^data\//, "../data/"));
      expect(packet).toContain(row.jsonPointer);
      expect(packet).toContain(row.rationale);
      for (const value of [row.reference.note, row.reference.sourceCheckedOn, row.reference.sourceLocator, row.reference.verificationScope]) {
        expect(packet).toContain(value);
      }
      expect(row.reference).not.toHaveProperty("contentDigest");
    }
  });

  it("reports the current audit baseline without implying any network probe or new verification", () => {
    const report = buildReport(files, new Map(), currentSnapshot.evaluatedOn, loaded);
    expect(currentSnapshot.registerProblems).toEqual(loaded.problems);
    expect(currentSnapshot.baseline).toEqual({
      liveReferences: report.liveReferences, verifiedReferences: report.verifiedReferenceCount,
      verifiedWithDigest: report.verifiedWithDigestCount, approvedExemptReferences: report.verifiedDigestExemptCount,
      pendingExemptionReferences: report.verifiedDigestExemptionPendingCount,
      actionableUndigestedReferences: report.verifiedUndigestedActionableCount,
      proposedActionableRatchet: report.maxUndigestedVerifiedRefs,
      contentDriftCoveragePercent: report.contentDriftCoveragePercent,
      offlineStructuralStatus: report.status, networkProbesPerformed: 0,
    });
    expect(currentSnapshot.liveNetworkReassessmentPerformed).toBe(false);
    expect(recordedSnapshot.baseline).toMatchObject({
      approvedExemptReferences: 0,
      actionableUndigestedReferences: 398,
      offlineStructuralStatus: "FAIL",
      networkProbesPerformed: 0,
    });
    expect(recordedSnapshot.registerProblems.join("\n")).toContain("one sample URL per sample");
    expect(snapshot.status).toBe("PREPARED_UNREVIEWED");
    expect(snapshot.qualifiedHumanDecisionsRecorded).toBe(false);
    expect(report.status).toBe("PASS");
    expect(report.verifiedWithDigestCount).toBe(4);
    expect(report.verifiedDigestExemptCount).toBe(394);
    expect(report.verifiedUndigestedActionableCount).toBe(0);
  });

  it("preserves the exact per-request PubMed URLs, status, size, and hashes from archived evidence", () => {
    const samples = transportEvidence.targets
      .filter(target => target.exemptionId === "pubmed-article-html-bot-challenge")
      .flatMap(target => target.samples.map(sample => ({
        requestedUrl: sample.requestedUrl,
        status: sample.status,
        bodyBytes: sample.bodyBytes,
        bodySha256: sample.bodySha256,
      })));
    const assessment = loaded.entries.find((entry: { id?: string }) => entry.id === "pubmed-article-html-bot-challenge")?.assessment as {
      assessedOn: string;
      sampleUrls: string[];
      httpStatuses: number[];
      bodyBytes: number[];
      bodySha256: string[];
    } | undefined;
    expect(assessment?.assessedOn).toBe("2026-11-09");
    expect(assessment?.sampleUrls).toEqual(samples.map(sample => sample.requestedUrl));
    expect(assessment?.httpStatuses).toEqual(samples.map(sample => sample.status));
    expect(assessment?.bodyBytes).toEqual(samples.map(sample => sample.bodyBytes));
    expect(assessment?.bodySha256).toEqual(samples.map(sample => sample.bodySha256.replace(/^sha256-/, "")));
  });

  it("provides seven unsigned worksheets and the separate policy decision with evidence limits", () => {
    for (const id of ["P0", "E1", "E2", "E3", "C1", "C2", "C3", "C4"]) {
      expect(packet).toContain(`| ${id} |`);
    }
    expect(packet.match(/\| — \| — \| — \| — \|$/gm)).toHaveLength(8);
    expect(packet).not.toMatch(/\[[xX]\]/);
    expect(packet.match(/\[ \] APPROVE AS SCOPED/g)).toHaveLength(3);
    expect(packet.match(/\[ \] RE-VERIFIED AS WRITTEN/g)).toHaveLength(4);
    for (const limit of ["No approvals or new source-verification decisions recorded", "carried-forward claims", "does not identify an exact sample PMID", "No raw response/hash set", "policy/denominator change", "not a runtime input or an approval file", "separate applicability decision", "Do not backfill", "not an extra machine status"]) {
      expect(packet).toContain(limit);
    }
    expect(packet).toContain("not a replacement for, the five-use rule");
    expect(packet).toContain("maximum of four actionable");
  });

  it("has resolvable local evidence links and is discoverable from the existing handoff", () => {
    for (const match of packet.matchAll(/\]\(([^)]+)\)/g)) {
      const target = match[1];
      if (/^https?:/.test(target)) continue;
      const file = decodeURIComponent(target.split("#")[0]);
      expect(existsSync(path.resolve(path.dirname(PACKET), file)), `Broken evidence link: ${target}`).toBe(true);
    }
    const handoff = readFileSync("docs/citation-decay-518-handoff.md", "utf8");
    expect(handoff).toContain("citation-decay-518-review-packet.md");
    expect(handoff).toContain("citation-decay-518-review-inputs.json");
    expect(handoff).toContain("citation-decay-518-dispositions-2026-12-17.json");
  });
});
