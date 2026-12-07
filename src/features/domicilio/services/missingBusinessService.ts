import "server-only";

import { ValidationError } from "yup";

import { deliveryError } from "@/features/domicilio/services/deliveryDb";
import { missingBusinessSchema } from "@/features/domicilio/validations/neighborSchemas";
import { cellOf } from "@/lib/geo/hex";
import { normalizeMexicanPhone } from "@/lib/phone";

import type { DeliveryDb } from "@/features/domicilio/services/deliveryDb";
import type { MissingBusinessInput } from "@/features/domicilio/interfaces/neighborhood";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";

const inMexico = (lat: unknown, lng: unknown): lat is number =>
  typeof lat === "number" && typeof lng === "number" && lat >= 14 && lat <= 33 && lng >= -119 && lng <= -86;

/** «¿Falta tu negocio?»: only the team sees it, and only to go and register it. */
export async function askForBusiness(db: DeliveryDb, input: MissingBusinessInput): Promise<ServiceResult<null>> {
  let values;
  try {
    values = await missingBusinessSchema.validate(input, { stripUnknown: true });
  } catch (error) {
    const message = error instanceof ValidationError ? error.message : "Revisa los datos.";
    return { ok: false, error: { code: "validation", message } };
  }
  const point = inMexico(input.lat, input.lng) ? { lat: input.lat as number, lng: input.lng as number } : null;
  const { error } = await db.from("delivery_business_requests").insert({
    business_name: values.name.trim().replace(/\s+/g, " "),
    giro: values.giro,
    place_text: values.placeText.trim(),
    phone_e164: values.phone ? normalizeMexicanPhone(values.phone) : null,
    lat: point?.lat ?? null,
    lng: point?.lng ?? null,
    cell: point ? cellOf(point) : null,
  });
  if (error) return deliveryError(error);
  return { ok: true, data: null };
}
