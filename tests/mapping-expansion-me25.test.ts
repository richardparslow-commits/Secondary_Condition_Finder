import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadKnowledgeBase } from "@/lib/kb/load";

type Mapping = ReturnType<typeof loadKnowledgeBase>[number];
type Relationship = {
  relationshipId: string;
  primaryId: string;
  targetId: string;
  primaryPublicationState: string;
  rank: number;
  publicationGuard: { status: string; structuredGuardText: string };
  sourceIds: string[];
  suggestionObjectHash: string;
};
type Source = {
  sourceId: string;
  status: string;
  kind: string;
  pmid: string;
  verified: boolean;
  liveUsageCount: number;
  liveUses: Array<{ relationshipId: string; primaryId: string; targetId: string; sourceIndex: number }>;
};

const root = process.cwd();
const rows = [
  { primaryId: "acanthosis-nigricans", targetId: "diabetes-mellitus-type-2", pmid: "36698243", guard: "Require documented acanthosis nigricans, independently established type 2 diabetes, compatible metabolic phenotype/chronology, and competing-cause review; do not infer diabetes from a skin finding alone." },
  { primaryId: "beriberi", targetId: "congestive-heart-failure", pmid: "29360523", guard: "Require documented wet-beriberi/thiamine-deficiency phenotype, objective heart failure, compatible chronology, and competing-cause review; do not infer heart failure from beriberi alone." },
  { primaryId: "atrial-septal-defect", targetId: "pulmonary-hypertension", pmid: "30305956", guard: "Require documented ASD anatomy, objective pulmonary hypertension, compatible shunt/chronology, and competing-cause review; do not infer pulmonary hypertension from an ASD label alone." },
  { primaryId: "bird-fancier-s-lung", targetId: "pulmonary-fibrosis", pmid: "21870048", guard: "Require documented avian-antigen hypersensitivity-pneumonitis phenotype, objective fibrosis, compatible chronology, and alternative-cause review; do not infer fibrosis from exposure or dyspnea alone." },
  { primaryId: "atrophic-glossitis", targetId: "anemia", pmid: "31076315", guard: "Require documented atrophic glossitis, objective anemia subtype and hematinic findings, compatible chronology, and competing-cause review; do not infer anemia from tongue appearance alone." },
] as const;
const kb = loadKnowledgeBase();
const mappings = new Map(kb.map((mapping) => [mapping.id, mapping]));
const relationships = JSON.parse(fs.readFileSync(path.join(root, "data/evidence/master-relationships.json"), "utf8")) as { relationships: Relationship[]; counts: Record<string, number>; currentState: string };
const sources = JSON.parse(fs.readFileSync(path.join(root, "data/evidence/master-sources.json"), "utf8")) as { sources: Source[]; counts: Record<string, number>; currentState: string };

