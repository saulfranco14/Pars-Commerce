import { createAdminClient } from "@/lib/supabase/admin";

import { findCustomer, forgetCustomer, saveProfile, toProfile } from "@/features/domicilio/services/customerService";
import { badRequest, deviceOwner, readJson, reply } from "@/features/domicilio/services/deliveryRoutes";

import type { NeighborProfile } from "@/features/domicilio/interfaces/checkout";

export async function GET(request: Request) {
  const owner = deviceOwner(request);
  if (typeof owner !== "string") return owner;
  return reply({ ok: true, data: toProfile(await findCustomer(createAdminClient(), owner)) });
}

export async function PUT(request: Request) {
  const owner = deviceOwner(request);
  if (typeof owner !== "string") return owner;
  const body = await readJson<NeighborProfile>(request);
  if (!body) return badRequest("Revisa tus datos.");
  return reply(await saveProfile(createAdminClient(), owner, body));
}

export async function DELETE(request: Request) {
  const owner = deviceOwner(request);
  if (typeof owner !== "string") return owner;
  return reply(await forgetCustomer(createAdminClient(), owner));
}
