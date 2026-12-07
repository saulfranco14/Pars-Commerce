import { NextResponse } from "next/server";

import { requirePlatformAdmin } from "@/app/api/platform/_lib";
import { createAdminClient } from "@/lib/supabase/admin";

import { deliveryDb } from "@/features/domicilio/services/deliveryDb";
import { listBusinesses, startBusiness } from "@/features/domicilio/services/businessService";
import { serviceErrorToResponse } from "@/features/qr/services/serviceErrorToResponse";

import type { NewBusinessInput } from "@/features/domicilio/interfaces/business";

export async function GET() {
  const gate = await requirePlatformAdmin();
  if ("error" in gate) return gate.error;
  const result = await listBusinesses(deliveryDb(createAdminClient()));
  if (!result.ok) return serviceErrorToResponse(result.error);
  return NextResponse.json(result.data);
}

export async function POST(request: Request) {
  const gate = await requirePlatformAdmin();
  if ("error" in gate) return gate.error;
  const body = (await request.json().catch(() => null)) as (NewBusinessInput & { provisioningKey?: string }) | null;
  if (!body) return NextResponse.json({ error: "Revisa los datos." }, { status: 400 });
  const result = await startBusiness(deliveryDb(createAdminClient()), gate.user.id, body);
  if (!result.ok) return serviceErrorToResponse(result.error);
  return NextResponse.json(result.data, { status: 201 });
}
