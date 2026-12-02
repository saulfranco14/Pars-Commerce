import { NextResponse } from "next/server";

import { readJson } from "@/lib/readJson";
import { requireGrowthMember } from "@/app/api/growth/_lib";

import { serviceErrorToResponse } from "@/features/qr/services/serviceErrorToResponse";
import { recordVisitResult } from "@/features/growth/services/visitService";

/** «¿Cómo te fue?» at the end of a visit. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireGrowthMember();
  if ("error" in gate) return gate.error;
  const { id } = await params;
  const body = await readJson<{ result?: unknown }>(request);
  const result = await recordVisitResult(gate.db, gate.actor, id, body?.result);
  if (!result.ok) return serviceErrorToResponse(result.error);
  return NextResponse.json(result.data);
}
