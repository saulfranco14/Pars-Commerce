import { createAdminClient } from "@/lib/supabase/admin";

import { getCourierHome, resumeCourier, startShift } from "@/features/domicilio/services/courierService";
import { badRequest, formFile, formText, reply, signedInUser } from "@/features/domicilio/services/deliveryRoutes";

export async function GET() {
  const user = await signedInUser();
  if (!("id" in user)) return user;
  return reply(await getCourierHome(createAdminClient(), user.id));
}

/** Opens the shift: zone, cash float and a selfie, sent as multipart. */
export async function POST(request: Request) {
  const user = await signedInUser();
  if (!("id" in user)) return user;
  const form = await request.formData().catch(() => null);
  if (!form) return badRequest("Toma tu foto y escribe tu fondo.");
  const float = Number(formText(form, "float"));
  const zoneId = formText(form, "zoneId");
  if (!zoneId || !Number.isFinite(float)) return badRequest("Toma tu foto y escribe tu fondo.");
  return reply(await startShift(createAdminClient(), user.id, { zoneId, float, selfie: formFile(form, "selfie") }), 201);
}

export async function PATCH() {
  const user = await signedInUser();
  if (!("id" in user)) return user;
  return reply(await resumeCourier(createAdminClient(), user.id));
}
