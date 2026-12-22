import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { GET } from "@/app/api/lighthouse/v1/status/route";
import { findApiRouteLimitPolicy } from "@/lib/api-route-policies";
import { LighthouseFailClosedResponseSchema } from "@/lib/lighthouse/fail-closed-enforcer";

describe("GET /api/lighthouse/v1/status (fail-closed freeze mode)", () => {
  it("returns HTTP 503 with no-store headers and a validated fail-closed payload", async () => {
    const response = await GET();

    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-lighthouse-freeze-hold")).toBe("true");

    const body = (await response.json()) as {
      ok: boolean;
      freezeGate: {
        allowed: boolean;
        httpStatus: number;
        code: string;
        blockingGates: number[];
        message: string;
      };
      contract: unknown;
    };

    expect(body.ok).toBe(false);
    expect(body.freezeGate).toMatchObject({
      allowed: false,
      httpStatus: 503,
      code: "LIGHTHOUSE_FREEZE_HOLD",
      blockingGates: [755, 757, 683, 688, 777, 539],
    });

    const parsedContract = LighthouseFailClosedResponseSchema.parse(body.contract);
    expect(parsedContract.governance.automatedMedicalApprovals).toBe(0);
    expect(parsedContract.governance.clinicalApproval).toBe("NOT_GRANTED");
    expect(parsedContract.governance.terminologyApproval).toBe("NOT_GRANTED");
    expect(parsedContract.governance.runtimeEligible).toBe(false);
    expect(parsedContract.governance.phiInGit).toBe(false);
    expect(parsedContract.modelQuarantine.medgemma.status).toBe("QUARANTINED");
    expect(parsedContract.intakeGaps).toHaveLength(4);
  });

  it("is registered in the API route rate-limit policy registry", () => {
    const policy = findApiRouteLimitPolicy("/api/lighthouse/v1/status");

    expect(policy).toBeDefined();
    expect(policy?.path).toBe("/api/lighthouse/v1/status");
    expect(policy?.limitedBody).toMatchObject({
      ok: false,
      code: "LIGHTHOUSE_RATE_LIMITED",
    });
  });

  it("matches the OpenAPI 3.1.0 freeze-mode specification and on-disk v1 JSON schema ref", () => {
    const openapiPath = resolve(process.cwd(), "docs/lighthouse-api/openapi.v1.json");
    const spec = JSON.parse(readFileSync(openapiPath, "utf8")) as {
      openapi: string;
      paths: Record<string, { get?: { responses?: Record<string, unknown> } }>;
      components: {
        schemas: {
          LighthouseFreezeStatusEnvelope: {
            properties: {
              contract: { $ref: string };
            };
          };
          MedGemmaQuarantineError: {
            properties: {
              httpStatus: { const: number };
              code: { const: string };
            };
          };
        };
      };
    };

    expect(spec.openapi).toBe("3.1.0");
    expect(spec.paths["/api/lighthouse/v1/status"]?.get?.responses).toHaveProperty("503");
    expect(spec.paths["/api/lighthouse/v1/status"]?.get?.responses).toHaveProperty("429");

    const refPath = spec.components.schemas.LighthouseFreezeStatusEnvelope.properties.contract.$ref;
    expect(existsSync(resolve(dirname(openapiPath), refPath))).toBe(true);
    expect(spec.components.schemas.MedGemmaQuarantineError.properties.httpStatus.const).toBe(409);
    expect(spec.components.schemas.MedGemmaQuarantineError.properties.code.const).toBe(
      "MEDGEMMA_QUARANTINED",
    );
  });
});
