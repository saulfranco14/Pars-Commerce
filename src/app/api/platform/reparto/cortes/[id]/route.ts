import { NextResponse } from "next/server";

import { requirePlatformAdmin } from "@/app/api/platform/_lib";
import { createAdminClient } from "@/lib/supabase/admin";

import { reviewShift } from "@/features/domicilio/services/cutsService";
import { serviceErrorToResponse } from "@/features/qr/services/serviceErrorToResponse";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requirePlatformAdmin();
  if ("error" in gate) return gate.error;
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { note?: string | null } | null;
  const result = await reviewShift(createAdminClient(), gate.user.id, id, body?.note ?? null);
  if (!result.ok) return serviceErrorToResponse(result.error);
  return NextResponse.json(result.data);
}
