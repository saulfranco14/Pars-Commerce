import { NextResponse } from "next/server";

import { requirePlatformAdmin } from "@/app/api/platform/_lib";
import { createAdminClient } from "@/lib/supabase/admin";

import { saveZoneSettings } from "@/features/domicilio/services/zoneSettingsService";
import { serviceErrorToResponse } from "@/features/qr/services/serviceErrorToResponse";

import type { ZoneSettingsInput } from "@/features/domicilio/interfaces/payments";

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requirePlatformAdmin();
  if ("error" in gate) return gate.error;
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as ZoneSettingsInput | null;
  if (!body) return NextResponse.json({ error: "Revisa los datos." }, { status: 400 });
  const result = await saveZoneSettings(createAdminClient(), id, body);
  if (!result.ok) return serviceErrorToResponse(result.error);
  return NextResponse.json(result.data);
}
