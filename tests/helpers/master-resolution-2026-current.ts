import fs from "node:fs";
import path from "node:path";
import { expect } from "vitest";

type SourceReference = {
  citation?: string;
  note?: string;
  sourceUrl?: string;
  verified?: boolean;
  verificationScope?: string;
  sourceCheckedOn?: string;
  sourceLocator?: string;
};

type Suggestion = {
  conditionId: string;
  pathwayIntelligence?: unknown;
  sourceReferences?: SourceReference[];
};

type Mapping = {
  draft: boolean;
  suggestions?: Suggestion[];
};

type LedgerIdentity = { id: string; disposition: string };
type LedgerWave = { identities?: LedgerIdentity[] };
type ExpansionLedger = { waves?: LedgerWave[] };

type VerificationRow = {
  primaryId: string;
  targetId: string;
  decision: "as-written" | "narrowed" | "replacement";
  current: { pmid: string };
  finalApproved: {
    pmid: string;
    sourceUrl: string;
    publicationGuard: string;
  };
};

type VerificationLedger = {
  ledgerStatus: string;
  approvalState: {
    rowsReviewed: number;
    asWritten: number;
    narrowed: number;
    replacements: number;
    finalUniquePmids: number;
  };
  rows: VerificationRow[];
};

const root = process.cwd();
const kbDir = path.join(root, "data", "knowledge-base");
const approvedPath = path.join(root, "docs", "clinical-mapping-master-resolution-2026-approved-disposition.json");
const verificationPath = path.join(root, "docs", "clinical-mapping-master-resolution-citation-verification-2026-approved-ledger.json");

const load = (id: string): Mapping =>
  JSON.parse(fs.readFileSync(path.join(kbDir, `${id}.json`), "utf8")) as Mapping;

const stringTreeContains = (value: unknown, needle: string): boolean => {
  if (typeof value === "string") return value.includes(needle);
  if (Array.isArray(value)) return value.some((item) => stringTreeContains(item, needle));
  if (value && typeof value === "object") {
    return Object.values(value as Record<string, unknown>).some((item) => stringTreeContains(item, needle));
  }
  return false;
};

export const isMasterResolution2026Active = () => {
  if (!fs.existsSync(approvedPath)) return false;
  const d = JSON.parse(fs.readFileSync(approvedPath, "utf8")) as { status?: string };
  return d.status === "APPROVED-AND-IMPLEMENTED-LOCALLY";
};

