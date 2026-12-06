import { createAdminClient } from "@/lib/supabase/admin";

import { applicationZones, applyAsCourier } from "@/features/domicilio/services/courierApplicationService";
import { badRequest, deliveryOff, readJson, reply } from "@/features/domicilio/services/deliveryRoutes";

import type { CourierApplicationValues } from "@/features/domicilio/interfaces/courierAdmin";

export async function GET() {
  const off = deliveryOff();
  if (off) return off;
  return reply({ ok: true, data: await applicationZones(createAdminClient()) });
}

export async function POST(request: Request) {
  const off = deliveryOff();
  if (off) return off;
  const body = await readJson<CourierApplicationValues>(request);
  if (!body) return badRequest("Revisa tus datos.");
  return reply(await applyAsCourier(createAdminClient(), body), 201);
}
