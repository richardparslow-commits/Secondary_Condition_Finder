import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { loadConditionCatalog } from "@/lib/catalog/load";
import { indexById } from "@/lib/catalog/lookup";
import { loadKnowledgeBase } from "@/lib/kb/load";
import { loadKbGraph } from "@/lib/kb/graph";
import { getPopulationResearchEvidence } from "@/lib/kb/runtime-evidence-guard.mts";
import { publishedMappings } from "@/lib/kb/lookup";
import { conditionMappingSchema, KbNodeMappingSchema, type ConditionMapping, type KbNodeMapping } from "@/lib/kb/schema";
import { buildClientCorpus, parseClientCorpus } from "@/lib/client-corpus";
import { recommend } from "@/lib/engine/recommend";
import { intakeSchema } from "@/lib/engine/types";
import { analyzeEvidenceText } from "@/lib/evidence/extract";
import { mapEvidenceToPathways } from "@/lib/evidence/pathway-mapper";
import { generateClaimPathwaysBounded } from "@/lib/engine/pathway-generator";
import { findIntermediatePathways } from "@/lib/engine/pathways";
import { formatClaimSummary } from "@/lib/engine/export";
import { buildNonServiceConnectedConditionResults } from "@/lib/secondary-workflow/suggestions";
import { buildActionPlan, actionPlanSteps, formatActionPlan } from "@/lib/secondary-workflow/action-plan";
import { buildComparisonRows, formatConditionComparison } from "@/lib/secondary-workflow/condition-comparison";
import { buildPathwayRecordChecklist, formatPathwayRecordChecklist } from "@/lib/secondary-workflow/pathway-record-checklist";
import { NonServiceConnectedConditionResult } from "@/components/NonServiceConnectedConditionResult";
import { SuggestionCard } from "@/components/SuggestionCard";
import { SecondarySuggestionItem } from "@/components/SecondarySuggestionItem";
import { ActionPlan } from "@/components/secondary/ActionPlan";
import { buildCausalMechanism, buildEvidentiaryProfile } from "./helpers/crg-fixtures";

const cases = [
  ["chronic-sinusitis", "sleep-apnea", "41969980", /Mendelian-randomization directional signal/],
  ["sleep-apnea", "anxiety-disorder", "30453780", /potentially bidirectional association/],
  ["sleep-apnea", "depressive-disorder", "38888794", /cross-sectional dose-response meta-analysis/],
  ["cauda-equina-syndrome", "erectile-dysfunction", "40380123", /does not isolate surgery as the cause/],
] as const;

const scopedCases = [
  ["anal-fistula", "fecal-incontinence", "33387100", /sphincter-cutting/],
  ["chronic-liver-disease", "cirrhosis-of-the-liver", "32108989", /hepatic fibrosis/],
  ["chronic-pyelonephritis", "chronic-kidney-disease", "11110586", /preserved renal function/],
  ["cushings-syndrome", "hypertension", "35950979", /glucocorticoid excess/],
  ["depressive-disorder", "erectile-dysfunction", "34247952", /specific psychotropic/],
  ["hyperparathyroidism", "kidney-stones", "36245251", /primary hyperparathyroidism/],
  ["hypertension", "chronic-kidney-disease", "40811497", /reverse direction/],
  ["hypertension", "congestive-heart-failure", "40811497", /heart-failure risk/],
  ["hypertensive-heart-disease", "congestive-heart-failure", "36082670", /cardiac remodeling/],
  ["hypogonadism", "osteoporosis", "29499097", /men with confirmed clinical hypogonadism/],
  ["implantable-cardiac-pacemaker", "heart-valve-disorders", "34389210", /tricuspid regurgitation/],
  ["ovarian-cancer", "peripheral-neuropathy", "24582486", /paclitaxel-containing/],
  ["pituitary-neoplasm", "visual-impairment", "32419072", /optic-chiasm compression/],
  ["ptsd", "erectile-dysfunction", "19473282", /SSRI exposure/],
  ["pulmonary-hypertension", "congestive-heart-failure", "36017548", /right-sided heart failure/],
  ["testicular-cancer", "hypogonadism", "27009402", /orchiectomy alone/],
  ["urethral-stricture", "hydronephrosis", "8571802", /objective obstruction/],
] as const;
const allCases = [...cases, ...scopedCases] as const;

