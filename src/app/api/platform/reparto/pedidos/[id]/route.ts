import { requirePlatformAdmin } from "@/app/api/platform/_lib";
import { createAdminClient } from "@/lib/supabase/admin";

import { badRequest, readJson, reply } from "@/features/domicilio/services/deliveryRoutes";
import { actOnRequest, suggestCouriers } from "@/features/domicilio/services/dispatchService";

import type { DispatchAction } from "@/features/domicilio/interfaces/courierAdmin";

interface Params {
  params: Promise<{ id: string }>;
}

/** Who can take this request, best first, and why the rest cannot. */
export async function GET(_request: Request, { params }: Params) {
  const gate = await requirePlatformAdmin();
  if ("error" in gate) return gate.error;
  const { id } = await params;
  return reply(await suggestCouriers(createAdminClient(), id));
}

export async function POST(request: Request, { params }: Params) {
  const gate = await requirePlatformAdmin();
  if ("error" in gate) return gate.error;
  const { id } = await params;
  const body = await readJson<DispatchAction>(request);
  if (!body?.action) return badRequest("Elige qué hacer.");
  return reply(await actOnRequest(createAdminClient(), gate.user.id, id, body));
}
