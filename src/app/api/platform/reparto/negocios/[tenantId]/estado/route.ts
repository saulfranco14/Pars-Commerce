import { NextResponse } from "next/server";

import { requirePlatformAdmin } from "@/app/api/platform/_lib";
import { createAdminClient } from "@/lib/supabase/admin";

import { deliveryDb } from "@/features/domicilio/services/deliveryDb";
import { getBusiness, setBusinessStatus } from "@/features/domicilio/services/businessService";
import { serviceErrorToResponse } from "@/features/qr/services/serviceErrorToResponse";

const STATUSES = ["publicado", "pausado", "baja"] as const;

export async function POST(request: Request, { params }: { params: Promise<{ tenantId: string }> }) {
  const gate = await requirePlatformAdmin();
  if ("error" in gate) return gate.error;
  const { tenantId } = await params;
  const body = (await request.json().catch(() => null)) as { status?: string } | null;
  const status = STATUSES.find((item) => item === body?.status);
  if (!status) return NextResponse.json({ error: "Elige un estado válido." }, { status: 400 });
  const db = deliveryDb(createAdminClient());
  const saved = await setBusinessStatus(db, tenantId, status);
  if (!saved.ok) return serviceErrorToResponse(saved.error);
  const result = await getBusiness(db, tenantId);
  if (!result.ok) return serviceErrorToResponse(result.error);
  return NextResponse.json(result.data);
}
