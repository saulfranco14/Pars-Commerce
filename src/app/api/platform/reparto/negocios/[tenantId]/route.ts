import { NextResponse } from "next/server";

import { requirePlatformAdmin } from "@/app/api/platform/_lib";
import { createAdminClient } from "@/lib/supabase/admin";

import { deliveryDb } from "@/features/domicilio/services/deliveryDb";
import { getBusiness, saveBusinessHow } from "@/features/domicilio/services/businessService";
import { serviceErrorToResponse } from "@/features/qr/services/serviceErrorToResponse";

import type { BusinessHowInput } from "@/features/domicilio/interfaces/business";

type Params = { params: Promise<{ tenantId: string }> };

export async function GET(_request: Request, { params }: Params) {
  const gate = await requirePlatformAdmin();
  if ("error" in gate) return gate.error;
  const { tenantId } = await params;
  const result = await getBusiness(deliveryDb(createAdminClient()), tenantId);
  if (!result.ok) return serviceErrorToResponse(result.error);
  return NextResponse.json(result.data);
}

/** How it receives requests, how it is paid and when it opens. */
export async function PATCH(request: Request, { params }: Params) {
  const gate = await requirePlatformAdmin();
  if ("error" in gate) return gate.error;
  const { tenantId } = await params;
  const body = (await request.json().catch(() => null)) as BusinessHowInput | null;
  if (!body) return NextResponse.json({ error: "Revisa los datos." }, { status: 400 });
  const db = deliveryDb(createAdminClient());
  const saved = await saveBusinessHow(db, tenantId, body);
  if (!saved.ok) return serviceErrorToResponse(saved.error);
  const result = await getBusiness(db, tenantId);
  if (!result.ok) return serviceErrorToResponse(result.error);
  return NextResponse.json(result.data);
}
