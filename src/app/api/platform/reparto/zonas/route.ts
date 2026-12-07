import { NextResponse } from "next/server";

import { requirePlatformAdmin } from "@/app/api/platform/_lib";
import { createAdminClient } from "@/lib/supabase/admin";

import { deliveryDb } from "@/features/domicilio/services/deliveryDb";
import { zoneAtPoint } from "@/features/domicilio/services/businessService";
import { addZone } from "@/features/domicilio/services/zoneService";
import { serviceErrorToResponse } from "@/features/qr/services/serviceErrorToResponse";

/** The delivery zone that covers a point, or null. */
export async function GET(request: Request) {
  const gate = await requirePlatformAdmin();
  if ("error" in gate) return gate.error;
  const params = new URL(request.url).searchParams;
  const result = await zoneAtPoint(deliveryDb(createAdminClient()), { lat: Number(params.get("lat")), lng: Number(params.get("lng")) });
  if (!result.ok) return serviceErrorToResponse(result.error);
  return NextResponse.json(result.data);
}

/** «Crear zona»: the centre and the six hexagons around it. */
export async function POST(request: Request) {
  const gate = await requirePlatformAdmin();
  if ("error" in gate) return gate.error;
  const body: unknown = await request.json().catch(() => null);
  const result = await addZone(deliveryDb(createAdminClient()), body);
  if (!result.ok) return serviceErrorToResponse(result.error);
  return NextResponse.json(result.data, { status: 201 });
}
