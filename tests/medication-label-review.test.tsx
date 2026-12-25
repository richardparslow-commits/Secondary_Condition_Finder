import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { medicationLabelReviewNotices } from "@/lib/secondary-workflow/medication-label-review";
import { MedicationLabelReviewNotices } from "@/components/secondary/MedicationLabelReviewNotices";
import snapshot from "@/lib/secondary-workflow/medication-label-review-snapshot.json";
import { recommend } from "@/lib/engine/recommend";
import { loadConditionCatalog } from "@/lib/catalog/load";
import { loadKnowledgeBase } from "@/lib/kb/load";
import { intakeSchema } from "@/lib/engine/types";
import fs from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";

describe("Issue #727 reference-only medication review", () => {
  it("recognizes exactly four public generic names without class or free text inference", () => {
    const terms = [" CIPROFLOXACIN  HYDROCHLORIDE ", "levofloxacin", "meloxicam", "NAPROXEN", "naproxen sodium"];
    expect(medicationLabelReviewNotices(terms).map((m) => m.baseIngredientName)).toEqual([
      "CIPROFLOXACIN", "LEVOFLOXACIN", "MELOXICAM", "NAPROXEN",
    ]);
    expect(medicationLabelReviewNotices(["ciprofloxacin", "naproxen sodium"])).toHaveLength(2);
    expect(medicationLabelReviewNotices(["NSAID", "not taking naproxen", "meloxicam 15 mg", "ciprofloxacin+other ingredient", "levofloxacin allergy", "ciprofloxacin-like", "unknown"])).toEqual([]);
  });

  it("pins public product identifiers and preserves review-only flags", () => {
    expect(snapshot.records).toHaveLength(4);
    expect(new Set(snapshot.records.map(r=>r.source.setId)).size).toBe(4);
    for(const r of snapshot.records) {
      expect(r.source.productType).toBe("HUMAN PRESCRIPTION DRUG");
      expect(r.source.route).toBe("ORAL");
      expect(r.source.dailyMedUrl).toBe(`https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${r.source.setId}`);
      expect(r.source.sameSetVersionMatches).toBe(true);
      expect(r.source.boxedWarningHashMatchesProbe).toBe(true);
      expect(r.source.boxedWarningSha256).toMatch(/^[a-f0-9]{64}$/);
      expect(r.priorProbe.differentProduct).toBe(true);
      expect(r.priorProbe.authoredIntakeRecognized).toBe(false);
      expect(r.reviewStatus).toBe("PENDING_QUALIFIED_REVIEW");
      expect(r.clinicalApproval).toBe("NOT_GRANTED");
      expect(r.runtimePathwayEligible).toBe(false);
      expect(r.blocksSilentEligibility).toBe(true);
    }
  });

  it("reproduces official source checks from pinned public label responses", () => {
    const sha = (bytes: Buffer | string) => createHash("sha256").update(bytes).digest("hex");
    for (const r of snapshot.records) {
      const dir = "docs/regulatory-source-review/issue-727-labels";
      const raw = gunzipSync(fs.readFileSync(`${dir}/${r.source.setId}.json.gz`));
      const historyRaw = gunzipSync(fs.readFileSync(`${dir}/${r.source.setId}-history.json.gz`));
      const label = JSON.parse(raw.toString()).results[0];
      const history = JSON.parse(historyRaw.toString()).data;
      expect(sha(raw)).toBe(r.source.openfdaResponseSha256);
      expect(sha(historyRaw)).toBe(r.source.dailyMedHistoryResponseSha256);
      expect(label.set_id).toBe(history.spl.setid);
      expect(label.set_id).toBe(r.source.setId);
      expect(Number(label.version)).toBe(r.source.splVersion);
      expect(history.history[0].spl_version).toBe(r.source.splVersion);
      expect(label.openfda.product_type).toEqual(["HUMAN PRESCRIPTION DRUG"]);
      expect(label.openfda.route).toEqual(["ORAL"]);
      expect(label.openfda.generic_name).toEqual([r.baseIngredientName]);
      expect(sha(label.boxed_warning.join("\n").replace(/\s+/g, " ").trim())).toBe(r.source.boxedWarningSha256);
    }
  });

  it("preserves the alternate live naproxen source as a separate product", () => {
    const dir = "docs/regulatory-source-review/issue-727-labels";
    const proof = JSON.parse(fs.readFileSync(`${dir}/live-recheck-summary.json`,"utf8"));
    expect(proof.fourBoxedWarningCohortHits).toBe(4);
    expect(proof.sameSetVersionMatches).toBe(4);
    expect(proof.comparableLagHits).toBe(0);
    const alt=proof.differentRepresentativeNaproxen;
    const raw=gunzipSync(fs.readFileSync(`${dir}/${alt.setId}.json.gz`));
    const history=gunzipSync(fs.readFileSync(`${dir}/${alt.setId}-history.json.gz`));
    const sha=(bytes:Buffer|string)=>createHash("sha256").update(bytes).digest("hex");
    expect(sha(raw)).toBe(alt.openfdaResponseSha256);
    expect(sha(history)).toBe(alt.dailyMedHistoryResponseSha256);
    const label=JSON.parse(raw.toString()).results[0];
    const dm=JSON.parse(history.toString()).data;
    expect(label.set_id).toBe(dm.spl.setid);
    expect(Number(label.version)).toBe(dm.history[0].spl_version);
    expect(Number(label.version)).toBe(alt.version);
    expect(sha(label.boxed_warning.join("\n").replace(/\s+/g," ").trim())).toBe(alt.boxedWarningSha256);
    expect(alt.setId).not.toBe(snapshot.records.find(r=>r.baseIngredientName==="NAPROXEN")?.source.setId);
  });

  it("does not generate new recommendations or change recommendation order or score", () => {
    const catalog=loadConditionCatalog(), kb=loadKnowledgeBase();
    const ordinary= recommend(catalog,kb,intakeSchema.parse({primaryConditions:["PTSD"]}));
    const contextual= recommend(catalog,kb,intakeSchema.parse({primaryConditions:["PTSD"],medications:["ciprofloxacin","levofloxacin","meloxicam","naproxen"]}));
    expect(contextual.recommendations.map(r=>[r.conditionId,r.score])).toEqual(ordinary.recommendations.map(r=>[r.conditionId,r.score]));
  });

  it("shows a non-nexus notice independently of the result list and not for unrelated inputs", () => {
    const html=renderToStaticMarkup(<MedicationLabelReviewNotices medications={["naproxen"]}/>);
    expect(html).toContain("NAPROXEN");
    expect(html).toContain("Representative DailyMed label");
    expect(html).toContain("review is pending");
    expect(html).toContain("not proof");
    expect(html).not.toContain("CIPROFLOXACIN");
    expect(renderToStaticMarkup(<MedicationLabelReviewNotices medications={["other medication"]}/>)).toBe("");
    for(const step of ["SuggestionsStep","EvidenceStep"]){
      const source=fs.readFileSync(`src/components/secondary/steps/${step}.tsx`,"utf8");
      expect(source).toContain("<MedicationLabelReviewNotices medications={medications} />");
    }
  });
});
