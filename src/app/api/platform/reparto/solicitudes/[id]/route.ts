import { requirePlatformAdmin } from "@/app/api/platform/_lib";
import { createAdminClient } from "@/lib/supabase/admin";

import { setApplicationStatus } from "@/features/domicilio/services/courierAdminService";
import { badRequest, readJson, reply } from "@/features/domicilio/services/deliveryRoutes";

import type { ApplicationStatus } from "@/features/domicilio/interfaces/courierAdmin";

/** Moves someone on the waiting list: contacted, approved or not for now. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requirePlatformAdmin();
  if ("error" in gate) return gate.error;
  const { id } = await params;
  const body = await readJson<{ status: ApplicationStatus }>(request);
  if (!body?.status) return badRequest("Elige un estado.");
  return reply(await setApplicationStatus(createAdminClient(), id, body.status));
}
