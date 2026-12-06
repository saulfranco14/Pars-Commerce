import { requirePlatformAdmin } from "@/app/api/platform/_lib";
import { createAdminClient } from "@/lib/supabase/admin";

import { createCourier, getCouriersBoard } from "@/features/domicilio/services/courierAdminService";
import { badRequest, readJson, reply } from "@/features/domicilio/services/deliveryRoutes";

import type { NewCourierInput } from "@/features/domicilio/interfaces/courierAdmin";

export async function GET() {
  const gate = await requirePlatformAdmin();
  if ("error" in gate) return gate.error;
  return reply(await getCouriersBoard(createAdminClient()));
}

export async function POST(request: Request) {
  const gate = await requirePlatformAdmin();
  if ("error" in gate) return gate.error;
  const body = await readJson<NewCourierInput>(request);
  if (!body?.name || !body.phone) return badRequest("Escribe nombre y teléfono.");
  return reply(await createCourier(createAdminClient(), body), 201);
}
