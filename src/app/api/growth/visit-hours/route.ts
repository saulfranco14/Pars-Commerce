import { NextResponse } from "next/server";

import { readJson } from "@/lib/readJson";
import { requireGrowthMember } from "@/app/api/growth/_lib";

import { serviceErrorToResponse } from "@/features/qr/services/serviceErrorToResponse";
import { loadVisitHours, saveVisitHours } from "@/features/growth/services/visitHoursService";

import type { VisitHoursInput } from "@/features/growth/interfaces/visitHours";

export async function GET() {
  const gate = await requireGrowthMember();
  if ("error" in gate) return gate.error;
  const result = await loadVisitHours(gate.db, gate.actor);
  if (!result.ok) return serviceErrorToResponse(result.error);
  return NextResponse.json(result.data);
}

/** Each person saves their own hours; the municipios are the team's and only a coordinator changes them. */
export async function PUT(request: Request) {
  const gate = await requireGrowthMember();
  if ("error" in gate) return gate.error;
  const body = await readJson<VisitHoursInput>(request);
  if (!body) return NextResponse.json({ error: "Cuerpo inválido" }, { status: 400 });
  const result = await saveVisitHours(gate.db, gate.actor, body);
  if (!result.ok) return serviceErrorToResponse(result.error);
  return NextResponse.json(result.data);
}
