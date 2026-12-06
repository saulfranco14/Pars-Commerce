import { createAdminClient } from "@/lib/supabase/admin";

import { endShift } from "@/features/domicilio/services/courierService";
import { badRequest, readJson, reply, signedInUser } from "@/features/domicilio/services/deliveryRoutes";

export async function POST(request: Request) {
  const user = await signedInUser();
  if (!("id" in user)) return user;
  const body = await readJson<{ handedIn: number; reason?: string | null }>(request);
  if (!body || !Number.isFinite(body.handedIn)) return badRequest("Escribe cuánto entregas.");
  return reply(await endShift(createAdminClient(), user.id, { handedIn: body.handedIn, reason: body.reason?.trim() || null }));
}
