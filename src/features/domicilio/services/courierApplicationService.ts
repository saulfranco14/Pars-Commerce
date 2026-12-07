import "server-only";

import { createHash, randomBytes } from "crypto";

import { COURIER_SHIFTS } from "@/features/domicilio/constants/delivery";
import { deliveryDb, deliveryError } from "@/features/domicilio/services/deliveryDb";
import { courierApplicationSchema } from "@/features/domicilio/validations/checkoutSchemas";
import { normalizeMexicanPhone } from "@/lib/phone";

import type { CourierApplicationValues } from "@/features/domicilio/interfaces/courierAdmin";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";
import type { SupabaseClient } from "@supabase/supabase-js";


/** Zones someone can say they live near, for «Unirme». */
export async function applicationZones(admin: SupabaseClient): Promise<Array<{ id: string; name: string; municipio: string }>> {
  const { data } = await deliveryDb(admin).from("delivery_zones").select("id, name, municipio").order("name");
  return (data ?? []) as Array<{ id: string; name: string; municipio: string }>;
}

/**
 * R02: anyone can join the waiting list; nobody delivers from it. The same phone joining again only
 * updates what it said, so the list never has duplicates.
 */
export async function applyAsCourier(admin: SupabaseClient, input: CourierApplicationValues): Promise<ServiceResult<{ firstName: string; zoneName: string }>> {
  const values = await courierApplicationSchema.validate(input).catch((err: Error) => err);
  if (values instanceof Error) return { ok: false, error: { code: "validation", message: values.message } };
  const shifts = values.shifts.filter((shift) => (COURIER_SHIFTS as readonly string[]).includes(shift));
  const db = deliveryDb(admin);
  const [{ data: cells }, { data: zones }] = await Promise.all([
    db.from("delivery_zone_cells").select("cell").in("zone_id", values.zoneIds),
    db.from("delivery_zones").select("name").in("id", values.zoneIds).order("name"),
  ]);
  if (!(zones ?? []).length) return { ok: false, error: { code: "validation", message: "Elige al menos una colonia." } };
  const row = {
    full_name: values.fullName.trim().replace(/\s+/g, " "),
    phone_e164: normalizeMexicanPhone(values.phone),
    vehicle: values.vehicle,
    cells: ((cells ?? []) as Array<{ cell: string }>).map((item) => item.cell),
    shifts,
    token_hash: createHash("sha256").update(randomBytes(32)).digest("hex"),
    updated_at: new Date().toISOString(),
  };
  const { error } = await db.from("delivery_courier_applications").upsert(row, { onConflict: "phone_e164", ignoreDuplicates: false });
  if (error) return deliveryError(error);
  return { ok: true, data: { firstName: row.full_name.split(" ")[0], zoneName: ((zones ?? []) as Array<{ name: string }>).map((zone) => zone.name).join(" y ") } };
}
