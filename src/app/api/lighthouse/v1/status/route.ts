import { NextResponse } from "next/server";

import {
  buildFailClosedLighthouseResponse,
  evaluateExternalFreezeGate,
} from "@/lib/lighthouse/fail-closed-enforcer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(): Promise<NextResponse> {
  const freezeGate = evaluateExternalFreezeGate();
  const contract = buildFailClosedLighthouseResponse();

  return NextResponse.json(
    {
      ok: false,
      freezeGate,
      contract,
    },
    {
      status: freezeGate.httpStatus,
      headers: {
        "Cache-Control": "no-store",
        "X-Lighthouse-Freeze-Hold": "true",
      },
    },
  );
}
