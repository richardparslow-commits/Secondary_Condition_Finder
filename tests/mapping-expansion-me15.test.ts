import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

type SourceReference = { citation?: string; verified: boolean; verificationScope?: string };
type Suggestion = { conditionId: string; rank: number; nexusClaim: { nexusClassification: string; } | undefined;
  evidentiaryProfile: { etiologicalConsensus: string; } | undefined; pathwayIntelligence?: unknown; sourceReferences: SourceReference[] };
type Mapping = { draft: boolean; suggestions: Suggestion[] };
type RelationshipRecord = { relationshipId: string; primaryPublicationState: string; rank: number; publicationGuard: { structuredGuardText: string } };
type RelationshipRegistry = { baselineCommit: string; currentState: string; relationships: RelationshipRecord[] };
type SourceRecord = { sourceId: string; status: string; verified: boolean };
type SourceRegistry = { baselineCommit: string; currentState: string; sources: SourceRecord[] };
const ROOT = process.cwd();
const rows = [
  {
    "primaryId": "anxiety-disorder",
    "targetId": "depressive-disorder",
    "pmid": "17548747",
    "rank": 1,
    "guard": "Require independently established generalized anxiety disorder and separately established major depressive disorder. The cited prospective birth cohort found cumulative and roughly symmetric sequential comorbidity, with depression onset first, anxiety onset first, and concurrent onset each occurring in about one third of comorbid cases; do not treat either disorder as reliably primary in onset order. Preserve other psychiatric illness, substance use, medical illness, medications, psychosocial stressors, and shared vulnerability as competing explanations. Treat this only as population-level comorbidity association, not proof that generalized anxiety disorder caused an individual's depressive disorder."
  },
  {
    "primaryId": "panic-disorder",
    "targetId": "agoraphobia",
    "pmid": "16585471",
    "rank": 1,
    "guard": "Require independently documented panic disorder and separately established agoraphobia; under DSM-5 these are distinct diagnoses and agoraphobia must not be inferred from panic attacks or panic disorder alone. The cited nationally representative survey found that most lifetime panic disorder cases did not carry agoraphobia; do not present co-occurrence as inevitable progression. Preserve other anxiety disorders, depressive disorders, substance use, medical causes of episodic symptoms, and avoidance attributable to other conditions as competing explanations. Treat this only as population-level co-occurrence risk, not proof that panic disorder caused an individual's agoraphobia."
  },
  {
    "primaryId": "ocd",
    "targetId": "depressive-disorder",
    "pmid": "18725912",
    "rank": 2,
    "guard": "Require independently established obsessive-compulsive disorder and separately established depressive disorder; the cited nationally representative survey reported substantial comorbidity of OCD with mood disorders as a class and does not establish onset order or direction. Preserve other anxiety disorders, substance use, medical illness, medications, and shared vulnerability as competing explanations. Do not infer a depressive disorder from OCD symptoms or distress alone, and do not treat this population-level association as proof that OCD caused an individual's depressive disorder."
  },
  {
    "primaryId": "binge-eating-disorder",
    "targetId": "depressive-disorder",
    "pmid": "16815322",
    "rank": 1,
    "guard": "Require independently established binge eating disorder and separately established depressive disorder; the cited nationally representative survey found eating disorders significantly comorbid with many other DSM-IV disorders without establishing direction of onset. Preserve obesity and metabolic disease, other eating pathology, substance use, medications, and other psychiatric illness as competing explanations. Do not infer a depressive disorder from binge eating symptoms, weight change, or role impairment alone, and do not treat this population-level association as proof that binge eating disorder caused an individual's depressive disorder."
  },
  {
    "primaryId": "bipolar-disorder",
    "targetId": "anxiety-disorder",
    "pmid": "17485606",
    "rank": 1,
    "guard": "Require independently established bipolar disorder and a separately established anxiety disorder diagnosis; the cited nationally representative survey reported lifetime comorbidity of bipolar spectrum disorder with other Axis I disorders, particularly anxiety disorders as a class, and does not specify onset order or direction. Distinguish an independent anxiety disorder from anxiety symptoms occurring within manic, hypomanic, or depressive episodes. Preserve substance use, medical illness, medications, and other psychiatric illness as competing explanations. Treat this only as population-level comorbidity association, not proof that bipolar disorder caused an individual's anxiety disorder."
  }
];
const load = <T,>(file: string): T => JSON.parse(fs.readFileSync(file, "utf8")) as T;

