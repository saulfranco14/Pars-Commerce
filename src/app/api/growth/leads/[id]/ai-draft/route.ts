import { NextResponse } from "next/server";

import { readJson } from "@/lib/readJson";
import { requireGrowthMember } from "@/app/api/growth/_lib";

import { serviceErrorToResponse } from "@/features/qr/services/serviceErrorToResponse";
import { parsePage } from "@/features/growth/helpers/paraPages";
import { buildAiFollowUp } from "@/features/growth/services/aiDraftService";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const gate = await requireGrowthMember();
  if ("error" in gate) return gate.error;
  const body = await readJson<{ page?: unknown }>(request);
  const result = await buildAiFollowUp(gate.db, gate.actor, (await params).id, parsePage(body?.page));
  if (!result.ok) return serviceErrorToResponse(result.error);
  return NextResponse.json(result.data);
}
