import { createAdminClient } from "@/lib/supabase/admin";

import { badRequest, deliveryOff, readJson, reply } from "@/features/domicilio/services/deliveryRoutes";
import { answerPrice, cancelByNeighbor, getTracking, rateRequest } from "@/features/domicilio/services/trackingService";

import type { CancelInput, RatingInput } from "@/features/domicilio/interfaces/tracking";

interface Params {
  params: Promise<{ token: string }>;
}

/** The 64-hex token is the neighbor's key to their request: whoever has the link follows it. */
export async function GET(_request: Request, { params }: Params) {
  const off = deliveryOff();
  if (off) return off;
  const { token } = await params;
  return reply(await getTracking(createAdminClient(), token));
}

type Body = ({ action: "precio"; itemId: string; accepts: boolean }) | ({ action: "cancelar" } & CancelInput) | ({ action: "calificar" } & RatingInput);

export async function POST(request: Request, { params }: Params) {
  const off = deliveryOff();
  if (off) return off;
  const { token } = await params;
  const body = await readJson<Body>(request);
  const admin = createAdminClient();
  if (body?.action === "precio" && body.itemId) return reply(await answerPrice(admin, token, body.itemId, Boolean(body.accepts)));
  if (body?.action === "cancelar") return reply(await cancelByNeighbor(admin, token, { reason: body.reason, note: body.note ?? null, keepBought: body.keepBought !== false }));
  if (body?.action === "calificar") return reply(await rateRequest(admin, token, { courier: body.courier ?? null, businesses: body.businesses ?? {} }));
  return badRequest("Elige qué hacer.");
}
