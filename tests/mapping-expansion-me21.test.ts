import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

type SourceReference = { citation?: string; verified: boolean; verificationScope?: string };
type Suggestion = { conditionId: string; rank: number; nexusClaim?: { nexusClassification: string }; evidentiaryProfile?: { etiologicalConsensus: string }; causalMechanism?: { hypothesizedOnly?: boolean }; pathwayIntelligence?: unknown; sourceReferences: SourceReference[] };
type Mapping = { draft: boolean; suggestions: Suggestion[] };
type RelationshipRecord = { relationshipId: string; primaryPublicationState: string; rank: number; publicationGuard: { structuredGuardText: string } };
type RelationshipRegistry = { baselineCommit: string; currentState: string; counts: { relationships: number; explicitPublicationGuards: number; legacyRationaleBoundaries: number }; relationships: RelationshipRecord[] };
type SourceRecord = { sourceId: string; status: string; verified: boolean };
type SourceRegistry = { baselineCommit: string; currentState: string; counts: { liveSourceReferenceUses: number; pendingVerificationSourceEntities: number; totalSourceEntitiesIncludingLineage: number }; sources: SourceRecord[] };

const ROOT = process.cwd();
const rows = [
  {
    primaryId: "peptic-ulcer-disease",
    targetId: "anemia",
    pmid: "7942718",
    guard: "Require documented peptic-ulcer disease with bleeding or other clinically relevant iron loss and separately established iron-deficiency anemia with compatible chronology; the cohort identifies an upper gastrointestinal source in selected patients but does not establish that any individual's anemia was caused by peptic-ulcer disease. Preserve gastrointestinal malignancy, other gastrointestinal bleeding, malabsorption, dietary deficiency, chronic inflammatory disease, renal disease, hemolysis, medications, and other causes of anemia. Do not infer anemia from a peptic-ulcer diagnosis without objective hematologic evidence or compatible bleeding history."
  },
  {
    primaryId: "eosinophilic-esophagitis",
    targetId: "dysphagia",
    pmid: "34609446",
    guard: "Require biopsy-confirmed eosinophilic esophagitis and separately documented dysphagia with compatible chronology; the review describes a recognized clinical manifestation but does not establish that every individual's dysphagia is attributable to eosinophilic esophagitis or exclude structural, motility, neurologic, medication-related, or functional causes. Preserve peptic stricture, malignancy, achalasia and other motility disorders, reflux-related disease, neurologic disease, medication injury, and functional dysphagia as competing explanations. Do not infer eosinophilic esophagitis from dysphagia alone or from atopy without appropriate diagnostic evaluation."
  },
  {
    primaryId: "cholelithiasis",
    targetId: "pancreatitis",
    pmid: "24679420",
    guard: "Require documented cholelithiasis or gallstone migration and separately established acute pancreatitis with compatible chronology and diagnostic findings; gallstones are a recognized cause at the population level but the review does not establish that any individual's pancreatitis was biliary in origin. Preserve alcohol, hypertriglyceridemia, medications, hypercalcemia, structural or genetic disease, trauma, autoimmune disease, malignancy, and other pancreatitis etiologies. Do not infer pancreatitis from cholelithiasis without objective pancreatic evidence or infer biliary attribution from abdominal pain alone."
  },
  {
    primaryId: "insulin-resistance-syndrome",
    targetId: "diabetes-mellitus-type-2",
    pmid: "12231073",
    guard: "Require a clinically established insulin-resistance syndrome phenotype and separately diagnosed type 2 diabetes with compatible chronology; the review addresses a central pathophysiologic component but does not establish that insulin resistance alone caused any individual's diabetes or that all insulin-resistant phenotypes progress to diabetes. Preserve beta-cell dysfunction, genetic susceptibility, obesity and adiposity, medications, endocrine disease, pancreatic disease, secondary diabetes, and other metabolic contributors. Do not infer type 2 diabetes from insulin resistance markers alone."
  },
  {
    primaryId: "metabolic-syndrome",
    targetId: "diabetes-mellitus-type-2",
    pmid: "24843675",
    guard: "Require an established metabolic-syndrome phenotype and separately diagnosed type 2 diabetes with compatible chronology; the review supports population-level risk prediction but does not establish that metabolic syndrome caused any individual's diabetes. Preserve the syndrome's component overlap with diabetes, beta-cell dysfunction, genetic susceptibility, adiposity, medications, endocrine disease, pancreatic disease, and other diabetes etiologies. Do not infer type 2 diabetes from a metabolic-syndrome label or its individual components alone."
  },
];
const load = <T,>(file: string): T => JSON.parse(fs.readFileSync(file, "utf8")) as T;

describe("Mapping Expansion ME-21 local implementation", () => {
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
    expect(sources.currentState).toBe("D1-DRAFT-AUTHORED");
    expect(sources.counts).toMatchObject({ liveSourceReferenceUses: 1704, pendingVerificationSourceEntities: 1109, totalSourceEntitiesIncludingLineage: 1497, });
    for (const row of rows) {
      const relationship = relationships.relationships.find((item) => item.relationshipId === `rel-${row.primaryId}-to-${row.targetId}`);
      expect(relationship?.primaryPublicationState).toBe("draft");
      expect(relationship?.rank).toBe(1);
      expect(relationship?.publicationGuard.structuredGuardText).toBe(row.guard);
      const source = sources.sources.find((item) => item.sourceId === `pmid-${row.pmid}`);
      expect(source).toMatchObject({ status: "active", verified: true });
    }
  });

  it("pins the ME-21 pre-citation-verification aggregate state", () => {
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
