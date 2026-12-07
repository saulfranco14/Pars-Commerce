import { after } from "next/server";

import { createAdminClient } from "@/lib/supabase/admin";

import { getCheckout, placeCheckout } from "@/features/domicilio/services/checkoutService";
import { alertNewRequest } from "@/features/domicilio/services/deliveryAlerts";
import { badRequest, deviceOwner, readJson, reply } from "@/features/domicilio/services/deliveryRoutes";

import type { CheckoutInput } from "@/features/domicilio/interfaces/checkout";

export async function GET(request: Request) {
  const owner = deviceOwner(request);
  if (typeof owner !== "string") return owner;
  return reply(await getCheckout(createAdminClient(), owner));
}

export async function POST(request: Request) {
  const owner = deviceOwner(request);
  if (typeof owner !== "string") return owner;
  const body = await readJson<CheckoutInput>(request);
  if (!body?.idempotencyKey || !body.contactName || !body.contactPhone) return badRequest("Completa tus datos.");
  const admin = createAdminClient();
  const placed = await placeCheckout(admin, owner, body);
  if (placed.ok && !placed.data.repeated) after(() => alertNewRequest(admin, placed.data.token));
  return reply(placed, 201);
}
