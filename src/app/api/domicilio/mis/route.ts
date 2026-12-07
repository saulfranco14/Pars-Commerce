import { createAdminClient } from "@/lib/supabase/admin";

import { activeRequestToken } from "@/features/domicilio/services/checkoutService";
import { favoriteIds, findCustomer, toggleFavorite } from "@/features/domicilio/services/customerService";
import { badRequest, deviceOwner, readJson, reply } from "@/features/domicilio/services/deliveryRoutes";
import { deleteSaved, listSaved, repeatSaved, saveFromRequest } from "@/features/domicilio/services/savedListService";

/** «Mis negocios», «Lo de siempre» and the request still on its way, for this device. */
export async function GET(request: Request) {
  const owner = deviceOwner(request);
  if (typeof owner !== "string") return owner;
  const admin = createAdminClient();
  const customer = await findCustomer(admin, owner);
  const [favorites, lists, activeToken] = await Promise.all([favoriteIds(admin, owner), listSaved(admin, owner), customer ? activeRequestToken(admin, customer.id) : null]);
  return reply({ ok: true, data: { favorites, lists, activeToken } });
}

type Body = { favorite: string } | { repeat: string } | { save: string };

export async function POST(request: Request) {
  const owner = deviceOwner(request);
  if (typeof owner !== "string") return owner;
  const body = await readJson<Body>(request);
  const admin = createAdminClient();
  if (body && "favorite" in body) return reply(await toggleFavorite(admin, owner, body.favorite));
  if (body && "repeat" in body) return reply(await repeatSaved(admin, owner, body.repeat));
  if (body && "save" in body) return reply(await saveFromRequest(admin, owner, body.save), 201);
  return badRequest("Elige qué hacer.");
}

export async function DELETE(request: Request) {
  const owner = deviceOwner(request);
  if (typeof owner !== "string") return owner;
  const id = new URL(request.url).searchParams.get("lista");
  if (!id) return badRequest("Elige una lista.");
  return reply(await deleteSaved(createAdminClient(), owner, id));
}
