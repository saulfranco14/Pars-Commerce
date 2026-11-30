import { NextResponse } from "next/server";

import { readJson } from "@/lib/readJson";
import { requireGrowthMember } from "@/app/api/growth/_lib";

import { serviceErrorToResponse } from "@/features/qr/services/serviceErrorToResponse";
import { openTestProspect } from "@/features/growth/services/testProspectService";

/** «Prueba de prospecto»: a fresh made-up business of the chosen giro and the link to its page. */
export async function POST(request: Request) {
  const gate = await requireGrowthMember({ manage: true });
  if ("error" in gate) return gate.error;
  const body = await readJson<{ giro?: unknown }>(request);
  try {
    const result = await openTestProspect(gate.db, gate.actor, body?.giro);
    if (!result.ok) return serviceErrorToResponse(result.error);
    return NextResponse.json(result.data);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "No pudimos abrir la prueba.",
      },
      { status: 500 },
    );
  }
}
