import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildFailClosedLighthouseResponse,
  evaluateExternalFreezeGate,
  guardMedGemmaPromotion,
  LighthouseFailClosedResponseSchema,
} from '../src/lib/lighthouse/fail-closed-enforcer';

describe('Lighthouse API fail-closed contract', () => {
  it('builds a valid fail-closed payload anchored to main @ 9fce1cd0', () => {
    const res = buildFailClosedLighthouseResponse([
      {
        edgeId: 'chf-to-depressive-disorder',
        sourceConditionId: 'congestive-heart-failure',
        targetConditionId: 'depressive-disorder',
        publicationState: 'PUBLISHED_FROZEN',
        reviewStatus: 'PENDING_HUMAN_REVIEW',
        evidenceClass: 'ASSOCIATION_ONLY',
        bidirectionalGuardRequired: true,
        inAssociationCycle: true,
        part4ExclusionHold: false,
      },
    ]);

    expect(res.repoBaseline.commit).toBe('9fce1cd0');
    expect(res.repoBaseline.catalogBaselineCount).toBe(250);
    expect(res.governance.automatedMedicalApprovals).toBe(0);
    expect(res.governance.clinicalApproval).toBe('NOT_GRANTED');
    expect(res.governance.terminologyApproval).toBe('NOT_GRANTED');
    expect(res.governance.runtimeEligible).toBe(false);
    expect(res.governance.phiInGit).toBe(false);
    expect(res.modelQuarantine.medgemma).toEqual({
      status: 'QUARANTINED',
      runtimeEligible: false,
      approval: 'NOT_GRANTED',
    });
    expect(res.edges[0].causalClaimAllowed).toBe(false);
    expect(res.edges[0].runtimeEligible).toBe(false);
  });

  it('rejects any attempt to grant approvals, enable runtime eligibility, or un-quarantine MedGemma', () => {
    const base = buildFailClosedLighthouseResponse();

    expect(() =>
      LighthouseFailClosedResponseSchema.parse({
        ...base,
        governance: { ...base.governance, clinicalApproval: 'GRANTED' },
      }),
    ).toThrow();

    expect(() =>
      LighthouseFailClosedResponseSchema.parse({
        ...base,
        governance: { ...base.governance, terminologyApproval: 'GRANTED' },
      }),
    ).toThrow();

    expect(() =>
      LighthouseFailClosedResponseSchema.parse({
        ...base,
        governance: { ...base.governance, runtimeEligible: true },
      }),
    ).toThrow();

    expect(() =>
      LighthouseFailClosedResponseSchema.parse({
        ...base,
        governance: { ...base.governance, automatedMedicalApprovals: 1 },
      }),
    ).toThrow();

    expect(() =>
      LighthouseFailClosedResponseSchema.parse({
        ...base,
        modelQuarantine: {
          ...base.modelQuarantine,
          medgemma: { status: 'ACTIVE', runtimeEligible: true, approval: 'GRANTED' },
        },
      }),
    ).toThrow();
  });

  it('surfaces all four #727 medication intake gaps including Naproxen label lag', () => {
    const res = buildFailClosedLighthouseResponse();
    const drugNames = res.intakeGaps.map((g) => g.drugName);

    expect(drugNames).toEqual([
      'CIPROFLOXACIN HYDROCHLORIDE',
      'LEVOFLOXACIN',
      'MELOXICAM',
      'NAPROXEN',
    ]);
    for (const gap of res.intakeGaps) {
      expect(gap.issueRef).toBe(727);
      expect(gap.intakeRecognized).toBe(false);
      expect(gap.blocksSilentEligibility).toBe(true);
    }
    const naproxen = res.intakeGaps.find((g) => g.drugName === 'NAPROXEN');
    expect(naproxen?.flags).toContain('OPENFDA_LABEL_LAG_GT_30D');
  });

  it('blocks MedGemma promotion with HTTP 409 and external exposure with HTTP 503', () => {
    const medgemmaResult = guardMedGemmaPromotion('medgemma-27b-it');
    expect(medgemmaResult).toMatchObject({
      allowed: false,
      httpStatus: 409,
      code: 'MEDGEMMA_QUARANTINED',
    });

    const freezeGate = evaluateExternalFreezeGate();
    expect(freezeGate.allowed).toBe(false);
    expect(freezeGate.httpStatus).toBe(503);
    expect(freezeGate.code).toBe('LIGHTHOUSE_FREEZE_HOLD');
    expect(freezeGate.blockingGates).toEqual([755, 757, 683, 688]);
    expect(buildFailClosedLighthouseResponse().openGates.privacyLegalGates).toEqual([]);
  });

  it('stays aligned with the on-disk JSON Schema constants', () => {
    const schemaPath = resolve(
      process.cwd(),
      'docs/lighthouse-api/schemas/lighthouse-secondary-condition-response.v1.schema.json',
    );
    const jsonSchema = JSON.parse(readFileSync(schemaPath, 'utf8'));

    expect(jsonSchema.properties.contractVersion.const).toBe('lighthouse-fail-closed-v1');
    expect(jsonSchema.properties.repoBaseline.properties.catalogBaselineCount.const).toBe(250);
    expect(jsonSchema.properties.governance.properties.automatedMedicalApprovals.const).toBe(0);
    expect(jsonSchema.properties.governance.properties.runtimeEligible.const).toBe(false);
  });
});