const catalog = loadConditionCatalog();
const kb = loadKnowledgeBase();
const byId = indexById(catalog);
const initialBytes = JSON.stringify(kb);
const fallback = { live: false, sourceLabel: "Local reference fallback", environment: null, loadedCount: 0, totalAvailable: 0, match: null } as const;

function pair(source: string, target: string) {
  const intake = intakeSchema.parse({ primaryConditions: [source], diagnosedConditionIds: [source, target] });
  const rec = recommend(catalog, kb, intake).recommendations.find((r) => r.conditionId === target)!;
  expect(rec).toBeDefined();
  const rows = buildNonServiceConnectedConditionResults(catalog, [source, target], [source], [rec]);
  expect(rows).toHaveLength(1);
  return { rec, rows, primary: rec.contributingPrimaries.find((p) => p.id === source)! };
}

describe("21 source-to-render individual nexus safety restrictions", () => {
  it("preserves the synthetic PTSD→ED aggravation excerpt as related, not theory-matched, through the real runtime mapper", () => {
    const { rows } = pair("ptsd", "erectile-dysfunction");
    const quote = "Clinician impression: erectile dysfunction aggravated by service-connected PTSD.";
    const analysis = analyzeEvidenceText(quote, { sourceName: "Synthetic physician note", credential: "physician" }, ["ptsd", "erectile dysfunction"]);
    const mapped = mapEvidenceToPathways(rows, [analysis]);
    expect(mapped).toHaveLength(1);
    expect(mapped[0].nexusClaim).toBe("ASSOCIATION_ONLY");
    expect(mapped[0].status).toBe("related-excerpts");
    expect(mapped[0].direct).toHaveLength(0);
    expect(mapped[0].related.some(excerpt => excerpt.quote.includes("erectile dysfunction aggravated by service-connected PTSD"))).toBe(true);
  });

  it.each(allCases)("keeps %s to %s research-only with cited evidence intact", (source, target, pmid, wording) => {
    const { rec, rows, primary } = pair(source, target);
    const original = kb.find(m => m.id === source)!.suggestions.find(s => s.conditionId === target)!;
    expect(primary.nexusClaim?.nexusClassification).toBe("ASSOCIATION_ONLY");
    expect(primary.evidentiaryProfile?.etiologicalConsensus).toBe("NOT_ESTABLISHED");
    expect(primary.evidentiaryProfile?.vaNexusProbabilityAlignment).toBe("NOT_ASSERTED");
    expect(primary.causalMechanism?.mechanismCategory).toBe("NOT_ESTABLISHED");
    expect(primary.causalMechanism?.hypothesizedOnly).toBe(true);
    expect(primary.rationale).toMatch(wording);
    expect(primary.rationale).toContain("Research only:");
    expect(primary.evidentiaryProfile?.conservativeRationale).not.toMatch(/at-least-as-likely-as-not/i);
    expect(rec.etiologicalConsensus).toBe("NOT_ESTABLISHED");
    expect(rec.sourceReferences).toEqual(original.sourceReferences);
    expect(rec.sourceReferences.some(r => r.sourceUrl?.includes("/" + pmid + "/"))).toBe(true);
    expect(rec.intermediatePathways ?? []).toHaveLength(0);

    const html = renderToStaticMarkup(<NonServiceConnectedConditionResult result={rows[0]} vaReference={fallback} />);
    const isScoped = scopedCases.some(([a,b]) => a === source && b === target);
    expect(html).toContain(isScoped ? "Scope-limited research" : "Association-only research");
    expect(html).toContain("Not established");
    const population = getPopulationResearchEvidence(source, target)!;
    expect(population.sourcePmid).toBe(pmid);
    expect(population.individualNexus).toBe("NOT_ESTABLISHED");
    expect(population.summary).toMatch(wording);
    expect(html).toContain("Population-level medical evidence:");
    expect(html).toContain(population.label);
    expect(html).toContain("Individual nexus: Not established.");
    expect(html).toContain(`https://pubmed.ncbi.nlm.nih.gov/${pmid}/`);
    expect(html).toMatch(wording);
    expect(html).not.toContain("describes an established treatment effect");
    expect(html).not.toContain("is probable but individual-dependent");
    const legacy = renderToStaticMarkup(<SecondarySuggestionItem recommendation={rec} primaryId={source} vaReference={fallback} />);
    expect(legacy).toContain("Not established");
    expect(legacy).toMatch(wording);
    expect(legacy).toContain(population.label);
    expect(legacy).toContain("Individual nexus: Not established.");
    const standalone = renderToStaticMarkup(<SuggestionCard recommendation={rec} position={1} />);
    expect(standalone).toContain(isScoped ? "Scope-limited research" : "Association-only research");
    expect(standalone).toMatch(wording);
    expect(standalone).toContain(population.label);
    expect(standalone).toContain("Individual nexus: Not established.");
    if (isScoped) {
      expect(html).toContain("population-level or conditional relationship");
      expect(legacy).toContain("population-level or conditional relationship");
      expect(standalone).toContain("population-level or conditional relationship");
      expect(html).not.toContain("is not established as causal, which means the pathway rests on association");
    }

    const plan = buildActionPlan(rows);
    const planHtml = renderToStaticMarkup(<ActionPlan results={rows} />);
    const planText = formatActionPlan(plan);
    const claim = formatClaimSummary([rec], []);
    const checklist = formatPathwayRecordChecklist(buildPathwayRecordChecklist(rows));
    if (isScoped) {
      expect(checklist).toContain("Scope-limited research");
      expect(checklist).toMatch(wording);
    }
    const comparison = formatConditionComparison(buildComparisonRows(rows, [target], byId));
    for (const value of [planHtml, planText, claim, checklist, comparison]) {
      expect(value).toContain("ASSOCIATION_ONLY");
      expect(value).toContain(population.label);
      expect(value).toContain("Individual nexus: Not established");
      expect(value).not.toContain("AT_LEAST_AS_LIKELY_AS_NOT");
    }
    for (const value of [planHtml, planText, claim, comparison]) expect(value).toMatch(/association-only|research-only|scope-limited/i);
    expect(actionPlanSteps(plan[0]).map(step => step.action)).toContain("Keep the Research Lead Pending");
    expect(actionPlanSteps(plan[0]).map(step => step.action)).not.toContain("File and Track on VA.gov");
  });

  it("uses distinct education categories rather than treating recognized mechanisms as mere associations", () => {
    expect(getPopulationResearchEvidence("cushings-syndrome", "hypertension")?.kind).toBe("CONDITIONAL_MECHANISM");
    expect(getPopulationResearchEvidence("chronic-liver-disease", "cirrhosis-of-the-liver")?.kind).toBe("CONDITIONAL_MECHANISM");
    expect(getPopulationResearchEvidence("ovarian-cancer", "peripheral-neuropathy")?.kind).toBe("TREATMENT_SPECIFIC");
    expect(getPopulationResearchEvidence("sleep-apnea", "depressive-disorder")?.kind).toBe("OBSERVATIONAL_ASSOCIATION");
    expect(getPopulationResearchEvidence("chronic-sinusitis", "sleep-apnea")?.kind).toBe("DIRECTIONAL_HYPOTHESIS");
    expect(getPopulationResearchEvidence("chronic-pyelonephritis", "chronic-kidney-disease")?.kind).toBe("LIMITED_OR_MIXED");
    for (const [source,target] of [["hypertension","chronic-kidney-disease"], ["hypertension","congestive-heart-failure"], ["pituitary-neoplasm","visual-impairment"], ["pulmonary-hypertension","congestive-heart-failure"]]) {
      expect(getPopulationResearchEvidence(source,target)?.kind).toBe("SOURCE_RECONCILIATION_REQUIRED");
    }
    expect(getPopulationResearchEvidence("hypertension","cushings-syndrome")).toBeNull();
    expect(getPopulationResearchEvidence("synthetic-primary","synthetic-secondary")).toBeNull();
  });

  it("shows PTSD population association leads without counting them as authored/approved citations or a nexus", () => {
    const {rec, rows} = pair("ptsd", "erectile-dysfunction");
    const evidence = getPopulationResearchEvidence("ptsd", "erectile-dysfunction")!;
    expect(evidence.additionalResearch?.pmids).toEqual(["23679562","12429320","34257051"]);
    expect(evidence.additionalResearch?.summary).toContain("mixed ED-specific results");
    expect(rec.sourceReferences).toHaveLength(1);
    expect(rec.sourceReferences[0].sourceUrl).toContain("19473282");
    const html = renderToStaticMarkup(<NonServiceConnectedConditionResult result={rows[0]} vaReference={fallback}/>);
    const summary = formatClaimSummary([rec], []);
    for (const output of [html,summary]) {
      expect(output).toMatch(/unapproved supplementary research leads/i);
      expect(output).toContain("34257051");
      expect(output).toContain("Individual nexus: Not established.");
    }
    expect(buildComparisonRows(rows, ["erectile-dysfunction"], byId)[0].citationCount).toBe(1);
  });

  it("changes exactly 21 runtime suggestions without modifying authoritative records", () => {
    const projected = publishedMappings(kb);
    const changed: string[] = [];
    for (const mapping of kb.filter(m => !m.draft)) {
      const current = projected.get(mapping.id)!;
      expect(current.suggestions).toHaveLength(mapping.suggestions.length);
      expect(conditionMappingSchema.safeParse(current).success).toBe(true);
      for (let i=0; i<mapping.suggestions.length; i++) {
        if (JSON.stringify(mapping.suggestions[i]) !== JSON.stringify(current.suggestions[i])) {
          changed.push(mapping.id + "->" + current.suggestions[i].conditionId);
          expect(current.suggestions[i].rank).toBe(mapping.suggestions[i].rank);
          expect(current.suggestions[i].sourceReferences).toEqual(mapping.suggestions[i].sourceReferences);
        }
      }
    }
    expect(changed.sort()).toEqual(allCases.map(([source,target]) => source + "->" + target).sort());
    expect(JSON.stringify(kb)).toEqual(initialBytes);
  });

  it("applies equivalent restrictions to the generated and stale browser corpus", () => {
    const graph = [...loadKbGraph().values()];
    const corpus = buildClientCorpus(catalog, kb, graph);
    const stale = { ...corpus, publishedMappings: kb.filter(m => !m.draft) };
    const parsed = parseClientCorpus(stale);
    expect(parsed.publishedMappings).toEqual(parseClientCorpus(corpus).publishedMappings);
    for (const [source,target] of allCases) {
      const intake = intakeSchema.parse({ primaryConditions:[source], diagnosedConditionIds:[source,target] });
      const rec = recommend(parsed.conditions,parsed.publishedMappings,intake).recommendations.find(r => r.conditionId === target)!;
      expect(rec.contributingPrimaries[0].nexusClaim?.nexusClassification).toBe("ASSOCIATION_ONLY");
      expect(rec.etiologicalConsensus).toBe("NOT_ESTABLISHED");
    }
  });

  it.each(allCases)("fails closed if source changes from %s to %s", (source,target) => {
    const corpus = buildClientCorpus(catalog, kb, [...loadKbGraph().values()]);
    const modified = structuredClone(corpus);
    const candidate = modified.publishedMappings.find(m=>m.id===source)!.suggestions.find(s=>s.conditionId===target)!;
    candidate.sourceReferences[0].sourceUrl = "https://pubmed.ncbi.nlm.nih.gov/12345678/";
    expect(() => parseClientCorpus(modified)).toThrow(/source set changed/);
  });

  it("keeps a stronger unrelated primary from raising cauda equina's research-only sentence or legacy card", () => {
    const source = "cauda-equina-syndrome", target = "erectile-dysfunction", other = "synthetic-stronger-primary";
    // PTSD is itself now scoped. Use a fictional identity with a synthetic strong
    // profile to exercise the same mixed-strength rendering invariant.
    const model = kb.find(m => m.id === "ptsd")!;
    const sample = model.suggestions.find(s => s.conditionId === target)!;
    const syntheticMapping = {...model, id: other, suggestions: [{...sample, rank: 1, rationale: "Synthetic stronger lead used only for regression testing, not medical evidence."}]};
    const syntheticCatalog = [...catalog, {...byId.get("ptsd")!, id: other, name: "Synthetic stronger primary"}];
    const intake = intakeSchema.parse({ primaryConditions:[source,other], diagnosedConditionIds:[source,other,target] });
    const rec = recommend(syntheticCatalog,[...kb,syntheticMapping],intake).recommendations.find(r=>r.conditionId===target)!;
    expect(rec.contributingPrimaries).toHaveLength(2);
    expect(rec.etiologicalConsensus).not.toBe("NOT_ESTABLISHED");
    const rows = buildNonServiceConnectedConditionResults(syntheticCatalog,[source,other,target],[source,other],[rec]);
    const html = renderToStaticMarkup(<NonServiceConnectedConditionResult result={rows[0]} vaReference={fallback}/>);
    expect(html).toContain("Association-only research");
    expect(html).not.toMatch(/Cauda Equina Syndrome treatment leading to Erectile Dysfunction describes an established treatment effect/);
    expect(html).toMatch(/Cauda Equina Syndrome causing Erectile Dysfunction is not established as causal/);
    const legacy = renderToStaticMarkup(<SecondarySuggestionItem recommendation={rec} primaryId={source} vaReference={fallback}/>);
    expect(legacy).toContain("Not established");
    expect(legacy).not.toContain("Iatrogenic treatment effect");
    const plan = formatActionPlan(buildActionPlan(rows));
    expect(plan).toContain("Association-only research for Cauda Equina Syndrome");
    expect(plan).toContain("evaluate other research leads separately");
  });

  it("keeps mixed association-only and scope-limited actual research leads pending", () => {
    const source = "cauda-equina-syndrome", target = "erectile-dysfunction", other = "ptsd";
    const intake = intakeSchema.parse({primaryConditions:[source,other], diagnosedConditionIds:[source,other,target]});
    const rec = recommend(catalog,kb,intake).recommendations.find(r=>r.conditionId===target)!;
    expect(rec.contributingPrimaries).toHaveLength(2);
    expect(rec.etiologicalConsensus).toBe("NOT_ESTABLISHED");
    const rows = buildNonServiceConnectedConditionResults(catalog,[source,other,target],[source,other],[rec]);
    const plan = buildActionPlan(rows);
    const text = formatActionPlan(plan);
    expect(text).toContain("Association-only research for Cauda Equina Syndrome");
    expect(text).toMatch(/Scope-limited research for .*Stress Disorder/i);
    expect(actionPlanSteps(plan[0]).map(step=>step.action)).not.toContain("File and Track on VA.gov");
    expect(rec.contributingPrimaries.every(p=>p.evidentiaryProfile?.vaNexusProbabilityAlignment === "NOT_ASSERTED")).toBe(true);
  });

  it.each(allCases)("breaks migrated graph edges and alternate routes from %s to %s", (source, target) => {
    const intermediate = "intermediate-example", end = "downstream-example";
    function node(id: string, targets: string[]): KbNodeMapping {
      return KbNodeMappingSchema.parse({nodeId:id,outgoingEdges:targets.map((t,i)=>({
        sourceConditionId:id,targetConditionId:t,rank:i+1,nexusClaim:{nexusClassification:"DIRECT_CAUSATION"},
        causalMechanism:buildCausalMechanism({mechanismCategory:"MULTIFACTORIAL",hypothesizedOnly:false}),
        evidentiaryProfile:buildEvidentiaryProfile({etiologicalConsensus:"PROBABLE",vaNexusProbabilityAlignment:"AT_LEAST_AS_LIKELY_AS_NOT"}),
        rationale:"Synthetic graph fixture, not clinical evidence.",evidenceGaps:["Synthetic chronology"]
      }))});
    }
    const raw = new Map([node(source,[target,intermediate]),node(target,[end]),node(intermediate,[target])].map(n=>[n.nodeId,n]));
    const {pathways}=generateClaimPathwaysBounded(source,raw);
    expect(pathways.map(p=>[p.terminalConditionId,p.compositeNexus])).toEqual([
      [target,"ASSOCIATION_ONLY_CHAIN_BROKEN"],[intermediate,"DIRECT_CAUSATION"],
    ]);
    expect(pathways[0].hops[0].edge.evidentiaryProfile.vaNexusProbabilityAlignment).toBe("NOT_ASSERTED");
    expect(raw.get(source)!.outgoingEdges[0].nexusClaim.nexusClassification).toBe("DIRECT_CAUSATION");
  });

  it.each(allCases)("legacy two-hop composer refuses restricted hops and alternative routes from %s to %s", (source,target) => {
    const middle = "intermediate-example", end = "downstream-example";
    // A fixed direct-causal synthetic template keeps the unaffected control hop independent of the selected source.
    const original = kb.find(m=>m.id==="chronic-sinusitis")!.suggestions.find(s=>s.conditionId==="sleep-apnea")!;
    const make = (id:string, destinations:string[]):ConditionMapping => ({
      id,draft:false,todo:[],suggestions:destinations.map((id,i)=>({...original,conditionId:id,rank:i+1}))
    });
    const mappings = new Map([make(source,[target,middle]),make(target,[end]),make(middle,[target,end])].map(m=>[m.id,m]));
    const by = new Map([source,target,middle,end].map(id=>[id,{id,name:id}]));
    const result=findIntermediatePathways(by.get(source)!,mappings,by,new Set([target,end]),new Set([source]));
    expect(result.map(r=>[r.intermediateId,r.targetId])).toEqual([[middle,end]]);
  });
});
