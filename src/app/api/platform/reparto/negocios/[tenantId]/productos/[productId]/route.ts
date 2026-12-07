import { NextResponse } from "next/server";

import { requirePlatformAdmin } from "@/app/api/platform/_lib";
import { createAdminClient } from "@/lib/supabase/admin";

import { deliveryDb } from "@/features/domicilio/services/deliveryDb";
import { saveBusinessProduct } from "@/features/domicilio/services/businessProductService";
import { serviceErrorToResponse } from "@/features/qr/services/serviceErrorToResponse";

import type { BusinessProductValues } from "@/features/domicilio/interfaces/business";

export async function PATCH(request: Request, { params }: { params: Promise<{ tenantId: string; productId: string }> }) {
  const gate = await requirePlatformAdmin();
  if ("error" in gate) return gate.error;
  const { tenantId, productId } = await params;
  const body = (await request.json().catch(() => null)) as (BusinessProductValues & { imageUrl?: string | null }) | null;
  if (!body?.sale) return NextResponse.json({ error: "Revisa el producto." }, { status: 400 });
  const result = await saveBusinessProduct(deliveryDb(createAdminClient()), tenantId, productId, body);
  if (!result.ok) return serviceErrorToResponse(result.error);
  return NextResponse.json(result.data);
}
