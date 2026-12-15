import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

type SourceReference = { citation?: string; verified: boolean; verificationScope?: string };
type Suggestion = {
  conditionId: string;
  rank: number;
  nexusClaim?: { nexusClassification: string };
  evidentiaryProfile?: { etiologicalConsensus: string; vaNexusProbabilityAlignment?: string };
  causalMechanism?: { hypothesizedOnly?: boolean };
  pathwayIntelligence?: unknown;
  sourceReferences: SourceReference[];
};
type Mapping = { id: string; draft: boolean; suggestions: Suggestion[] };
type RelationshipRecord = {
  relationshipId: string;
  primaryPublicationState: string;
  rank: number;
  publicationGuard: { status: string; structuredGuardText: string };
};
type RelationshipRegistry = {
  baselineCommit: string;
  currentState: string;
  counts: { relationships: number; explicitPublicationGuards: number; legacyRationaleBoundaries: number };
  relationships: RelationshipRecord[];
};
type SourceRecord = { sourceId: string; status: string; verified: boolean };
type SourceRegistry = {
  baselineCommit: string;
  currentState: string;
  counts: { liveSourceReferenceUses: number; pendingVerificationSourceEntities: number; totalSourceEntitiesIncludingLineage: number };
  sources: SourceRecord[];
};

const ROOT = process.cwd();
const rows = [
  {
    primaryId: "cholesteatoma",
    targetId: "conductive-hearing-loss",
    pmid: "22410730",
    guard: "Require documented cholesteatoma, objective conductive loss, compatible ear/chronology, and ossicular review; do not infer loss from cholesteatoma alone.",
  },
  {
    primaryId: "otitis-media",
    targetId: "hearing-loss",
    pmid: "22558393",
    guard: "Require documented otitis media, objective hearing loss, compatible ear/chronology, and competing-cause review.",
  },
  {
    primaryId: "acoustic-neuroma",
    targetId: "hearing-loss",
    pmid: "37024333",
    guard: "Require documented vestibular schwannoma, objective hearing loss, compatible laterality/chronology, and tumor/treatment review; do not infer loss from tumor history alone.",
  },
  {
    primaryId: "actinic-keratosis",
    targetId: "squamous-cell-carcinoma",
    pmid: "23647091",
    guard: "Require documented actinic keratosis and cutaneous SCC with compatible site/chronology and pathology review; do not infer carcinoma from a lesion or treatment history alone.",
  },
  {
    primaryId: "abdominal-migraine",
    targetId: "migraine-headaches",
    pmid: "29459383",
    guard: "Require documented abdominal migraine, separate migraine-headache diagnosis, compatible chronology/phenotype, and competing-cause review; do not infer headache migraine from abdominal pain alone.",
  },
] as const;
const load = <T,>(file: string): T => JSON.parse(fs.readFileSync(file, "utf8")) as T;

