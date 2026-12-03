import { NextResponse } from "next/server";

import { requireGrowthMember } from "@/app/api/growth/_lib";

import { serviceErrorToResponse } from "@/features/qr/services/serviceErrorToResponse";
import { parsePoint } from "@/features/growth/helpers/geoPoint";
import { searchLeads } from "@/features/growth/services/leadSearchService";

/** Search over every prospect this person may open; without text, the ones around them. */
export async function GET(request: Request) {
  const gate = await requireGrowthMember();
  if ("error" in gate) return gate.error;
  const params = new URL(request.url).searchParams;
  const contacted = params.get("contactados");
  const result = await searchLeads(gate.db, gate.actor, {
    q: params.get("q") ?? "",
    point: parsePoint(Number(params.get("lat") ?? NaN), Number(params.get("lng") ?? NaN)),
    contacted: contacted === "si" ? true : contacted === "no" ? false : null,
  });
  if (!result.ok) return serviceErrorToResponse(result.error);
  return NextResponse.json(result.data);
}
