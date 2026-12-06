import { createAdminClient } from "@/lib/supabase/admin";

import { courierAct, nobodyHome, payStop, sealStop, stopWithoutSeal } from "@/features/domicilio/services/courierService";
import { badRequest, formFile, formText, readJson, reply, signedInUser } from "@/features/domicilio/services/deliveryRoutes";

import type { BoughtItemInput } from "@/features/domicilio/interfaces/courier";

interface Params {
  params: Promise<{ id: string }>;
}

type JsonAction = Parameters<typeof courierAct>[3];

/** JSON for plain actions; multipart when a photo goes along (seal, no seal, ticket, closed door). */
export async function POST(request: Request, { params }: Params) {
  const user = await signedInUser();
  if (!("id" in user)) return user;
  const { id } = await params;
  const admin = createAdminClient();

  if (!request.headers.get("content-type")?.includes("multipart/form-data")) {
    const body = await readJson<JsonAction>(request);
    if (!body?.action) return badRequest("Elige qué hacer.");
    return reply(await courierAct(admin, user.id, id, body));
  }

  const form = await request.formData().catch(() => null);
  if (!form) return badRequest("Vuelve a intentarlo.");
  const action = formText(form, "action");
  const stopId = formText(form, "stopId");
  const photo = formFile(form, "photo");

  if (action === "sello") {
    return reply(await sealStop(admin, user.id, { stopId, folio: formText(form, "folio").toUpperCase(), lat: Number(formText(form, "lat")), lng: Number(formText(form, "lng")), photo }));
  }
  if (action === "sin_sello") return reply(await stopWithoutSeal(admin, user.id, { stopId, photo }));
  if (action === "nadie_abre") return reply(await nobodyHome(admin, user.id, { requestId: id, note: formText(form, "note") || null, photo }));
  if (action === "pagar") {
    const items = parseItems(formText(form, "items"));
    if (!items) return badRequest("Marca qué compraste.");
    return reply(await payStop(admin, user.id, { stopId, items, ticket: formFile(form, "ticket") }));
  }
  return badRequest("Elige qué hacer.");
}

function parseItems(raw: string): BoughtItemInput[] | null {
  try {
    const items = JSON.parse(raw) as BoughtItemInput[];
    return Array.isArray(items) && items.length > 0 ? items : null;
  } catch {
    return null;
  }
}
