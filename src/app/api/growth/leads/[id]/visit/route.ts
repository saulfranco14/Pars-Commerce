import { NextResponse } from "next/server";

import { readJson } from "@/lib/readJson";
import { requireGrowthMember } from "@/app/api/growth/_lib";

import { serviceErrorToResponse } from "@/features/qr/services/serviceErrorToResponse";
import { showVisitStore } from "@/features/growth/services/visitService";

/** «Enseñar» in a visit: saves name, giro and WhatsApp and returns the page the owner scans. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireGrowthMember();
  if ("error" in gate) return gate.error;
  const { id } = await params;
  const result = await showVisitStore(gate.db, gate.actor, id, await readJson(request));
  if (!result.ok) return serviceErrorToResponse(result.error);
  return NextResponse.json(result.data);
}
