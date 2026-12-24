import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { loadConditionCatalog } from "@/lib/catalog/load";
import { indexById } from "@/lib/catalog/lookup";
import { loadKnowledgeBase } from "@/lib/kb/load";
import { loadKbGraph } from "@/lib/kb/graph";
import { publishedMappings } from "@/lib/kb/lookup";
import { conditionMappingSchema, KbNodeMappingSchema, type ConditionMapping, type KbNodeMapping } from "@/lib/kb/schema";
import { buildClientCorpus, parseClientCorpus } from "@/lib/client-corpus";
import { recommend } from "@/lib/engine/recommend";
import { intakeSchema } from "@/lib/engine/types";
import { generateClaimPathwaysBounded } from "@/lib/engine/pathway-generator";
import { findIntermediatePathways } from "@/lib/engine/pathways";
import { formatClaimSummary } from "@/lib/engine/export";
import { buildNonServiceConnectedConditionResults } from "@/lib/secondary-workflow/suggestions";
import { buildActionPlan, actionPlanSteps, formatActionPlan } from "@/lib/secondary-workflow/action-plan";
import { buildComparisonRows, formatConditionComparison } from "@/lib/secondary-workflow/condition-comparison";
import { buildPathwayRecordChecklist, formatPathwayRecordChecklist } from "@/lib/secondary-workflow/pathway-record-checklist";
import { NonServiceConnectedConditionResult } from "@/components/NonServiceConnectedConditionResult";
import { SecondarySuggestionItem } from "@/components/SecondarySuggestionItem";
import { ActionPlan } from "@/components/secondary/ActionPlan";
import { buildCausalMechanism, buildEvidentiaryProfile } from "./helpers/crg-fixtures";

const cases = [
  ["chronic-sinusitis", "sleep-apnea", "41969980", /Mendelian-randomization directional signal/],
  ["sleep-apnea", "anxiety-disorder", "30453780", /potentially bidirectional association/],
  ["sleep-apnea", "depressive-disorder", "38888794", /cross-sectional dose-response meta-analysis/],
  ["cauda-equina-syndrome", "erectile-dysfunction", "40380123", /does not isolate surgery as the cause/],
] as const;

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

describe("four source-to-render association-only safety restrictions", () => {
  it.each(cases)("keeps %s to %s research-only with cited evidence intact", (source, target, pmid, wording) => {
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
    expect(html).toContain("Association-only research");
    expect(html).toContain("Not established");
    expect(html).toMatch(wording);
    expect(html).not.toContain("describes an established treatment effect");
    expect(html).not.toContain("is probable but individual-dependent");
    const legacy = renderToStaticMarkup(<SecondarySuggestionItem recommendation={rec} primaryId={source} vaReference={fallback} />);
    expect(legacy).toContain("Not established");
    expect(legacy).toMatch(wording);

    const plan = buildActionPlan(rows);
    const planHtml = renderToStaticMarkup(<ActionPlan results={rows} />);
    const planText = formatActionPlan(plan);
    const claim = formatClaimSummary([rec], []);
    const checklist = formatPathwayRecordChecklist(buildPathwayRecordChecklist(rows));
    const comparison = formatConditionComparison(buildComparisonRows(rows, [target], byId));
    for (const value of [planHtml, planText, claim, checklist, comparison]) {
      expect(value).toContain("ASSOCIATION_ONLY");
      expect(value).not.toContain("AT_LEAST_AS_LIKELY_AS_NOT");
    }
    for (const value of [planHtml, planText, claim, comparison]) expect(value).toMatch(/association-only|research-only/i);
    expect(actionPlanSteps(plan[0]).map(step => step.action)).toContain("Keep the Research Lead Pending");
    expect(actionPlanSteps(plan[0]).map(step => step.action)).not.toContain("File and Track on VA.gov");
  });

  it("changes exactly four runtime suggestions without modifying authoritative records", () => {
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
    expect(changed.sort()).toEqual(cases.map(([source,target]) => source + "->" + target).sort());
    expect(JSON.stringify(kb)).toEqual(initialBytes);
  });

  it("applies equivalent restrictions to the generated and stale browser corpus", () => {
    const graph = [...loadKbGraph().values()];
    const corpus = buildClientCorpus(catalog, kb, graph);
    const stale = { ...corpus, publishedMappings: kb.filter(m => !m.draft) };
    const parsed = parseClientCorpus(stale);
    expect(parsed.publishedMappings).toEqual(parseClientCorpus(corpus).publishedMappings);
    for (const [source,target] of cases) {
      const intake = intakeSchema.parse({ primaryConditions:[source], diagnosedConditionIds:[source,target] });
      const rec = recommend(parsed.conditions,parsed.publishedMappings,intake).recommendations.find(r => r.conditionId === target)!;
      expect(rec.contributingPrimaries[0].nexusClaim?.nexusClassification).toBe("ASSOCIATION_ONLY");
      expect(rec.etiologicalConsensus).toBe("NOT_ESTABLISHED");
    }
  });

  it("fails closed if a restricted source is substituted or expanded without re-screening", () => {
    const corpus = buildClientCorpus(catalog, kb, [...loadKbGraph().values()]);
    const modified = structuredClone(corpus);
    const candidate = modified.publishedMappings.find(m=>m.id==="chronic-sinusitis")!.suggestions.find(s=>s.conditionId==="sleep-apnea")!;
    candidate.sourceReferences[0].sourceUrl = "https://pubmed.ncbi.nlm.nih.gov/12345678/";
    expect(() => parseClientCorpus(modified)).toThrow(/source set changed/);
  });

  it("keeps a stronger unrelated primary from raising cauda equina's research-only sentence or legacy card", () => {
    const source = "cauda-equina-syndrome", target = "erectile-dysfunction", other = "ptsd";
    const intake = intakeSchema.parse({ primaryConditions:[source,other], diagnosedConditionIds:[source,other,target] });
    const rec = recommend(catalog,kb,intake).recommendations.find(r=>r.conditionId===target)!;
    expect(rec.contributingPrimaries).toHaveLength(2);
    expect(rec.etiologicalConsensus).not.toBe("NOT_ESTABLISHED");
    const rows = buildNonServiceConnectedConditionResults(catalog,[source,other,target],[source,other],[rec]);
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

  it("breaks a future migrated graph edge and disallows an alternate causal chain to the exact restricted endpoint", () => {
    const source = "chronic-sinusitis", target = "sleep-apnea", intermediate = "intermediate-example", end = "downstream-example";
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

  it("legacy two-hop composer refuses direct restricted hops and alternative routes to withheld endpoints", () => {
    const source = "chronic-sinusitis", target = "sleep-apnea", middle = "intermediate-example", end = "downstream-example";
    const original = kb.find(m=>m.id===source)!.suggestions[0];
    const make = (id:string, destinations:string[]):ConditionMapping => ({
      id,draft:false,todo:[],suggestions:destinations.map((id,i)=>({...original,conditionId:id,rank:i+1}))
    });
    const mappings = new Map([make(source,[target,middle]),make(target,[end]),make(middle,[target,end])].map(m=>[m.id,m]));
    const by = new Map([source,target,middle,end].map(id=>[id,{id,name:id}]));
    const result=findIntermediatePathways(by.get(source)!,mappings,by,new Set([target,end]),new Set([source]));
    expect(result.map(r=>[r.intermediateId,r.targetId])).toEqual([[middle,end]]);
  });
});
