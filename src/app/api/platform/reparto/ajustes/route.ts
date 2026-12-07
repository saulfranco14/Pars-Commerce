import { NextResponse } from "next/server";

import { requirePlatformAdmin } from "@/app/api/platform/_lib";
import { createAdminClient } from "@/lib/supabase/admin";

import { listZoneSettings } from "@/features/domicilio/services/zoneSettingsService";
import { serviceErrorToResponse } from "@/features/qr/services/serviceErrorToResponse";

export async function GET() {
  const gate = await requirePlatformAdmin();
  if ("error" in gate) return gate.error;
  const result = await listZoneSettings(createAdminClient());
  if (!result.ok) return serviceErrorToResponse(result.error);
  return NextResponse.json(result.data);
}
