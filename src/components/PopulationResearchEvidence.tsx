import type { PopulationResearchEvidence as PopulationEvidence } from "@/lib/kb/runtime-evidence-guard.mts";

export function PopulationResearchEvidence({ evidence }: { evidence: PopulationEvidence | null | undefined }) {
  if (!evidence) return null;
  return (
    <div className="mt-2 space-y-2 rounded-md border border-slate-200 bg-white p-3 text-sm text-slate-700">
      <p><strong>Population-level medical evidence: </strong>{evidence.label}</p>
      <p>{evidence.summary} <a className="underline" href={`https://pubmed.ncbi.nlm.nih.gov/${evidence.sourcePmid}/`} target="_blank" rel="noopener noreferrer">Source PMID {evidence.sourcePmid}</a></p>
      {evidence.additionalResearch && (
        <div>
          <p>{evidence.additionalResearch.summary}</p>
          <p className="mt-1"><strong>Unapproved supplementary research leads:</strong>{" "}
            {evidence.additionalResearch.pmids.map(pmid => <a key={pmid} className="mr-2 underline" href={`https://pubmed.ncbi.nlm.nih.gov/${pmid}/`} target="_blank" rel="noopener noreferrer">PMID {pmid}</a>)}
          </p>
        </div>
      )}
      <p><strong>Individual nexus: Not established.</strong> {evidence.individualNexusExplanation}</p>
    </div>
  );
}
