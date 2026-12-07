import { requirePlatformAdmin } from "@/app/api/platform/_lib";
import { createAdminClient } from "@/lib/supabase/admin";

import { setCourierStatus } from "@/features/domicilio/services/courierAdminService";
import { badRequest, readJson, reply } from "@/features/domicilio/services/deliveryRoutes";

import type { CourierRow } from "@/features/domicilio/interfaces/courierAdmin";

export async function PATCH(request: Request, { params }: { params: Promise<{ userId: string }> }) {
  const gate = await requirePlatformAdmin();
  if ("error" in gate) return gate.error;
  const { userId } = await params;
  const body = await readJson<{ status: CourierRow["status"] }>(request);
  if (!body?.status) return badRequest("Elige un estado.");
  return reply(await setCourierStatus(createAdminClient(), userId, body.status));
}
