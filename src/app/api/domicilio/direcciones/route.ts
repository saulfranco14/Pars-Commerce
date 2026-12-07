import { createAdminClient } from "@/lib/supabase/admin";

import { deleteAddress, saveAddress } from "@/features/domicilio/services/customerService";
import { badRequest, deviceOwner, readJson, reply } from "@/features/domicilio/services/deliveryRoutes";

import type { AddressInput } from "@/features/domicilio/interfaces/checkout";

export async function POST(request: Request) {
  const owner = deviceOwner(request);
  if (typeof owner !== "string") return owner;
  const body = await readJson<AddressInput>(request);
  if (!body) return badRequest("Revisa la dirección.");
  return reply(await saveAddress(createAdminClient(), owner, body), 201);
}

export async function DELETE(request: Request) {
  const owner = deviceOwner(request);
  if (typeof owner !== "string") return owner;
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return badRequest("Elige una dirección.");
  return reply(await deleteAddress(createAdminClient(), owner, id));
}