describe("Mapping Expansion ME-15 local implementation", () => {
  it("adds exactly five bounded mental-disorder relationships while preserving each live publication state", () => {
    for (const row of rows) {
      const mapping = load<Mapping>(path.join(ROOT, "data", "knowledge-base", `${row.primaryId}.json`));
      expect(mapping.draft).toBe(!new Set(["abdominal-hernia","abdominal-migraine","abscesses","acanthosis-nigricans","achalasia","achilles-tendinopathy-rupture","acl-injury","acne","acne-scarring","acoustic-neuroma","acromegaly","actinic-keratosis","actinomycosis","acute-interstitial-pneumonia","acute-stress-reaction","addisons-disease","adenomyosis","adrenal-histoplasmosis","ageusia","agoraphobia","agranulocytosis","al-amyloidosis","alice-in-wonderland-syndrome","allergic-rhinitis","alopecia-areata","als","alzheimer-s-disease","amebiasis","amebic-liver-abscess","amputation-of-arm","amputation-of-foot","amputation-of-hand","amputation-of-leg","amputation-or-loss-of-use","anal-fissure","anal-fistula","anemia","anismus-pelvic-floor-dyssynergia","ankle-disarticulation","ankle-strain","ankyloglossia","ankylosing-spondylitis","ankylosis","anorectal-stricture","anorexia-nervosa","anorgasmia","anterior-cord-syndrome","anterior-interosseous-nerve-syndrome","aphakia","appendicitis","apraxia","arnold-chiari-malformation","arrhythmogenic-right-ventricular-dysplasia","asthma","atopic-dermatitis-eczema","atrial-flutter","atrial-septal-defect","atrophic-glossitis","autoimmune-metaplastic-atrophic-gastritis","avascular-necrosis","barretts-esophagus","bell-s-palsy","benign-prostatic-hyperplasia","beriberi","binge-eating-disorder","bird-fancier-s-lung","bladder-cancer","blind-loop-syndrome","body-dysmorphic-disorder","bowen-s-disease","brain-abscess","brain-tumors","breast-cancer","bronchiectasis","bronchiolitis","brown-s-quard-syndrome","brucellosis","brugada-syndrome","bulimia-nervosa","burns","campylobacter-jejuni-infection","cardiac-arrhythmia","cardiac-inflammatory-disease","cardiomyopathy","cataracts","cauda-equina-syndrome","celiac-disease","cerebral-contusion-diffuse-axonal-injury","cerebral-palsy","cerebrovascular-accident-stroke-residuals","charcot-arthropathy","cholelithiasis","cholesteatoma","chronic-b-cell-leukemias","chronic-bronchitis","chronic-fatigue-syndrome","chronic-kidney-disease","chronic-liver-disease","chronic-pyelonephritis","chronic-rhinitis","chronic-sinusitis","cirrhosis-of-the-liver","coarctation-of-the-aorta","cold-injury-residuals","colorectal-cancer","congestive-heart-failure","copd","cushings-syndrome","cyclothymic-disorder","deep-vein-thrombosis","depressive-disorder","diabetes-mellitus-type-1","diabetes-mellitus-type-2","diabetic-gastroparesis","diabetic-nephropathy","diabetic-retinopathy","discoid-lupus","dysphagia","emphysema","endometrial-cancer","endometriosis","eosinophilic-esophagitis","epilepsy","erectile-dysfunction","erythroplakia","esophageal-cancer","essential-thrombocythemia","fecal-incontinence","femoroacetabular-impingement","fibromyalgia","gallbladder-disease","gastroparesis","gerd","gout","hearing-loss","heart-transplant-residuals","heart-valve-replacement-residuals","hepatitis","hiatal-hernia","hidradenitis-suppurativa","hiv-aids","hoarding-disorder","hodgkins-lymphoma","hyperaldosteronism","hyperparathyroidism","hyperpituitarism","hypertension","hypertensive-heart-disease","hyperthyroidism","hypertrophic-obstructive-cardiomyopathy","hypogonadism","hypoparathyroidism","hypothyroidism","illness-anxiety-disorder","implantable-cardiac-pacemaker","inflammatory-bowel-disease","insomnia","insulin-resistance-syndrome","interstitial-lung-disease","ischemic-heart-disease","keratitis","kidney-cancer","kidney-stones","knee-injury","laryngeal-cancer","leukoplakia","lichen-sclerosus","lumbar-spinal-stenosis","lyme-disease","malaria","maxillofacial-fracture","meningitis","menstrual-disorders","migraine-headaches","mild-tbi","mixed-connective-tissue-disease","multiple-myeloma","multiple-sclerosis","myelodysplastic-syndrome","myocardial-infarction","narcolepsy","nasal-polyps","nocardiosis","non-hodgkins-lymphoma","nontoxic-thyroid-enlargement","oral-lichen-planus-lichenoid-lesions","osteitis-deformans","osteoarthritis","osteoporosis","otitis-media","ovarian-cancer","pancreatitis","panic-disorder","parkinsons-disease","pcl-injury","pelvic-inflammatory-disease","penetrating-head-trauma","peptic-ulcer-disease","periodontal-disease","peripheral-vascular-disease","persistent-depressive-disorder","phantom-limb-pain","pheochromocytoma","pituitary-neoplasm","pneumoconiosis","polycystic-ovary-syndrome","polycythemia-vera","primary-myelofibrosis","prostate-cancer","psoriasis","psoriatic-arthritis","ptosis","ptsd","pulmonary-embolism","pulmonary-fibrosis","pulmonary-hypertension","q-fever","reactive-arthritis","rectal-prolapse","rem-sleep-disorder","retinal-detachment","retinal-dystrophy","rheumatoid-arthritis","sarcoidosis","schizophrenia","scleroderma","shigella-or-salmonella","short-bowel-syndrome","sjogren-s-syndrome","skull-fracture-non-basilar-and-basal","sleep-apnea","social-anxiety-disorder","somatic-symptom-disorder","specific-phobia","squamous-cell-carcinoma","stomach-cancer","subdural-hematoma","substance-use-disorder","superior-semicircular-canal-dehiscence","syringomyelia","systemic-lupus-erythematosus","testicular-cancer","testicular-torsion","thromboangiitis-obliterans","thyroid-cancer","thyroiditis","transient-ischemic-attack-residuals","traumatic-brain-injury-residuals","trigeminal-neuralgia","tuberculosis","typhoid-fever","urethral-stricture","uterine-fibroids","uveitis","varicose-veins","vitiligo"]).has(row.primaryId));
      const hits = mapping.suggestions.filter((s: Suggestion) => s.conditionId === row.targetId);
      expect(hits).toHaveLength(1);
      expect(hits[0]!.rank).toBe(row.rank);
      expect(hits[0]!.nexusClaim?.nexusClassification).toBeDefined(); expect(hits[0]!.evidentiaryProfile?.etiologicalConsensus).toBeDefined();
      expect(hits[0]!.pathwayIntelligence).toBeUndefined();
      const refs = hits[0]!.sourceReferences.filter((r: SourceReference) => r.citation?.includes(`PMID ${row.pmid}`));
      expect(refs).toHaveLength(1);
      expect(refs[0]!.verified).toBe(true);
      expect(refs[0]!.verificationScope).toBe("clinical-evidence");
    }
  });

  it("preserves five draft-primary relationships and records five verified active master sources with exact guards", () => {
    const rel = load<RelationshipRegistry>(path.join(ROOT, "data", "evidence", "master-relationships.json"));
    const src = load<SourceRegistry>(path.join(ROOT, "data", "evidence", "master-sources.json"));
    expect(rel.baselineCommit).toBe("ea005e50ccbc30800dd46f3872f764f98e977c1f");
    expect(rel.currentState).toBe("D1-DRAFT-AUTHORED");
    expect(src.baselineCommit).toBe("ea005e50ccbc30800dd46f3872f764f98e977c1f");
    expect(src.currentState).toBe("D1-DRAFT-AUTHORED");
    for (const row of rows) {
      const rr = rel.relationships.filter((r: RelationshipRecord) => r.relationshipId === `rel-${row.primaryId}-to-${row.targetId}`);
      expect(rr).toHaveLength(1);
      expect(rr[0]!.primaryPublicationState).toBe("draft");
      expect(rr[0]!.rank).toBe(row.rank);
      expect(rr[0]!.publicationGuard.structuredGuardText).toBe(row.guard);
      const ss = src.sources.filter((s: SourceRecord) => s.sourceId === `pmid-${row.pmid}`);
      expect(ss).toHaveLength(1);
      expect(ss[0]!.status).toBe("active");
      expect(ss[0]!.verified).toBe(true);
    }
  });

  it("pins the ME-15 citation-verified aggregate state", () => {
    const maps = fs.readdirSync(path.join(ROOT, "data", "knowledge-base")).filter((f) => f.endsWith(".json")).map((f) => load<Mapping>(path.join(ROOT, "data", "knowledge-base", f)));
    const refs = maps.flatMap((m: Mapping) => m.suggestions.flatMap((s: Suggestion) => s.sourceReferences || []));
    const clinical = refs.filter((r: SourceReference) => r.verificationScope === "clinical-evidence");
    expect(maps.reduce((n: number, m: Mapping) => n + m.suggestions.length, 0)).toBe(875);
    expect(maps.filter((m: Mapping) => m.draft === false && m.suggestions.length === 1)).toHaveLength(178);
    expect(maps.filter((m: Mapping) => m.draft === false && m.suggestions.length >= 2)).toHaveLength(78);
    expect(maps.filter((m: Mapping) => m.draft === true && m.suggestions.length === 1)).toHaveLength(196);
    expect(refs).toHaveLength(1704);
    expect(refs.filter((r: SourceReference) => r.verified === true)).toHaveLength(422);
    expect(refs.filter((r: SourceReference) => r.verified === false)).toHaveLength(1282);
    expect(clinical).toHaveLength(1699);
  });
});
