import { createAdminClient } from "@/lib/supabase/admin";

import { badRequest, deliveryOff, readJson, reply } from "@/features/domicilio/services/deliveryRoutes";
import { actOnSupply, getSupply } from "@/features/domicilio/services/supplyService";

import type { SupplyAction } from "@/features/domicilio/interfaces/supply";

interface Params {
  params: Promise<{ token: string }>;
}

const ACTIONS: SupplyAction[] = ["tengo", "no_hay", "listo", "recibi", "no_recibi"];

export async function GET(_request: Request, { params }: Params) {
  const off = deliveryOff();
  if (off) return off;
  const { token } = await params;
  return reply(await getSupply(createAdminClient(), token));
}

export async function POST(request: Request, { params }: Params) {
  const off = deliveryOff();
  if (off) return off;
  const { token } = await params;
  const body = await readJson<{ action: SupplyAction }>(request);
  if (!body || !ACTIONS.includes(body.action)) return badRequest("Elige qué hacer.");
  return reply(await actOnSupply(createAdminClient(), token, body.action));
}
