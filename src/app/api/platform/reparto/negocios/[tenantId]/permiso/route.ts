import { NextResponse } from "next/server";

import { requirePlatformAdmin } from "@/app/api/platform/_lib";
import { createAdminClient } from "@/lib/supabase/admin";

import { deliveryDb } from "@/features/domicilio/services/deliveryDb";
import { signPermission } from "@/features/domicilio/services/businessPermissionService";
import { serviceErrorToResponse } from "@/features/qr/services/serviceErrorToResponse";

import type { PermissionInput } from "@/features/domicilio/interfaces/business";

/** The owner's signature publishes the business. */
export async function POST(request: Request, { params }: { params: Promise<{ tenantId: string }> }) {
  const gate = await requirePlatformAdmin();
  if ("error" in gate) return gate.error;
  const { tenantId } = await params;
  const body = (await request.json().catch(() => null)) as PermissionInput | null;
  if (!body) return NextResponse.json({ error: "Pide que firme en el recuadro." }, { status: 400 });
  const result = await signPermission(deliveryDb(createAdminClient()), gate.user.id, tenantId, body);
  if (!result.ok) return serviceErrorToResponse(result.error);
  return NextResponse.json(result.data);
}
