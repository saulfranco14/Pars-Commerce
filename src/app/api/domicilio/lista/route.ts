import { createAdminClient } from "@/lib/supabase/admin";

import { badRequest, deviceOwner, readJson, reply } from "@/features/domicilio/services/deliveryRoutes";
import { addToList, getList, removeFromList, setListQuantity } from "@/features/domicilio/services/listService";

import type { ListLineInput } from "@/features/domicilio/interfaces/list";

export async function GET(request: Request) {
  const owner = deviceOwner(request);
  if (typeof owner !== "string") return owner;
  return reply(await getList(createAdminClient(), owner));
}

export async function POST(request: Request) {
  const owner = deviceOwner(request);
  if (typeof owner !== "string") return owner;
  const body = await readJson<ListLineInput>(request);
  if (!body?.tenantId || !body.productId) return badRequest("Elige un producto.");
  return reply(await addToList(createAdminClient(), owner, body));
}

export async function PATCH(request: Request) {
  const owner = deviceOwner(request);
  if (typeof owner !== "string") return owner;
  const body = await readJson<{ itemId?: string; quantity?: number }>(request);
  if (!body?.itemId || typeof body.quantity !== "number") return badRequest("Elige un producto.");
  return reply(await setListQuantity(createAdminClient(), owner, body.itemId, body.quantity));
}

export async function DELETE(request: Request) {
  const owner = deviceOwner(request);
  if (typeof owner !== "string") return owner;
  const itemId = new URL(request.url).searchParams.get("item");
  if (!itemId) return badRequest("Elige un producto.");
  return reply(await removeFromList(createAdminClient(), owner, itemId));
}