export const assertMasterResolution2026CurrentState = () => {
  const d = JSON.parse(fs.readFileSync(approvedPath, "utf8")) as {
    approvedRelationships: Array<{ primaryId: string; targetId: string; pmid: string }>;
    newIdentities: Array<{ id: string; role: string }>;
    conditionResolutions: Array<{ id: string; masterResolution: string }>;
    implementationResult: { promotedWaveIds: string[]; waveCountsAfter: Record<string, number> };
  };
  const v = JSON.parse(fs.readFileSync(verificationPath, "utf8")) as VerificationLedger;

  expect(d.approvedRelationships).toHaveLength(39);
  expect(new Set(d.approvedRelationships.map((r) => r.primaryId)).size).toBe(35);
  expect(d.newIdentities).toHaveLength(9);
  expect(d.conditionResolutions).toHaveLength(197);
  expect(v.ledgerStatus).toBe("APPROVED-AND-IMPLEMENTED-LOCALLY");
  expect(v.approvalState.rowsReviewed).toBe(39);
  expect(v.approvalState.asWritten).toBe(23);
  expect(v.approvalState.narrowed).toBe(14);
  expect(v.approvalState.replacements).toBe(2);
  expect(v.approvalState.finalUniquePmids).toBe(36);

  const files = fs.readdirSync(kbDir).filter((name) => name.endsWith(".json"));
  expect(files).toHaveLength(819);
  const mappings: Mapping[] = files.map((name) => JSON.parse(fs.readFileSync(path.join(kbDir, name), "utf8")) as Mapping);
  expect(mappings.filter((m) => m.draft === false)).toHaveLength(231);
  expect(mappings.filter((m) => m.draft === true)).toHaveLength(588);

  for (const row of v.rows) {
    const mapping = load(row.primaryId);
    expect(mapping.draft).toBe(false);
    const suggestion = (mapping.suggestions ?? []).find((s) => s.conditionId === row.targetId);
    expect(suggestion).toBeTruthy();
    if (!suggestion) throw new Error(`missing verified suggestion ${row.primaryId}->${row.targetId}`);
    expect(suggestion.pathwayIntelligence).toBeUndefined();
    expect(suggestion.sourceReferences).toHaveLength(1);
    const source = suggestion.sourceReferences?.[0];
    expect(source?.verified).toBe(true);
    expect(source?.verificationScope).toBe("clinical-evidence");
    expect(source?.sourceUrl).toBe(row.finalApproved.sourceUrl);
    expect(source?.citation ?? "").toContain(`PMID ${row.finalApproved.pmid}`);
    expect(stringTreeContains(suggestion, row.finalApproved.publicationGuard)).toBe(true);
    if (row.decision === "replacement") {
      expect(source?.citation ?? "").not.toContain(`PMID ${row.current.pmid}`);
      expect(source?.sourceUrl ?? "").not.toContain(`/${row.current.pmid}/`);
      expect(source?.sourceLocator ?? "").toContain(`supersedes unverified PMID ${row.current.pmid}`);
    }
  }

  const finalClosed = d.conditionResolutions.filter((row) =>
    row.masterResolution.startsWith("FINAL-CLOSE") ||
    row.masterResolution.startsWith("RESOLVE-BY") ||
    row.masterResolution.startsWith("RESOLVED-PRIOR"),
  );
  const postResolutionPromotedIds = new Set<string>(["acne-scarring","addisons-disease","ageusia","agoraphobia","agranulocytosis","al-amyloidosis","alopecia-areata","als","amebic-liver-abscess","ankle-strain","binge-eating-disorder","bladder-cancer","body-dysmorphic-disorder","cataracts","chronic-bronchitis","chronic-fatigue-syndrome","cyclothymic-disorder","endometrial-cancer","fecal-incontinence","fibromyalgia"]);
  const trackedDraftLockIds = new Set([
    ...finalClosed.map((row) => row.id),
    ...d.newIdentities.filter((row) => row.role === "target-only-draft").map((row) => row.id),
  ]);
  for (const id of postResolutionPromotedIds) {
    expect(trackedDraftLockIds.has(id)).toBe(true);
  }
  const assertClosedOrPostResolutionPromoted = (id: string) => {
    const mapping = load(id);
    if (!postResolutionPromotedIds.has(id)) {
      expect(mapping.draft).toBe(true);
      return;
    }
    expect(mapping.draft).toBe(false);
    expect((mapping as { todo?: unknown[] }).todo ?? []).toHaveLength(0);
    const suggestions = mapping.suggestions ?? [];
    expect(suggestions.length).toBeGreaterThanOrEqual(1);
    for (const s of suggestions) {
      const sRefs = s.sourceReferences ?? [];
      expect(sRefs.length).toBeGreaterThanOrEqual(1);
      for (const r of sRefs) {
        expect(r.verified).toBe(true);
        expect(r.verificationScope).toBe("clinical-evidence");
      }
    }
  };
  for (const row of finalClosed) assertClosedOrPostResolutionPromoted(row.id);

  for (const row of d.newIdentities) {
    if (row.role === "target-only-draft") {
      assertClosedOrPostResolutionPromoted(row.id);
      const suggestions = load(row.id).suggestions ?? [];
      const me12DraftPrimary =
        row.id === "reactive-arthritis"
          ? { targetId: "uveitis", pmid: "34528623" }
          : row.id === "pulmonary-embolism"
            ? { targetId: "pulmonary-hypertension", pmid: "35081846" }
            : undefined;
      if (me12DraftPrimary) {
        expect(suggestions).toHaveLength(1);
        const me12Suggestion = suggestions[0] as Suggestion & {
          rank: number;
          evidentiaryProfile: { etiologicalConsensus: string };
        };
        expect(me12Suggestion.conditionId).toBe(me12DraftPrimary.targetId);
        expect(me12Suggestion.rank).toBe(1);
        expect(me12Suggestion.evidentiaryProfile.etiologicalConsensus).toBe("NOT_ESTABLISHED");
        expect(me12Suggestion.pathwayIntelligence).toBeUndefined();
        expect(me12Suggestion.sourceReferences).toHaveLength(1);
        const me12SourceReference = me12Suggestion.sourceReferences![0]!;
        expect(me12SourceReference.verified).toBe(true);
        expect(me12SourceReference.verificationScope).toBe(
          "clinical-evidence",
        );
        expect(me12SourceReference.sourceUrl).toContain(
          `/${me12DraftPrimary.pmid}/`,
        );
      } else if (row.id === "endometrial-cancer") {
        expect(suggestions).toHaveLength(1);
        const me13Suggestion = suggestions[0] as Suggestion & {
          rank: number;
          evidentiaryProfile: { etiologicalConsensus: string };
        };
        expect(me13Suggestion.conditionId).toBe("lymphedema");
        expect(me13Suggestion.rank).toBe(1);
        expect(me13Suggestion.evidentiaryProfile.etiologicalConsensus).toBe("NOT_ESTABLISHED");
        expect(me13Suggestion.pathwayIntelligence).toBeUndefined();
        expect(me13Suggestion.sourceReferences).toHaveLength(1);
        const me13SourceReference = me13Suggestion.sourceReferences![0]!;
        expect(me13SourceReference.verified).toBe(true);
        expect(me13SourceReference.verificationScope).toBe(
          "clinical-evidence",
        );
        expect(me13SourceReference.sourceUrl).toContain("/33396373/");
      } else if (row.id === "acne-scarring") {
        const me29Suggestion = suggestions[0] as Suggestion & {
          rank: number;
          evidentiaryProfile: { etiologicalConsensus: string };
        };
        expect(suggestions).toHaveLength(1);
        expect(me29Suggestion.conditionId).toBe("depressive-disorder");
        expect(me29Suggestion.rank).toBe(1);
        expect(me29Suggestion.evidentiaryProfile.etiologicalConsensus).toBe("NOT_ESTABLISHED");
        expect(me29Suggestion.pathwayIntelligence).toBeUndefined();
        expect(me29Suggestion.sourceReferences).toHaveLength(1);
        const me29SourceReference = me29Suggestion.sourceReferences![0]!;
        expect(me29SourceReference.verified).toBe(true);
        expect(me29SourceReference.verificationScope).toBe("clinical-evidence");
        expect(me29SourceReference.sourceUrl).toContain("/40437720/");
      } else if (row.id === "amebic-liver-abscess") {
        const me31Suggestion = suggestions[0] as Suggestion & {
          rank: number;
          evidentiaryProfile: { etiologicalConsensus: string };
        };
        expect(suggestions).toHaveLength(1);
        expect(me31Suggestion.conditionId).toBe("pleural-effusion");
        expect(me31Suggestion.rank).toBe(1);
        expect(me31Suggestion.evidentiaryProfile.etiologicalConsensus).toBe("NOT_ESTABLISHED");
        expect(me31Suggestion.pathwayIntelligence).toBeUndefined();
        expect(me31Suggestion.sourceReferences).toHaveLength(1);
        const me31SourceReference = me31Suggestion.sourceReferences![0]!;
        expect(me31SourceReference.verified).toBe(true);
        expect(me31SourceReference.verificationScope).toBe("clinical-evidence");
        expect(me31SourceReference.sourceUrl).toContain("/41068883/");
      } else if (row.id === "guillain-barre-syndrome") {
        // D1 batch 40 (2026-09-23): two ASSOCIATION_ONLY draft mappings authored from
        // this target-only-draft identity (case-matching pain + psychological burden),
        // following the me12/me13/me29/me31 branch precedent; refs are pending
        // verification under the Citation Verification SOP.
        expect(suggestions).toHaveLength(2);
        const gbsPain = suggestions[0] as Suggestion & {
          rank: number;
          evidentiaryProfile: { etiologicalConsensus: string };
        };
        const gbsMood = suggestions[1] as Suggestion & {
          rank: number;
          evidentiaryProfile: { etiologicalConsensus: string };
        };
        expect(gbsPain.conditionId).toBe("unexplained-chronic-pain");
        expect(gbsMood.conditionId).toBe("depressive-disorder");
        expect(gbsPain.rank).toBe(1);
        expect(gbsMood.rank).toBe(2);
        expect(gbsPain.evidentiaryProfile.etiologicalConsensus).toBe("NOT_ESTABLISHED");
        expect(gbsMood.evidentiaryProfile.etiologicalConsensus).toBe("NOT_ESTABLISHED");
        expect(gbsPain.pathwayIntelligence).toBeUndefined();
        expect(gbsMood.pathwayIntelligence).toBeUndefined();
        expect(gbsPain.sourceReferences).toHaveLength(3);
        expect(gbsMood.sourceReferences).toHaveLength(3);
        const gbsPainUrls = (gbsPain.sourceReferences ?? []).map((r) => r.sourceUrl).join(" ");
        const gbsMoodUrls = (gbsMood.sourceReferences ?? []).map((r) => r.sourceUrl).join(" ");
        for (const pmid of ["39687605", "32192820", "30142753"]) {
          expect(gbsPainUrls).toContain(`/${pmid}/`);
        }
        for (const pmid of ["31369576", "23299621", "39687605"]) {
          expect(gbsMoodUrls).toContain(`/${pmid}/`);
        }
        for (const ref of [...(gbsPain.sourceReferences ?? []), ...(gbsMood.sourceReferences ?? [])]) {
          expect(ref.verified).toBe(false);
          expect(ref.verificationScope).toBe("clinical-evidence");
        }
      } else {
        expect(suggestions).toHaveLength(0);
      }
    } else {
      expect(load(row.id).draft).toBe(false);
    }
  }

  const refs: SourceReference[] = mappings.flatMap((m) =>
    (m.suggestions ?? []).flatMap((s) => s.sourceReferences ?? []),
  );
  expect(refs).toHaveLength(1704);
  expect(refs.filter((r) => r.verified === true)).toHaveLength(398);
  expect(refs.filter((r) => r.verified === false)).toHaveLength(1306);
  const clinical = refs.filter((r) => r.verificationScope === "clinical-evidence");
  expect(clinical).toHaveLength(1699);
  expect(clinical.filter((r) => Boolean(r.sourceUrl))).toHaveLength(1699);

  const verifiedBaseline = [{"primaryId": "abdominal-hernia", "targetId": "depressive-disorder", "citation": "IsHak et al., Pain and Depression: A Systematic Review, PMID 30407234", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/30407234/", "verificationScope": "clinical-evidence"}, {"primaryId": "abdominal-hernia", "targetId": "depressive-disorder", "citation": "38 CFR 3.310", "sourceUrl": "https://www.law.cornell.edu/cfr/text/38/3.310", "verificationScope": "legal-framework"}, {"primaryId": "achalasia", "targetId": "esophageal-cancer", "citation": "Low et al., Risk of Esophageal Cancer in Achalasia: A Matched Cohort Study Using the Nationwide Veterans Affairs Achalasia Cohort, Am J Gastroenterol. 2024;119(4):635-645. PMID 37975607", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/37975607/", "verificationScope": "clinical-evidence"}, {"primaryId": "acl-injury", "targetId": "osteoarthritis", "citation": "Webster and Hewett, Anterior Cruciate Ligament Injury and Knee Osteoarthritis: An Umbrella Systematic Review and Meta-analysis, Clin J Sport Med. 2022;32:145-152. PMID 33852440", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/33852440/", "verificationScope": "clinical-evidence"}, {"primaryId": "acromegaly", "targetId": "hypertension", "citation": "Giustina et al., Consensus on acromegaly complications: an update, Pituitary. 2026;29(3):76. doi:10.1007/s11102-026-01639-z. PMID 42050227", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/42050227/", "verificationScope": "clinical-evidence"}, {"primaryId": "actinomycosis", "targetId": "cardiac-inflammatory-disease", "citation": "Infective endocarditis by Actinomyces species: a systematic review. Journal of chemotherapy (Florence, Italy). 2023. doi:10.1080/1120009X.2022.2061182. PMID 35383546", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/35383546/", "verificationScope": "clinical-evidence"}, {"primaryId": "adrenal-histoplasmosis", "targetId": "addisons-disease", "citation": "Singh M, Chandy DD, Bharani T, et al. Clinical outcomes and cortical reserve in adrenal histoplasmosis-A retrospective follow-up study of 40 patients. Clin Endocrinol (Oxf). 2019;90(4):534-541. PMID 30656706", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/30656706/", "verificationScope": "clinical-evidence"}, {"primaryId": "amputation-or-loss-of-use", "targetId": "depressive-disorder", "citation": "Mckechnie and John, Anxiety and depression following traumatic limb amputation: a systematic review, Injury. 2014;45:1859-1866. PMID 25294119", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/25294119/", "verificationScope": "clinical-evidence"}, {"primaryId": "anal-fistula", "targetId": "fecal-incontinence", "citation": "Litta F et al. Tech Coloproctol. 2021;25(4):385-399. PMID 33387100", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/33387100/", "verificationScope": "clinical-evidence"}, {"primaryId": "anemia", "targetId": "chronic-kidney-disease", "citation": "Predictors associated with sickle cell nephropathy: a systematic review. Revista da Associacao Medica Brasileira (1992). 2021. doi:10.1590/1806-9282.67.02.20200676. PMID 34406259", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/34406259/", "verificationScope": "clinical-evidence"}, {"primaryId": "ankylosing-spondylitis", "targetId": "osteoporosis", "citation": "Osteoporosis in ankylosing spondylitis. Current rheumatology reports. 2010. doi:10.1007/s11926-010-0122-1. PMID 20680529", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/20680529/", "verificationScope": "clinical-evidence"}, {"primaryId": "anorexia-nervosa", "targetId": "osteoporosis", "citation": "Osteoporosis and eating disorders. Journal of pediatric and adolescent gynecology. 1999. doi:10.1016/s1083-3188(00)86626-7. PMID 10326187", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/10326187/", "verificationScope": "clinical-evidence"}, {"primaryId": "asthma", "targetId": "sleep-apnea", "citation": "Ferreira et al., Sleep Medicine (2025), PMID 40774162", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/40774162/", "verificationScope": "clinical-evidence"}, {"primaryId": "barretts-esophagus", "targetId": "esophageal-cancer", "citation": "Wani et al., AGA Clinical Practice Guideline on Surveillance of Barrett's Esophagus, Gastroenterology. 2025;169(6):1184-1231. PMID 41125322", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/41125322/", "verificationScope": "clinical-evidence"}, {"primaryId": "benign-prostatic-hyperplasia", "targetId": "chronic-kidney-disease", "citation": "Benign Prostatic Hyperplasia Increases Long-term Chronic Kidney Disease Risk. Mayo Clinic proceedings. 2025. doi:10.1016/j.mayocp.2024.11.024. PMID 40196966", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/40196966/", "verificationScope": "clinical-evidence"}, {"primaryId": "bronchiolitis", "targetId": "asthma", "citation": "Association between early bronchiolitis and the development of childhood asthma: a meta-analysis. BMJ open. 2021. doi:10.1136/bmjopen-2020-043956. PMID 34049905", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/34049905/", "verificationScope": "clinical-evidence"}, {"primaryId": "brucellosis", "targetId": "cardiac-inflammatory-disease", "citation": "Brucella Prosthetic Valve Endocarditis: A Systematic Review. Journal of the Saudi Heart Association. 2021. doi:10.37616/2212-5043.1257. PMID 34447668", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/34447668/", "verificationScope": "clinical-evidence"}, {"primaryId": "cardiomyopathy", "targetId": "congestive-heart-failure", "citation": "Arbelo et al., 2023 ESC Guidelines for the management of cardiomyopathies, Eur Heart J. 2023;44:3503-3626. PMID 37622657", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/37622657/", "verificationScope": "clinical-evidence"}, {"primaryId": "cauda-equina-syndrome", "targetId": "erectile-dysfunction", "citation": "Moradi et al., BMC Musculoskeletal Disorders (2025), PMID 40380123", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/40380123/", "verificationScope": "clinical-evidence"}, {"primaryId": "celiac-disease", "targetId": "schizophrenia", "citation": "Association between celiac disease and schizophrenia: a meta-analysis. European journal of gastroenterology & hepatology. 2018. doi:10.1097/MEG.0000000000001048. PMID 29280918", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/29280918/", "verificationScope": "clinical-evidence"}, {"primaryId": "charcot-arthropathy", "targetId": "amputation-or-loss-of-use", "citation": "Long-term follow-up of conservative treatment of Charcot feet. Archives of orthopaedic and trauma surgery. 2022. doi:10.1007/s00402-021-03881-5. PMID 33829302", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/33829302/", "verificationScope": "clinical-evidence"}, {"primaryId": "chronic-liver-disease", "targetId": "cirrhosis-of-the-liver", "citation": "Chinese Society of Hepatology et al., Consensus on the diagnosis and treatment of hepatic fibrosis (2019), J Dig Dis. 2020;21:127-138. PMID 32108989", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/32108989/", "verificationScope": "clinical-evidence"}, {"primaryId": "chronic-pyelonephritis", "targetId": "chronic-kidney-disease", "citation": "Goodship et al., Long-term follow-up of patients presenting to adult nephrologists with chronic pyelonephritis and 'normal' renal function, QJM. 2000;93:799-803. PMID 11110586", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/11110586/", "verificationScope": "clinical-evidence"}, {"primaryId": "chronic-rhinitis", "targetId": "sleep-apnea", "citation": "Ferreira NB, Ponte A, Grande AC, et al. Frequency of obstructive sleep apnea in patients with asthma or allergic rhinitis: a systematic review and meta-analysis. Sleep Med. 2025;134:106705. PMID 40774162", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/40774162/", "verificationScope": "clinical-evidence"}, {"primaryId": "chronic-sinusitis", "targetId": "sleep-apnea", "citation": "Zhai JH, Zhu LL, Chen SQ, Jian X, Chen C. Association between chronic rhinosinusitis and obstructive sleep apnea: evidence from systematic review, meta-analysis, and Mendelian Randomization. Sleep Biol Rhythms. 2026;24(2):183-194. PMID 41969980", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/41969980/", "verificationScope": "clinical-evidence"}, {"primaryId": "cirrhosis-of-the-liver", "targetId": "osteoporosis", "citation": "Osteoporosis in primary biliary cirrhosis of the liver. Przeglad gastroenterologiczny. 2014. doi:10.5114/pg.2014.42502. PMID 25061487", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/25061487/", "verificationScope": "clinical-evidence"}, {"primaryId": "congestive-heart-failure", "targetId": "depressive-disorder", "citation": "Depression in Heart Failure: A Systematic Review", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/32802590/", "verificationScope": "clinical-evidence"}, {"primaryId": "copd", "targetId": "sleep-apnea", "citation": "Czerwaty et al., Biomedicines (2023), PMID 36672523", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/36672523/", "verificationScope": "clinical-evidence"}, {"primaryId": "cushings-syndrome", "targetId": "hypertension", "citation": "Fallo et al., Diagnosis and management of hypertension in patients with Cushing's syndrome: a position statement and consensus of the Working Group on Endocrine Hypertension of the European Society of Hypertension, J Hypertens. 2022;40(11):2085-2101. PMID 35950979", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/35950979/", "verificationScope": "clinical-evidence"}, {"primaryId": "depressive-disorder", "targetId": "sleep-apnea", "citation": "Alonso-Pedrero et al., Effects of antidepressant and antipsychotic use on weight gain: A systematic review, PMID 31524318", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/31524318/", "verificationScope": "clinical-evidence"}, {"primaryId": "depressive-disorder", "targetId": "sleep-apnea", "citation": "Esmaeili et al., The relationship between obesity and obstructive sleep apnea in four community-based cohorts: an individual participant data meta-analysis, PMID 40330547", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/40330547/", "verificationScope": "clinical-evidence"}, {"primaryId": "depressive-disorder", "targetId": "erectile-dysfunction", "citation": "Erectile and Ejaculatory Dysfunction Associated with Use of Psychotropic Drugs: A Systematic Review, PMID 34247952", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/34247952/", "verificationScope": "clinical-evidence"}, {"primaryId": "diabetes-mellitus-type-1", "targetId": "chronic-kidney-disease", "citation": "American Diabetes Association Professional Practice Committee for Diabetes, 11. Chronic Kidney Disease and Risk Management: Standards of Care in Diabetes—2026, Diabetes Care. 2026;49(Suppl 1):S246-S260. PMID 41358881", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/41358881/", "verificationScope": "clinical-evidence"}, {"primaryId": "diabetes-mellitus-type-2", "targetId": "gerd", "citation": "Glucagon-Like Peptide-1 Receptor Agonists and Risk for Gastroesophageal Reflux Disease in Patients With Type 2 Diabetes : A Population-Based Cohort Study. Annals of internal medicine. 2025. doi:10.7326/ANNALS-24-03420. PMID 40658955", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/40658955/", "verificationScope": "clinical-evidence"}, {"primaryId": "discoid-lupus", "targetId": "scarring-alopecia", "citation": "Li et al., Tight correlation of 5-hydroxymethylcytosine expression with the scarring damage of discoid lupus erythematosus, Lupus. 2022;31(11):1306-1316. PMID 35817588", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/35817588/", "verificationScope": "clinical-evidence"}, {"primaryId": "emphysema", "targetId": "respiratory-cancer", "citation": "COPD, emphysema and the onset of lung cancer. A systematic review. Cancer letters. 2016. doi:10.1016/j.canlet.2016.09.002. PMID 27666776", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/27666776/", "verificationScope": "clinical-evidence"}, {"primaryId": "erectile-dysfunction", "targetId": "depressive-disorder", "citation": "Liu et al., The Association Between Erectile Dysfunction and Depression: A Systematic Review and Meta-analysis, J Sex Med. 2018;15(8):1073-1082. PMID 29960891", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/29960891/", "verificationScope": "clinical-evidence"}, {"primaryId": "esophageal-cancer", "targetId": "cardiac-arrhythmia", "citation": "Incident Atrial Fibrillation and Survival Outcomes in Esophageal Cancer following Radiotherapy. International journal of radiation oncology, biology, physics. 2024. doi:10.1016/j.ijrobp.2023.08.011. PMID 37574171", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/37574171/", "verificationScope": "clinical-evidence"}, {"primaryId": "essential-thrombocythemia", "targetId": "leukemia", "citation": "Essential thrombocythemia: 2024 update on diagnosis, risk stratification, and management. American journal of hematology. 2024. doi:10.1002/ajh.27216. PMID 38269572", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/38269572/", "verificationScope": "clinical-evidence"}, {"primaryId": "femoroacetabular-impingement", "targetId": "osteoarthritis", "citation": "Kowalczuk M, Yeung M, Simunovic N, Ayeni OR. Does Femoroacetabular Impingement Contribute to the Development of Hip Osteoarthritis? A Systematic Review. Sports Med Arthrosc Rev. 2015;23(4):174-179. PMID 26524551", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/26524551/", "verificationScope": "clinical-evidence"}, {"primaryId": "gastroparesis", "targetId": "cardiac-arrhythmia", "citation": "Gastroparesis: pharmacotherapy and cardiac risk. Scandinavian journal of gastroenterology. 2018. doi:10.1080/00365521.2017.1401117. PMID 29157021", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/29157021/", "verificationScope": "clinical-evidence"}, {"primaryId": "gerd", "targetId": "asthma", "citation": "Association of gastroesophageal reflux disease with the incidence of pulmonary disease. Frontiers in cell and developmental biology. 2025. doi:10.3389/fcell.2025.1552126. PMID 40772230", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/40772230/", "verificationScope": "clinical-evidence"}, {"primaryId": "gerd", "targetId": "bronchiectasis", "citation": "Association of gastroesophageal reflux disease with the incidence of pulmonary disease. Frontiers in cell and developmental biology. 2025. doi:10.3389/fcell.2025.1552126. PMID 40772230", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/40772230/", "verificationScope": "clinical-evidence"}, {"primaryId": "gerd", "targetId": "copd", "citation": "Association of gastroesophageal reflux disease with the incidence of pulmonary disease. Frontiers in cell and developmental biology. 2025. doi:10.3389/fcell.2025.1552126. PMID 40772230", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/40772230/", "verificationScope": "clinical-evidence"}, {"primaryId": "gerd", "targetId": "interstitial-lung-disease", "citation": "Association of gastroesophageal reflux disease with the incidence of pulmonary disease. Frontiers in cell and developmental biology. 2025. doi:10.3389/fcell.2025.1552126. PMID 40772230", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/40772230/", "verificationScope": "clinical-evidence"}, {"primaryId": "gerd", "targetId": "pulmonary-fibrosis", "citation": "Association of gastroesophageal reflux disease with the incidence of pulmonary disease. Frontiers in cell and developmental biology. 2025. doi:10.3389/fcell.2025.1552126. PMID 40772230", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/40772230/", "verificationScope": "clinical-evidence"}, {"primaryId": "gerd", "targetId": "respiratory-cancer", "citation": "Association of gastroesophageal reflux disease with the incidence of pulmonary disease. Frontiers in cell and developmental biology. 2025. doi:10.3389/fcell.2025.1552126. PMID 40772230", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/40772230/", "verificationScope": "clinical-evidence"}, {"primaryId": "gerd", "targetId": "tuberculosis", "citation": "Association of gastroesophageal reflux disease with the incidence of pulmonary disease. Frontiers in cell and developmental biology. 2025. doi:10.3389/fcell.2025.1552126. PMID 40772230", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/40772230/", "verificationScope": "clinical-evidence"}, {"primaryId": "gout", "targetId": "aortic-aneurysm", "citation": "Association between gout and abdominal aortic aneurysm. Journal of cardiology. 2023. doi:10.1016/j.jjcc.2023.04.022. PMID 37149284", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/37149284/", "verificationScope": "clinical-evidence"}, {"primaryId": "gout", "targetId": "macular-degeneration", "citation": "GOUT AND RISK OF AGE-RELATED MACULAR DEGENERATION. Retina (Philadelphia, Pa.). 2025. doi:10.1097/IAE.0000000000004604. PMID 40632946", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/40632946/", "verificationScope": "clinical-evidence"}, {"primaryId": "heart-valve-replacement-residuals", "targetId": "anemia", "citation": "Alkhouli M, Farooq A, Go RS, Balla S, Berzingi C. Cardiac prostheses-related hemolytic anemia. Clin Cardiol. 2019;42(7):692-700. PMID 31039274", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/31039274/", "verificationScope": "clinical-evidence"}, {"primaryId": "hepatitis", "targetId": "osteoporosis", "citation": "Association Between Chronic Hepatitis B Virus Infection and Risk of Osteoporosis: A Nationwide Population-Based Study. Medicine (Baltimore). 2015;94(50):e2276. doi:10.1097/MD.0000000000002276. PMID 26683953", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/26683953/", "verificationScope": "clinical-evidence"}, {"primaryId": "hepatitis", "targetId": "pancreatic-cancer", "citation": "Hepatitis C virus infection and risk of pancreatic cancer: A meta-analysis. Cancer epidemiology. 2020. doi:10.1016/j.canep.2020.101691. PMID 32088651", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/32088651/", "verificationScope": "clinical-evidence"}, {"primaryId": "hepatitis", "targetId": "parkinsons-disease", "citation": "Risk of Parkinson's disease in hepatitis B and C populations: a systematic review and meta-analysis. Journal of neural transmission (Vienna, Austria : 1996). 2024. doi:10.1007/s00702-023-02705-7. PMID 37899363", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/37899363/", "verificationScope": "clinical-evidence"}, {"primaryId": "hiatal-hernia", "targetId": "barretts-esophagus", "citation": "Hiatal hernia and the risk of Barrett's esophagus. Journal of gastroenterology and hepatology. 2013. doi:10.1111/j.1440-1746.2012.07199.x. PMID 22694245", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/22694245/", "verificationScope": "clinical-evidence"}, {"primaryId": "hiv-aids", "targetId": "uveitis", "citation": "Immune recovery uveitis: an ocular manifestation in HIV/AIDS receiving treatment. Current opinion in ophthalmology. 2024. doi:10.1097/ICU.0000000000001078. PMID 39046420", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/39046420/", "verificationScope": "clinical-evidence"}, {"primaryId": "hyperaldosteronism", "targetId": "hypertension", "citation": "Adler et al., Primary Aldosteronism: An Endocrine Society Clinical Practice Guideline, J Clin Endocrinol Metab. 2025;110(9):2453-2495. doi:10.1210/clinem/dgaf284", "sourceUrl": "https://academic.oup.com/jcem/article/110/9/2453/8196671", "verificationScope": "clinical-evidence"}, {"primaryId": "hyperparathyroidism", "targetId": "kidney-stones", "citation": "Bilezikian JP, Khan AA, Silverberg SJ, et al. Evaluation and Management of Primary Hyperparathyroidism: Summary Statement and Guidelines from the Fifth International Workshop. J Bone Miner Res. 2022;37(11):2293-2314. PMID 36245251", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/36245251/", "verificationScope": "clinical-evidence"}, {"primaryId": "hyperpituitarism", "targetId": "hypogonadism", "citation": "Rudman Y, Shimon I. Hypogonadism in men with prolactinoma: Diagnosis, treatment, and management of persistent hypogonadism. Vitam Horm. 2025;129:185-202. PMID 40812946", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/40812946/", "verificationScope": "clinical-evidence"}, {"primaryId": "hypertension", "targetId": "chronic-kidney-disease", "citation": "Jones et al., 2025 AHA/ACC/AANP/AAPA/ABC/ACCP/ACPM/AGS/AMA/ASPC/NMA/PCNA/SGIM Guideline for the Prevention, Detection, Evaluation and Management of High Blood Pressure in Adults, Circulation. 2025;152(11):e114-e218. PMID 40811497", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/40811497/", "verificationScope": "clinical-evidence"}, {"primaryId": "hypertension", "targetId": "ischemic-heart-disease", "citation": "Jones et al., 2025 AHA/ACC/AANP/AAPA/ABC/ACCP/ACPM/AGS/AMA/ASPC/NMA/PCNA/SGIM Guideline for the Prevention, Detection, Evaluation and Management of High Blood Pressure in Adults, Circulation. 2025;152(11):e114-e218. PMID 40811497", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/40811497/", "verificationScope": "clinical-evidence"}, {"primaryId": "hypertension", "targetId": "congestive-heart-failure", "citation": "Jones et al., 2025 AHA/ACC/AANP/AAPA/ABC/ACCP/ACPM/AGS/AMA/ASPC/NMA/PCNA/SGIM Guideline for the Prevention, Detection, Evaluation and Management of High Blood Pressure in Adults, Circulation. 2025;152(11):e114-e218. PMID 40811497", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/40811497/", "verificationScope": "clinical-evidence"}, {"primaryId": "hypertension", "targetId": "erectile-dysfunction", "citation": "Jones et al., 2025 AHA/ACC/AANP/AAPA/ABC/ACCP/ACPM/AGS/AMA/ASPC/NMA/PCNA/SGIM Guideline for the Prevention, Detection, Evaluation and Management of High Blood Pressure in Adults, Circulation. 2025;152(11):e114-e218. PMID 40811497", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/40811497/", "verificationScope": "clinical-evidence"}, {"primaryId": "hypertensive-heart-disease", "targetId": "congestive-heart-failure", "citation": "Díez and Butler, Growing Heart Failure Burden of Hypertensive Heart Disease: A Call to Action, Hypertension. 2023;80:13-21. PMID 36082670", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/36082670/", "verificationScope": "clinical-evidence"}, {"primaryId": "hyperthyroidism", "targetId": "hypothyroidism", "citation": "Graves' Disease: Can It Be Cured?. Endocrinology and metabolism (Seoul, Korea). 2019. doi:10.3803/EnM.2019.34.1.29. PMID 30912336", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/30912336/", "verificationScope": "clinical-evidence"}, {"primaryId": "hypogonadism", "targetId": "osteoporosis", "citation": "Rochira V, Antonio L, Vanderschueren D. EAA clinical guideline on management of bone health in the andrological outpatient clinic. Andrology. 2018;6(2):272-285. PMID 29499097", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/29499097/", "verificationScope": "clinical-evidence"}, {"primaryId": "hypoparathyroidism", "targetId": "kidney-stones", "citation": "Yao L, Hui X, Li M, et al. Complications, Symptoms, Presurgical Predictors in Patients With Chronic Hypoparathyroidism: A Systematic Review. J Bone Miner Res. 2022;37(12):2642-2653. PMID 36375810", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/36375810/", "verificationScope": "clinical-evidence"}, {"primaryId": "hypothyroidism", "targetId": "tinnitus", "citation": "Hypothyroidism and related comorbidities on the risks of developing tinnitus. Scientific reports. 2022. doi:10.1038/s41598-022-07457-0. PMID 35233053", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/35233053/", "verificationScope": "clinical-evidence"}, {"primaryId": "implantable-cardiac-pacemaker", "targetId": "heart-valve-disorders", "citation": "Incidence, Risk Factors, and Prognosis of Tricuspid Regurgitation After Cardiac Implantable Electronic Device Implantation: A Systematic Review and Meta-analysis. PMID 34389210", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/34389210/", "verificationScope": "clinical-evidence"}, {"primaryId": "inflammatory-bowel-disease", "targetId": "colorectal-cancer", "citation": "Inflammatory bowel disease and risk of gastric, small bowel and colorectal cancer: a meta-analysis of 26 observational studies. J Cancer Res Clin Oncol. 2021;147(4):1077-1087. doi:10.1007/s00432-020-03496-0. PMID 33433655", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/33433655/", "verificationScope": "clinical-evidence"}, {"primaryId": "insomnia", "targetId": "depressive-disorder", "citation": "Solelhac G, Imler T, Strippoli MPF, et al. Sleep disturbances and incident risk of major depressive disorder in a population-based cohort. Psychiatry Res. 2024;338:115934. PMID 38833937", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/38833937/", "verificationScope": "clinical-evidence"}, {"primaryId": "interstitial-lung-disease", "targetId": "sleep-apnea", "citation": "Cheng Y, Wang Y, Dai L. The prevalence of obstructive sleep apnea in interstitial lung disease: a systematic review and meta-analysis. Sleep Breath. 2021;25(3):1219-1228. PMID 33403599", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/33403599/", "verificationScope": "clinical-evidence"}, {"primaryId": "ischemic-heart-disease", "targetId": "colorectal-cancer", "citation": "Association between coronary artery disease and incident cancer risk: a systematic review and meta-analysis of cohort studies. PeerJ. 2023. doi:10.7717/peerj.14922. PMID 36855430", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/36855430/", "verificationScope": "clinical-evidence"}, {"primaryId": "ischemic-heart-disease", "targetId": "respiratory-cancer", "citation": "Association between coronary artery disease and incident cancer risk: a systematic review and meta-analysis of cohort studies. PeerJ. 2023. doi:10.7717/peerj.14922. PMID 36855430", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/36855430/", "verificationScope": "clinical-evidence"}, {"primaryId": "laryngeal-cancer", "targetId": "aphonia", "citation": "Benyamini L, Gil Z, Cohen JT. Management of aphonic patients following total laryngectomy and trachea esophageal puncture. Isr Med Assoc J. 2014;16(12):768-770. PMID 25630206", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/25630206/", "verificationScope": "clinical-evidence"}, {"primaryId": "laryngeal-cancer", "targetId": "aphonia", "citation": "Gultekin E, Yelken K, Garca MF, Develioglu ON, Kulekci M. Effects of neck dissection and radiotherapy on short-term speech success in voice prosthesis restoration patients. J Voice. 2011;25(2):245-248. doi:10.1016/j.jvoice.2009.10.011. PMID 20189345", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/20189345/", "verificationScope": "clinical-evidence"}, {"primaryId": "migraine-headaches", "targetId": "depressive-disorder", "citation": "Rist PM, Schurks M, Buring JE, Kurth T. Migraine, headache, and the risk of depression: Prospective cohort study. Cephalalgia. 2013;33(12):1017-1025. PMID 23588795", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/23588795/", "verificationScope": "clinical-evidence"}, {"primaryId": "mild-tbi", "targetId": "post-traumatic-headache", "citation": "Schwedt TJ. Posttraumatic Headache. Continuum (Minneap Minn). 2024;30(2):411-424. PMID 38568491", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/38568491/", "verificationScope": "clinical-evidence"}, {"primaryId": "myelodysplastic-syndrome", "targetId": "leukemia", "citation": "Secondary myelodysplastic syndromes and leukemias. Current opinion in hematology. 1994. PMID 9371291", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/9371291/", "verificationScope": "clinical-evidence"}, {"primaryId": "narcolepsy", "targetId": "depressive-disorder", "citation": "Sleep Disorders and Risk of Incident Depression: A Population Case-Control Study. Twin research and human genetics : the official journal of the International Society for Twin Studies. 2019. doi:10.1017/thg.2019.22. PMID 31203833", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/31203833/", "verificationScope": "clinical-evidence"}, {"primaryId": "nocardiosis", "targetId": "cardiac-inflammatory-disease", "citation": "Infective endocarditis by Nocardia species: a systematic review. Journal of chemotherapy (Florence, Italy). 2023. doi:10.1080/1120009X.2022.2095154. PMID 35787151", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/35787151/", "verificationScope": "clinical-evidence"}, {"primaryId": "ocd", "targetId": "migraine-headaches", "citation": "Goulart AC, Santos IS, Brunoni AR, et al. Migraine headaches and mood/anxiety disorders in the ELSA Brazil. Headache. 2014;54(8):1310-1319. PMID 24898830", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/24898830/", "verificationScope": "clinical-evidence"}, {"primaryId": "ocd", "targetId": "migraine-headaches", "citation": "38 CFR 3.310(a)-(b)", "sourceUrl": "https://www.ecfr.gov/current/title-38/chapter-I/part-3/subpart-A/subject-group-ECFR39056aee4e9ff13/section-3.310", "verificationScope": "legal-framework"}, {"primaryId": "osteitis-deformans", "targetId": "osteoarthritis", "citation": "Devogelaer JP, Bergmann P, Body JJ, et al.; Belgian Bone Club. Management of patients with Paget's disease: a consensus document of the Belgian Bone Club. Osteoporos Int. 2008;19(8):1109-1117. PMID 18504638", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/18504638/", "verificationScope": "clinical-evidence"}, {"primaryId": "osteoarthritis", "targetId": "sleep-apnea", "citation": "Osteoarthritis and the risk of sleep apnea: a general population-based cohort study. Clinical rheumatology. 2025. doi:10.1007/s10067-025-07457-1. PMID 40329131", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/40329131/", "verificationScope": "clinical-evidence"}, {"primaryId": "osteoporosis", "targetId": "trigeminal-neuralgia", "citation": "The Risk of Trigeminal Neuralgia Following Osteoporosis. Medicina (Kaunas, Lithuania). 2022. doi:10.3390/medicina58030447. PMID 35334622", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/35334622/", "verificationScope": "clinical-evidence"}, {"primaryId": "osteoporosis", "targetId": "osteonecrosis-of-the-jaw", "citation": "Medication-related osteonecrosis of the jaw: definition and best practice for prevention, diagnosis, and treatment. Oral surgery, oral medicine, oral pathology and oral radiology. 2019. doi:10.1016/j.oooo.2018.09.008. PMID 30393090", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/30393090/", "verificationScope": "clinical-evidence"}, {"primaryId": "ovarian-cancer", "targetId": "peripheral-neuropathy", "citation": "Pignata S, Scambia G, Katsaros D, et al. Carboplatin plus paclitaxel once a week versus every 3 weeks in patients with advanced ovarian cancer (MITO-7): a randomised, multicentre, open-label, phase 3 trial. Lancet Oncol. 2014;15(4):396-405. PMID 24582486", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/24582486/", "verificationScope": "clinical-evidence"}, {"primaryId": "pancreatitis", "targetId": "cardiac-inflammatory-disease", "citation": "Pancreatitis-associated Myocarditis: Systematic Review and Meta-analysis of a Deadly Duo. Journal of cardiovascular echography. 2024. doi:10.4103/jcecho.jcecho_59_24. PMID 39895893", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/39895893/", "verificationScope": "clinical-evidence"}, {"primaryId": "parkinsons-disease", "targetId": "depressive-disorder", "citation": "Risk of incident depression in patients with Parkinson disease in the UK. European journal of neurology. 2011. doi:10.1111/j.1468-1331.2010.03176.x. PMID 20722714", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/20722714/", "verificationScope": "clinical-evidence"}, {"primaryId": "pcl-injury", "targetId": "osteoarthritis", "citation": "Schroven et al., Operative management of isolated posterior cruciate ligament injuries improves stability and reduces the incidence of secondary osteoarthritis: a systematic review, Knee Surg Sports Traumatol Arthrosc. 2022;30:1733-1743. PMID 34505176", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/34505176/", "verificationScope": "clinical-evidence"}, {"primaryId": "pelvic-inflammatory-disease", "targetId": "ovarian-cancer", "citation": "Pelvic inflammatory disease and the risk of ovarian cancer: a meta-analysis. Cancer causes & control : CCC. 2017. doi:10.1007/s10552-017-0873-3. PMID 28342087", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/28342087/", "verificationScope": "clinical-evidence"}, {"primaryId": "penetrating-head-trauma", "targetId": "seizure-disorder", "citation": "Correlates of posttraumatic epilepsy 35 years following combat brain injury. Neurology. 2010;75(3):224-229. doi:10.1212/WNL.0b013e3181e8e6d0. PMID 20644150", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/20644150/", "verificationScope": "clinical-evidence"}, {"primaryId": "pituitary-neoplasm", "targetId": "visual-impairment", "citation": "Pelsma ICMP et al. Quality of care evaluation in non-functioning pituitary adenoma with chiasm compression: visual outcomes and timing of intervention clinical recommendations based on a systematic literature review and cohort study. Pituitary. 2020;23(4):417-429. PMID 32419072", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/32419072/", "verificationScope": "clinical-evidence"}, {"primaryId": "pneumoconiosis", "targetId": "sleep-apnea", "citation": "Risk of sleep disorders in patients with pneumoconiosis: a retrospective cohort study. Journal of epidemiology and global health. 2024. doi:10.1007/s44197-024-00225-5. PMID 38573463", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/38573463/", "verificationScope": "clinical-evidence"}, {"primaryId": "pneumoconiosis", "targetId": "tuberculosis", "citation": "Silicosis and tuberculosis: A systematic review and meta-analysis. Pulmonology. 2025. doi:10.1016/j.pulmoe.2023.05.001. PMID 37349198", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/37349198/", "verificationScope": "clinical-evidence"}, {"primaryId": "polycythemia-vera", "targetId": "leukemia", "citation": "Polycythemia vera: 2024 update on diagnosis, risk-stratification, and management. American journal of hematology. 2023. doi:10.1002/ajh.27002. PMID 37357958", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/37357958/", "verificationScope": "clinical-evidence"}, {"primaryId": "primary-myelofibrosis", "targetId": "leukemia", "citation": "Primary myelofibrosis: 2023 update on diagnosis, risk-stratification, and management. American journal of hematology. 2023. doi:10.1002/ajh.26857. PMID 36680511", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/36680511/", "verificationScope": "clinical-evidence"}, {"primaryId": "psoriasis", "targetId": "colorectal-cancer", "citation": "Association of psoriasis with colorectal cancer. Journal of the American Academy of Dermatology. 2021. doi:10.1016/j.jaad.2020.09.050. PMID 33011316", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/33011316/", "verificationScope": "clinical-evidence"}, {"primaryId": "psoriasis", "targetId": "erectile-dysfunction", "citation": "Association Between Psoriasis and Erectile Dysfunction: A Meta-Analysis. The journal of sexual medicine. 2018. doi:10.1016/j.jsxm.2018.04.630. PMID 29735408", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/29735408/", "verificationScope": "clinical-evidence"}, {"primaryId": "psoriasis", "targetId": "inflammatory-bowel-disease", "citation": "Association of Psoriasis With Inflammatory Bowel Disease: A Systematic Review and Meta-analysis. JAMA dermatology. 2018. doi:10.1001/jamadermatol.2018.3631. PMID 30422277", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/30422277/", "verificationScope": "clinical-evidence"}, {"primaryId": "psoriasis", "targetId": "psoriatic-arthritis", "citation": "Predictors, Risk Factors, and Incidence Rates of Psoriatic Arthritis Development in Psoriasis Patients: A Systematic Literature Review and Meta-Analysis. Rheumatol Ther. 2021;8(4):1519-1534. doi:10.1007/s40744-021-00378-w. PMID 34596875", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/34596875/", "verificationScope": "clinical-evidence"}, {"primaryId": "psoriasis", "targetId": "eczema", "citation": "Risk of Paradoxical Eczema in Patients Receiving Biologics for Psoriasis. JAMA Dermatol. 2024;160(1):71-79. doi:10.1001/jamadermatol.2023.4846. PMID 38055239", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/38055239/", "verificationScope": "clinical-evidence"}, {"primaryId": "psoriatic-arthritis", "targetId": "depressive-disorder", "citation": "Incidence rates of suicidal behaviors and treated depression in patients with and without psoriatic arthritis using the Clinical Practice Research Datalink. Modern rheumatology. 2016. doi:10.3109/14397595.2015.1136726. PMID 26882216", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/26882216/", "verificationScope": "clinical-evidence"}, {"primaryId": "psoriatic-arthritis", "targetId": "tuberculosis", "citation": "Management of tuberculosis risk, screening and preventive therapy in patients with chronic autoimmune arthritis undergoing biotechnological and targeted immunosuppressive agents. Frontiers in immunology. 2025. doi:10.3389/fimmu.2025.1494283. PMID 39963138", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/39963138/", "verificationScope": "clinical-evidence"}, {"primaryId": "ptosis", "targetId": "visual-impairment", "citation": "Kim KK et al. American Society of Plastic Surgeons Evidence-Based Clinical Practice Guideline: Eyelid Surgery for Upper Visual Field Improvement. Plast Reconstr Surg. 2022;150(2):419e-434e. PMID 35895522", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/35895522/", "verificationScope": "clinical-evidence"}, {"primaryId": "ptsd", "targetId": "sleep-apnea", "citation": "Zhang et al., Sleep Medicine (2017), PMID 28735910", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/28735910/", "verificationScope": "clinical-evidence"}, {"primaryId": "ptsd", "targetId": "migraine-headaches", "citation": "Nitsche et al., Headache (2026), PMID 41705319", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/41705319/", "verificationScope": "clinical-evidence"}, {"primaryId": "ptsd", "targetId": "erectile-dysfunction", "citation": "Corona G, Ricca V, Bandini E, et al. Selective serotonin reuptake inhibitor-induced sexual dysfunction. J Sex Med. 2009;6(5):1259-1269. PMID 19473282", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/19473282/", "verificationScope": "clinical-evidence"}, {"primaryId": "pulmonary-fibrosis", "targetId": "respiratory-cancer", "citation": "Lung cancer risk and occupational pulmonary fibrosis: systematic review and meta-analysis. European respiratory review : an official journal of the European Respiratory Society. 2024. doi:10.1183/16000617.0224-2023. PMID 38355151", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/38355151/", "verificationScope": "clinical-evidence"}, {"primaryId": "pulmonary-hypertension", "targetId": "congestive-heart-failure", "citation": "Humbert M, Kovacs G, Hoeper MM, et al. 2022 ESC/ERS Guidelines for the diagnosis and treatment of pulmonary hypertension. Eur Heart J. 2022;43(38):3618-3731. PMID 36017548", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/36017548/", "verificationScope": "clinical-evidence"}, {"primaryId": "q-fever", "targetId": "gallbladder-disease", "citation": "New insights in Coxiella burnetii infection: diagnosis and therapeutic update. Expert review of anti-infective therapy. 2020. doi:10.1080/14787210.2020.1699055. PMID 31782315", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/31782315/", "verificationScope": "clinical-evidence"}, {"primaryId": "rectal-prolapse", "targetId": "fecal-incontinence", "citation": "Long-term impact of full-thickness rectal prolapse treatment on fecal incontinence. PMID 25869649", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/25869649/", "verificationScope": "clinical-evidence"}, {"primaryId": "retinal-dystrophy", "targetId": "visual-impairment", "citation": "Sharon D et al. Prog Retin Eye Res. 2022. PMID 34839010", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/34839010/", "verificationScope": "clinical-evidence"}, {"primaryId": "rheumatoid-arthritis", "targetId": "depressive-disorder", "citation": "IsHak et al., Pain and Depression: A Systematic Review, PMID 30407234", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/30407234/", "verificationScope": "clinical-evidence"}, {"primaryId": "rheumatoid-arthritis", "targetId": "depressive-disorder", "citation": "38 CFR 3.310", "sourceUrl": "https://www.law.cornell.edu/cfr/text/38/3.310", "verificationScope": "legal-framework"}, {"primaryId": "rheumatoid-arthritis", "targetId": "gerd", "citation": "Ruszniewski et al., Aliment Pharmacol Ther (2008), PMID 18671778", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/18671778/", "verificationScope": "clinical-evidence"}, {"primaryId": "rheumatoid-arthritis", "targetId": "gerd", "citation": "38 CFR 3.310", "sourceUrl": "https://www.law.cornell.edu/cfr/text/38/3.310", "verificationScope": "legal-framework"}, {"primaryId": "sarcoidosis", "targetId": "pulmonary-hypertension", "citation": "Sarcoidosis-Associated Pulmonary Hypertension. Medicina (Kaunas, Lithuania). 2025. doi:10.3390/medicina61020342. PMID 40005458", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/40005458/", "verificationScope": "clinical-evidence"}, {"primaryId": "sarcoidosis", "targetId": "thrombocytopenia", "citation": "Thrombocytopenia in sarcoidosis. Sarcoidosis, vasculitis, and diffuse lung diseases : official journal of WASOG. 2006. PMID 18038923", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/18038923/", "verificationScope": "clinical-evidence"}, {"primaryId": "schizophrenia", "targetId": "diabetes-mellitus-type-2", "citation": "Schizophrenia and type 2 diabetes risk: a systematic review and meta-analysis. Frontiers in endocrinology. 2024. doi:10.3389/fendo.2024.1395771. PMID 39324122", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/39324122/", "verificationScope": "clinical-evidence"}, {"primaryId": "sleep-apnea", "targetId": "hypertension", "citation": "Battisha et al., Journal of Clinical Medicine (2025), PMID 40364148", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/40364148/", "verificationScope": "clinical-evidence"}, {"primaryId": "sleep-apnea", "targetId": "depressive-disorder", "citation": "Zhao et al., Sleep and Breathing (2024), PMID 38888794", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/38888794/", "verificationScope": "clinical-evidence"}, {"primaryId": "sleep-apnea", "targetId": "anxiety-disorder", "citation": "Garbarino et al., Behavioral Sleep Medicine (2020), PMID 30453780", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/30453780/", "verificationScope": "clinical-evidence"}, {"primaryId": "social-anxiety-disorder", "targetId": "depressive-disorder", "citation": "Stein MB, Fuetsch M, Müller N, Höfler M, Lieb R, Wittchen HU. Social anxiety disorder and the risk of depression: a prospective community study of adolescents and young adults. Arch Gen Psychiatry. 2001;58(3):251-256. doi:10.1001/archpsyc.58.3.251. PMID 11231832", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/11231832/", "verificationScope": "clinical-evidence"}, {"primaryId": "social-anxiety-disorder", "targetId": "depressive-disorder", "citation": "Beesdo K, Bittner A, Pine DS, et al. Incidence of social anxiety disorder and the consistent risk for secondary depression in the first three decades of life. Arch Gen Psychiatry. 2007;64(8):903-912. doi:10.1001/archpsyc.64.8.903. PMID 17679635", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/17679635/", "verificationScope": "clinical-evidence"}, {"primaryId": "stomach-cancer", "targetId": "depressive-disorder", "citation": "IsHak et al., Pain and Depression: A Systematic Review, PMID 30407234", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/30407234/", "verificationScope": "clinical-evidence"}, {"primaryId": "stomach-cancer", "targetId": "depressive-disorder", "citation": "38 CFR 3.310", "sourceUrl": "https://www.law.cornell.edu/cfr/text/38/3.310", "verificationScope": "legal-framework"}, {"primaryId": "substance-use-disorder", "targetId": "depressive-disorder", "citation": "Cannabis Use Disorder and Subsequent Risk of Psychotic and Nonpsychotic Unipolar Depression and Bipolar Disorder. JAMA psychiatry. 2023. doi:10.1001/jamapsychiatry.2023.1256. PMID 37223912", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/37223912/", "verificationScope": "clinical-evidence"}, {"primaryId": "substance-use-disorder", "targetId": "bipolar-disorder", "citation": "Cannabis Use Disorder and Subsequent Risk of Psychotic and Nonpsychotic Unipolar Depression and Bipolar Disorder. JAMA psychiatry. 2023. doi:10.1001/jamapsychiatry.2023.1256. PMID 37223912", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/37223912/", "verificationScope": "clinical-evidence"}, {"primaryId": "syringomyelia", "targetId": "charcot-arthropathy", "citation": "Parida MK, Pattanaik SS, Panda AK, Das BK, Tripathy SR. Charcot arthropathy of elbow due to syringomyelia: a case series and systematic review of literature. Clin Rheumatol. 2023;42(1):261-268. PMID 35994178", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/35994178/", "verificationScope": "clinical-evidence"}, {"primaryId": "systemic-lupus-erythematosus", "targetId": "cardiac-arrhythmia", "citation": "Systemic lupus erythematosus increases risk of incident atrial fibrillation: A systematic review and meta-analysis. International journal of rheumatic diseases. 2022. doi:10.1111/1756-185X.14403. PMID 35906745", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/35906745/", "verificationScope": "clinical-evidence"}, {"primaryId": "systemic-lupus-erythematosus", "targetId": "tuberculosis", "citation": "Tuberculosis in patients with systemic lupus erythematosus. Frontiers in immunology. 2025. doi:10.3389/fimmu.2025.1625748. PMID 40959074", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/40959074/", "verificationScope": "clinical-evidence"}, {"primaryId": "testicular-cancer", "targetId": "hypogonadism", "citation": "Bandak M, Jørgensen N, Juul A, et al. Testosterone deficiency in testicular cancer survivors - a systematic review and meta-analysis. Andrology. 2016;4(3):382-388. PMID 27009402", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/27009402/", "verificationScope": "clinical-evidence"}, {"primaryId": "thromboangiitis-obliterans", "targetId": "amputation-or-loss-of-use", "citation": "Treatment Options for Buerger Disease: A Systematic Review and Meta-Analysis of Outcomes. The Journal of surgical research. 2025. doi:10.1016/j.jss.2024.12.034. PMID 39847853", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/39847853/", "verificationScope": "clinical-evidence"}, {"primaryId": "thyroid-cancer", "targetId": "hypoparathyroidism", "citation": "Risk factors of transient and permanent hypoparathyroidism after thyroidectomy: a systematic review and meta-analysis. International journal of surgery (London, England). 2024. doi:10.1097/JS9.0000000000001475. PMID 38652139", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/38652139/", "verificationScope": "clinical-evidence"}, {"primaryId": "thyroiditis", "targetId": "hypothyroidism", "citation": "Feng X, Lyu X, Gao Y, Gao X, Gao R. Analysis of risk factors for hypothyroidism in initially euthyroid patients with positive thyroid autoantibodies: a multicenter retrospective cohort study. Front Endocrinol (Lausanne). 2026;17:1827517. PMID 42232752", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/42232752/", "verificationScope": "clinical-evidence"}, {"primaryId": "trigeminal-neuralgia", "targetId": "depressive-disorder", "citation": "Martinelli R, Vannuccini S, Burattini B, et al. Psychological assessment in patients affected by trigeminal neuralgia. A systematic review. Neurosurg Rev. 2025;48(1):414. PMID 40355578", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/40355578/", "verificationScope": "clinical-evidence"}, {"primaryId": "tuberculosis", "targetId": "aortic-aneurysm", "citation": "Tuberculous Aortic Aneurysm - A Review. Brazilian journal of cardiovascular surgery. 2022. doi:10.21470/1678-9741-2020-0611. PMID 35605220", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/35605220/", "verificationScope": "clinical-evidence"}, {"primaryId": "typhoid-fever", "targetId": "cardiac-inflammatory-disease", "citation": "Salmonella typhi and endocarditis: a systematic review of case reports. Frontiers in medicine. 2024. doi:10.3389/fmed.2024.1363899. PMID 39005656", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/39005656/", "verificationScope": "clinical-evidence"}, {"primaryId": "urethral-stricture", "targetId": "hydronephrosis", "citation": "Renal and ureteral complications of urethral stenosis, PMID 8571802", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/8571802/", "verificationScope": "clinical-evidence"}, {"primaryId": "uveitis", "targetId": "glaucoma", "citation": "Kesav N, Palestine AG, Kahook MY, Pantcheva MB. Current management of uveitis-associated ocular hypertension and glaucoma. Surv Ophthalmol. 2020;65(4):397-407. PMID 31816329", "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/31816329/", "verificationScope": "clinical-evidence"},
  ] as Array<{
    primaryId: string;
    targetId: string;
    citation: string;
    sourceUrl: string;
    verificationScope: string;
  }>;
  expect(verifiedBaseline).toHaveLength(142);
  for (const row of verifiedBaseline) {
    const mapping = load(row.primaryId);
    const suggestion = (mapping.suggestions ?? []).find((s) => s.conditionId === row.targetId);
    expect(suggestion).toBeTruthy();
    if (!suggestion) throw new Error(`missing baseline suggestion ${row.primaryId}->${row.targetId}`);
    const source = (suggestion.sourceReferences ?? []).find((r) =>
      (r.citation ?? "") === row.citation && (r.sourceUrl ?? "") === row.sourceUrl,
    );
    expect(source).toBeTruthy();
    if (!source) throw new Error(`missing baseline source ${row.primaryId}->${row.targetId}`);
    expect(source.verified).toBe(true);
    expect(source.verificationScope ?? "").toBe(row.verificationScope);
  }

  const ledger = JSON.parse(fs.readFileSync(path.join(root, "data", "expansion-dispositions.json"), "utf8")) as ExpansionLedger;
  const rows: LedgerIdentity[] = (ledger.waves ?? []).flatMap((w) => w.identities ?? []);
  const byId = new Map(rows.map((r) => [r.id, r.disposition]));
  for (const id of d.implementationResult.promotedWaveIds) expect(byId.get(id)).toBe("published-evidence-led");
  for (const [key, value] of Object.entries(d.implementationResult.waveCountsAfter)) {
    expect(rows.filter((r) => r.disposition === key)).toHaveLength(value);
  }
};
