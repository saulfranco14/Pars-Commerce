import { requirePlatformAdmin } from "@/app/api/platform/_lib";
import { createAdminClient } from "@/lib/supabase/admin";

import { giveSealRoll } from "@/features/domicilio/services/courierAdminService";
import { badRequest, readJson, reply } from "@/features/domicilio/services/deliveryRoutes";

import type { SealRollInput } from "@/features/domicilio/interfaces/courierAdmin";

export async function POST(request: Request, { params }: { params: Promise<{ userId: string }> }) {
  const gate = await requirePlatformAdmin();
  if ("error" in gate) return gate.error;
  const { userId } = await params;
  const body = await readJson<SealRollInput>(request);
  if (!body) return badRequest("Escribe la letra y los números del rollo.");
  return reply(await giveSealRoll(createAdminClient(), gate.user.id, userId, body), 201);
}