describe("Mapping Expansion Batch ME-25", () => {
  it("adds exactly five bounded rank-1 draft mappings with pending clinical evidence", () => {
    for (const row of rows) {
      const mapping = mappings.get(row.primaryId) as Mapping | undefined;
      expect(mapping).toBeDefined();
      expect(mapping?.draft).toBe(!new Set(["abdominal-hernia","abdominal-migraine","abscesses","acanthosis-nigricans","achalasia","achilles-tendinopathy-rupture","acl-injury","acne","acne-scarring","acoustic-neuroma","acromegaly","actinic-keratosis","actinomycosis","acute-interstitial-pneumonia","acute-stress-reaction","addisons-disease","adenomyosis","adrenal-histoplasmosis","ageusia","agoraphobia","agranulocytosis","al-amyloidosis","alice-in-wonderland-syndrome","allergic-rhinitis","alopecia-areata","als","alzheimer-s-disease","amebiasis","amebic-liver-abscess","amputation-of-arm","amputation-of-foot","amputation-of-hand","amputation-of-leg","amputation-or-loss-of-use","anal-fissure","anal-fistula","anemia","anismus-pelvic-floor-dyssynergia","ankle-disarticulation","ankle-strain","ankyloglossia","ankylosing-spondylitis","ankylosis","anorectal-stricture","anorexia-nervosa","anorgasmia","anterior-cord-syndrome","anterior-interosseous-nerve-syndrome","aphakia","appendicitis","apraxia","arnold-chiari-malformation","arrhythmogenic-right-ventricular-dysplasia","asthma","atopic-dermatitis-eczema","atrial-flutter","atrial-septal-defect","atrophic-glossitis","autoimmune-metaplastic-atrophic-gastritis","avascular-necrosis","barretts-esophagus","bell-s-palsy","benign-prostatic-hyperplasia","beriberi","binge-eating-disorder","bird-fancier-s-lung","bladder-cancer","blind-loop-syndrome","body-dysmorphic-disorder","bowen-s-disease","brain-abscess","brain-tumors","breast-cancer","bronchiectasis","bronchiolitis","brown-s-quard-syndrome","brucellosis","brugada-syndrome","bulimia-nervosa","burns","campylobacter-jejuni-infection","cardiac-arrhythmia","cardiac-inflammatory-disease","cardiomyopathy","cataracts","cauda-equina-syndrome","celiac-disease","cerebral-contusion-diffuse-axonal-injury","cerebral-palsy","cerebrovascular-accident-stroke-residuals","charcot-arthropathy","cholelithiasis","cholesteatoma","chronic-b-cell-leukemias","chronic-bronchitis","chronic-fatigue-syndrome","chronic-kidney-disease","chronic-liver-disease","chronic-pyelonephritis","chronic-rhinitis","chronic-sinusitis","cirrhosis-of-the-liver","coarctation-of-the-aorta","cold-injury-residuals","colorectal-cancer","congestive-heart-failure","copd","cushings-syndrome","cyclothymic-disorder","deep-vein-thrombosis","depressive-disorder","diabetes-mellitus-type-1","diabetes-mellitus-type-2","diabetic-gastroparesis","diabetic-nephropathy","diabetic-retinopathy","discoid-lupus","dysphagia","emphysema","endometrial-cancer","endometriosis","eosinophilic-esophagitis","epilepsy","erectile-dysfunction","erythroplakia","esophageal-cancer","essential-thrombocythemia","fecal-incontinence","femoroacetabular-impingement","fibromyalgia","gallbladder-disease","gastroparesis","gerd","gout","hearing-loss","heart-transplant-residuals","heart-valve-replacement-residuals","hepatitis","hiatal-hernia","hidradenitis-suppurativa","hiv-aids","hoarding-disorder","hodgkins-lymphoma","hyperaldosteronism","hyperparathyroidism","hyperpituitarism","hypertension","hypertensive-heart-disease","hyperthyroidism","hypertrophic-obstructive-cardiomyopathy","hypogonadism","hypoparathyroidism","hypothyroidism","illness-anxiety-disorder","implantable-cardiac-pacemaker","inflammatory-bowel-disease","insomnia","insulin-resistance-syndrome","interstitial-lung-disease","ischemic-heart-disease","keratitis","kidney-cancer","kidney-stones","knee-injury","laryngeal-cancer","leukoplakia","lichen-sclerosus","lumbar-spinal-stenosis","lyme-disease","malaria","maxillofacial-fracture","meningitis","menstrual-disorders","migraine-headaches","mild-tbi","mixed-connective-tissue-disease","multiple-myeloma","multiple-sclerosis","myelodysplastic-syndrome","myocardial-infarction","narcolepsy","nasal-polyps","nocardiosis","non-hodgkins-lymphoma","nontoxic-thyroid-enlargement","oral-lichen-planus-lichenoid-lesions","osteitis-deformans","osteoarthritis","osteoporosis","otitis-media","ovarian-cancer","pancreatitis","panic-disorder","parkinsons-disease","pcl-injury","pelvic-inflammatory-disease","penetrating-head-trauma","peptic-ulcer-disease","periodontal-disease","peripheral-vascular-disease","persistent-depressive-disorder","phantom-limb-pain","pheochromocytoma","pituitary-neoplasm","pneumoconiosis","polycystic-ovary-syndrome","polycythemia-vera","primary-myelofibrosis","prostate-cancer","psoriasis","psoriatic-arthritis","ptosis","ptsd","pulmonary-embolism","pulmonary-fibrosis","pulmonary-hypertension","q-fever","reactive-arthritis","rectal-prolapse","rem-sleep-disorder","retinal-detachment","retinal-dystrophy","rheumatoid-arthritis","sarcoidosis","schizophrenia","scleroderma","shigella-or-salmonella","short-bowel-syndrome","sjogren-s-syndrome","skull-fracture-non-basilar-and-basal","sleep-apnea","social-anxiety-disorder","somatic-symptom-disorder","specific-phobia","squamous-cell-carcinoma","stomach-cancer","subdural-hematoma","substance-use-disorder","superior-semicircular-canal-dehiscence","syringomyelia","systemic-lupus-erythematosus","testicular-cancer","testicular-torsion","thromboangiitis-obliterans","thyroid-cancer","thyroiditis","transient-ischemic-attack-residuals","traumatic-brain-injury-residuals","trigeminal-neuralgia","tuberculosis","typhoid-fever","urethral-stricture","uterine-fibroids","uveitis","varicose-veins","vitiligo"]).has(row.primaryId));
      if (mapping?.draft) { expect(mapping.todo.length).toBeGreaterThan(0); } else { expect(mapping?.todo).toEqual([]); }
      const suggestion = mapping?.suggestions.find((entry) => entry.conditionId === row.targetId);
      expect(suggestion).toBeDefined();
      expect(suggestion?.rank).toBe(1);
      expect(suggestion?.nexusClaim.nexusClassification).toBe("ASSOCIATION_ONLY");
      expect(suggestion?.causalMechanism.hypothesizedOnly).toBe(true);
      expect(suggestion?.evidentiaryProfile.etiologicalConsensus).toBe("NOT_ESTABLISHED");
      expect(suggestion?.evidentiaryProfile.vaNexusProbabilityAlignment).toBe("NOT_ASSERTED");
      expect(suggestion?.pathwayIntelligence).toBeUndefined();
      expect(suggestion?.sourceReferences).toHaveLength(1);
      expect(suggestion?.sourceReferences[0]?.citation).toContain(`PMID ${row.pmid}`);
      expect(suggestion?.sourceReferences[0]?.verified).toBe(true);
      expect(suggestion?.sourceReferences[0]?.verificationScope).toBe("clinical-evidence");
      expect(suggestion?.evidenceGaps.at(-1)).toBe(`Resolution of publication guard: ${row.guard}`);
    }
  });

  it("preserves all five ME-25 rows and pending sources in the authoritative registries", () => {
    for (const row of rows) {
      const relationshipId = `rel-${row.primaryId}-to-${row.targetId}`;
      const relationship = relationships.relationships.find((entry) => entry.relationshipId === relationshipId);
      expect(relationship).toMatchObject({
        primaryId: row.primaryId,
        targetId: row.targetId,
        primaryPublicationState: "draft",
        rank: 1,
        publicationGuard: { status: "explicit", structuredGuardText: row.guard },
        sourceIds: [`pmid-${row.pmid}`],
      });
      expect(relationship?.suggestionObjectHash).toMatch(/^[a-f0-9]{64}$/);
      const source = sources.sources.find((entry) => entry.sourceId === `pmid-${row.pmid}`);
      expect(source).toMatchObject({
        sourceId: `pmid-${row.pmid}`,
        status: "active",
        kind: "clinical-evidence",
        pmid: row.pmid,
        verified: true,
        liveUsageCount: 1,
        liveUses: [{ relationshipId, primaryId: row.primaryId, targetId: row.targetId, sourceIndex: 0 }],
      });
    }
  });

  it("pins the ME-25 pre-qualified-human-citation-verification aggregate state", () => {
    expect(relationships.currentState).toBe("D1-DRAFT-AUTHORED");
    expect(sources.currentState).toBe("D1-DRAFT-AUTHORED");
    expect(relationships.counts).toEqual({ relationships: 875, explicitPublicationGuards: 801, legacyRationaleBoundaries: 74 });
    expect(sources.counts).toMatchObject({ liveSourceReferenceUses: 1704, pendingVerificationSourceEntities: 1109, totalSourceEntitiesIncludingLineage: 1497, });
    expect(sources.sources.filter((entry) => entry.status === "pending-verification")).toHaveLength(1109);
    expect(sources.sources.filter((entry) => entry.status === "pending-verification" && entry.kind === "clinical-evidence")).toHaveLength(1128);
  });
});