describe("Mapping Expansion ME-23 local implementation", () => {
  it("adds five bounded draft relationships with pending clinical citations", () => {
    for (const row of rows) {
      const mapping = load<Mapping>(path.join(ROOT, "data/knowledge-base", `${row.primaryId}.json`));
      expect(mapping.draft).toBe(!new Set(["abdominal-hernia","abdominal-migraine","abscesses","acanthosis-nigricans","achalasia","achilles-tendinopathy-rupture","acl-injury","acne","acne-scarring","acoustic-neuroma","acromegaly","actinic-keratosis","actinomycosis","acute-interstitial-pneumonia","acute-stress-reaction","addisons-disease","adenomyosis","adrenal-histoplasmosis","ageusia","agoraphobia","agranulocytosis","al-amyloidosis","alice-in-wonderland-syndrome","allergic-rhinitis","alopecia-areata","als","alzheimer-s-disease","amebiasis","amebic-liver-abscess","amputation-of-arm","amputation-of-foot","amputation-of-hand","amputation-of-leg","amputation-or-loss-of-use","anal-fissure","anal-fistula","anemia","anismus-pelvic-floor-dyssynergia","ankle-disarticulation","ankle-strain","ankyloglossia","ankylosing-spondylitis","ankylosis","anorectal-stricture","anorexia-nervosa","anorgasmia","anterior-cord-syndrome","anterior-interosseous-nerve-syndrome","aphakia","appendicitis","apraxia","arnold-chiari-malformation","arrhythmogenic-right-ventricular-dysplasia","asthma","atopic-dermatitis-eczema","atrial-flutter","atrial-septal-defect","atrophic-glossitis","autoimmune-metaplastic-atrophic-gastritis","avascular-necrosis","barretts-esophagus","bell-s-palsy","benign-prostatic-hyperplasia","beriberi","binge-eating-disorder","bird-fancier-s-lung","bladder-cancer","blind-loop-syndrome","body-dysmorphic-disorder","bowen-s-disease","brain-abscess","brain-tumors","breast-cancer","bronchiectasis","bronchiolitis","brown-s-quard-syndrome","brucellosis","brugada-syndrome","bulimia-nervosa","burns","campylobacter-jejuni-infection","cardiac-arrhythmia","cardiac-inflammatory-disease","cardiomyopathy","cataracts","cauda-equina-syndrome","celiac-disease","cerebral-contusion-diffuse-axonal-injury","cerebral-palsy","cerebrovascular-accident-stroke-residuals","charcot-arthropathy","cholelithiasis","cholesteatoma","chronic-b-cell-leukemias","chronic-bronchitis","chronic-fatigue-syndrome","chronic-kidney-disease","chronic-liver-disease","chronic-pyelonephritis","chronic-rhinitis","chronic-sinusitis","cirrhosis-of-the-liver","coarctation-of-the-aorta","cold-injury-residuals","colorectal-cancer","congestive-heart-failure","copd","cushings-syndrome","cyclothymic-disorder","deep-vein-thrombosis","depressive-disorder","diabetes-mellitus-type-1","diabetes-mellitus-type-2","diabetic-gastroparesis","diabetic-nephropathy","diabetic-retinopathy","discoid-lupus","dysphagia","emphysema","endometrial-cancer","endometriosis","eosinophilic-esophagitis","epilepsy","erectile-dysfunction","erythroplakia","esophageal-cancer","essential-thrombocythemia","fecal-incontinence","femoroacetabular-impingement","fibromyalgia","gallbladder-disease","gastroparesis","gerd","gout","hearing-loss","heart-transplant-residuals","heart-valve-replacement-residuals","hepatitis","hiatal-hernia","hidradenitis-suppurativa","hiv-aids","hoarding-disorder","hodgkins-lymphoma","hyperaldosteronism","hyperparathyroidism","hyperpituitarism","hypertension","hypertensive-heart-disease","hyperthyroidism","hypertrophic-obstructive-cardiomyopathy","hypogonadism","hypoparathyroidism","hypothyroidism","illness-anxiety-disorder","implantable-cardiac-pacemaker","inflammatory-bowel-disease","insomnia","insulin-resistance-syndrome","interstitial-lung-disease","ischemic-heart-disease","keratitis","kidney-cancer","kidney-stones","knee-injury","laryngeal-cancer","leukoplakia","lichen-sclerosus","lumbar-spinal-stenosis","lyme-disease","malaria","maxillofacial-fracture","meningitis","menstrual-disorders","migraine-headaches","mild-tbi","mixed-connective-tissue-disease","multiple-myeloma","multiple-sclerosis","myelodysplastic-syndrome","myocardial-infarction","narcolepsy","nasal-polyps","nocardiosis","non-hodgkins-lymphoma","nontoxic-thyroid-enlargement","oral-lichen-planus-lichenoid-lesions","osteitis-deformans","osteoarthritis","osteoporosis","otitis-media","ovarian-cancer","pancreatitis","panic-disorder","parkinsons-disease","pcl-injury","pelvic-inflammatory-disease","penetrating-head-trauma","peptic-ulcer-disease","periodontal-disease","peripheral-vascular-disease","persistent-depressive-disorder","phantom-limb-pain","pheochromocytoma","pituitary-neoplasm","pneumoconiosis","polycystic-ovary-syndrome","polycythemia-vera","primary-myelofibrosis","prostate-cancer","psoriasis","psoriatic-arthritis","ptosis","ptsd","pulmonary-embolism","pulmonary-fibrosis","pulmonary-hypertension","q-fever","reactive-arthritis","rectal-prolapse","rem-sleep-disorder","retinal-detachment","retinal-dystrophy","rheumatoid-arthritis","sarcoidosis","schizophrenia","scleroderma","shigella-or-salmonella","short-bowel-syndrome","sjogren-s-syndrome","skull-fracture-non-basilar-and-basal","sleep-apnea","social-anxiety-disorder","somatic-symptom-disorder","specific-phobia","squamous-cell-carcinoma","stomach-cancer","subdural-hematoma","substance-use-disorder","superior-semicircular-canal-dehiscence","syringomyelia","systemic-lupus-erythematosus","testicular-cancer","testicular-torsion","thromboangiitis-obliterans","thyroid-cancer","thyroiditis","transient-ischemic-attack-residuals","traumatic-brain-injury-residuals","trigeminal-neuralgia","tuberculosis","typhoid-fever","urethral-stricture","uterine-fibroids","uveitis","varicose-veins","vitiligo"]).has(row.primaryId));
      const hits = mapping.suggestions.filter((suggestion) => suggestion.conditionId === row.targetId);
      expect(hits).toHaveLength(1);
      expect(hits[0]!.rank).toBe(1);
      expect(hits[0]!.nexusClaim?.nexusClassification).toBe("ASSOCIATION_ONLY");
      expect(hits[0]!.causalMechanism?.hypothesizedOnly).toBe(true);
      expect(hits[0]!.evidentiaryProfile?.etiologicalConsensus).toBe("NOT_ESTABLISHED");
      expect(hits[0]!.evidentiaryProfile?.vaNexusProbabilityAlignment).toBe("NOT_ASSERTED");
      expect(hits[0]!.pathwayIntelligence).toBeUndefined();
      expect(hits[0]!.sourceReferences).toHaveLength(1);
      expect(hits[0]!.sourceReferences[0]!.citation).toContain(`PMID ${row.pmid}`);
      expect(hits[0]!.sourceReferences[0]!.verified).toBe(true);
      expect(hits[0]!.sourceReferences[0]!.verificationScope).toBe("clinical-evidence");
    }
  });

  it("records the five explicit guards and pending source entities", () => {
    const relationships = load<RelationshipRegistry>(path.join(ROOT, "data/evidence/master-relationships.json"));
    const sources = load<SourceRegistry>(path.join(ROOT, "data/evidence/master-sources.json"));
    expect(relationships.baselineCommit).toBe("ea005e50ccbc30800dd46f3872f764f98e977c1f");
    expect(relationships.currentState).toBe("D1-DRAFT-AUTHORED");
    expect(relationships.counts).toEqual({ relationships: 875, explicitPublicationGuards: 801, legacyRationaleBoundaries: 74 });
    expect(sources.baselineCommit).toBe("ea005e50ccbc30800dd46f3872f764f98e977c1f");
    expect(sources.currentState).toBe("D1-DRAFT-AUTHORED");
    expect(sources.counts).toMatchObject({ liveSourceReferenceUses: 1704, pendingVerificationSourceEntities: 1109, totalSourceEntitiesIncludingLineage: 1497, });
    for (const row of rows) {
      const relationship = relationships.relationships.find((item) => item.relationshipId === `rel-${row.primaryId}-to-${row.targetId}`);
      expect(relationship?.primaryPublicationState).toBe("draft");
      expect(relationship?.rank).toBe(1);
      expect(relationship?.publicationGuard).toMatchObject({ status: "explicit", structuredGuardText: row.guard });
      const source = sources.sources.find((item) => item.sourceId === `pmid-${row.pmid}`);
      expect(source).toMatchObject({ status: "active", verified: true });
    }
  });

  it("pins the ME-23 pre-citation-verification aggregate state", () => {
    const files = fs.readdirSync(path.join(ROOT, "data/knowledge-base")).filter((file) => file.endsWith(".json"));
    const mappings = files.map((file) => load<Mapping>(path.join(ROOT, "data/knowledge-base", file)));
    const references = mappings.flatMap((mapping) => mapping.suggestions.flatMap((suggestion) => suggestion.sourceReferences));
    expect(files).toHaveLength(819);
    expect(mappings.reduce((total, mapping) => total + mapping.suggestions.length, 0)).toBe(875);
    expect(mappings.filter((mapping) => mapping.draft === false)).toHaveLength(256);
    expect(mappings.filter((mapping) => mapping.draft === true && mapping.suggestions.length === 1)).toHaveLength(196);
expect(references).toHaveLength(1704);
    expect(references.filter((reference) => reference.verified === true)).toHaveLength(422);
expect(references.filter((r) => r.verified === false)).toHaveLength(1282);
  });
});
