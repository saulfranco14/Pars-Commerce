import { NextResponse } from "next/server";

import { requirePlatformAdmin } from "@/app/api/platform/_lib";
import { createAdminClient } from "@/lib/supabase/admin";

import { deliveryDb } from "@/features/domicilio/services/deliveryDb";
import { listBusinessProducts, saveBusinessProduct } from "@/features/domicilio/services/businessProductService";
import { serviceErrorToResponse } from "@/features/qr/services/serviceErrorToResponse";

import type { BusinessProductValues } from "@/features/domicilio/interfaces/business";

type Params = { params: Promise<{ tenantId: string }> };

export async function GET(_request: Request, { params }: Params) {
  const gate = await requirePlatformAdmin();
  if ("error" in gate) return gate.error;
  const { tenantId } = await params;
  const result = await listBusinessProducts(deliveryDb(createAdminClient()), tenantId);
  if (!result.ok) return serviceErrorToResponse(result.error);
  return NextResponse.json(result.data);
}

export async function POST(request: Request, { params }: Params) {
  const gate = await requirePlatformAdmin();
  if ("error" in gate) return gate.error;
  const { tenantId } = await params;
  const body = (await request.json().catch(() => null)) as (BusinessProductValues & { imageUrl?: string | null }) | null;
  if (!body?.sale) return NextResponse.json({ error: "Revisa el producto." }, { status: 400 });
  const result = await saveBusinessProduct(deliveryDb(createAdminClient()), tenantId, null, body);
  if (!result.ok) return serviceErrorToResponse(result.error);
  return NextResponse.json(result.data, { status: 201 });
}
