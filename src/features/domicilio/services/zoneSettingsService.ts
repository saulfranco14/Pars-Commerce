import "server-only";

import { zoneReadiness } from "@/features/domicilio/helpers/zoneReadiness";
import { deliveryDb, deliveryError } from "@/features/domicilio/services/deliveryDb";
import { num } from "@/features/domicilio/services/requestView";
import { zoneSettingsSchema } from "@/features/domicilio/validations/paymentSchemas";

import type { ZoneSettings, ZoneSettingsInput } from "@/features/domicilio/interfaces/payments";
import type { DeliveryZone, PriceByStops } from "@/features/domicilio/interfaces/zone";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";
import type { SupabaseClient } from "@supabase/supabase-js";

function toSettings(zone: DeliveryZone, missing: number): ZoneSettings {
  return {
    id: zone.id,
    name: zone.name,
    municipio: zone.municipio,
    status: zone.status,
    missing,
    minBusinesses: zone.min_businesses,
    open: zone.status === "abierta",
    externalCouriers: zone.external_couriers_enabled,
    cash: zone.cash_enabled,
    transfer: zone.transfer_enabled,
    card: zone.card_enabled,
    credit: zone.credit_enabled,
    seals: zone.seals_required,
    clabe: zone.transfer_clabe ?? "",
    holder: zone.transfer_holder ?? "",
    bank: zone.transfer_bank ?? "",
    fees: zone.fees.map(num) as PriceByStops,
    minPurchase: num(zone.min_purchase),
    maxFloat: num(zone.max_float),
    firstOrderCap: num(zone.first_order_cap),
    orderCap: num(zone.order_cap),
  };
}

async function publishedGiros(admin: SupabaseClient): Promise<Map<string, string[]>> {
  const { data } = await deliveryDb(admin).from("delivery_businesses").select("zone_id, giro").eq("status", "publicado");
  const giros = new Map<string, string[]>();
  for (const row of (data ?? []) as Array<{ zone_id: string; giro: string }>) giros.set(row.zone_id, [...(giros.get(row.zone_id) ?? []), row.giro]);
  return giros;
}

/** T09: the switches and numbers of every zone. */
export async function listZoneSettings(admin: SupabaseClient): Promise<ServiceResult<ZoneSettings[]>> {
  const [{ data, error }, giros] = await Promise.all([deliveryDb(admin).from("delivery_zones").select("*").order("name"), publishedGiros(admin)]);
  if (error) return deliveryError(error);
  return {
    ok: true,
    data: ((data ?? []) as DeliveryZone[]).map((zone) => toSettings(zone, zoneReadiness(giros.get(zone.id) ?? [], zone.min_businesses).missing)),
  };
}

export async function saveZoneSettings(admin: SupabaseClient, zoneId: string, input: ZoneSettingsInput): Promise<ServiceResult<ZoneSettings>> {
  const values = await zoneSettingsSchema.validate(input, { stripUnknown: true }).catch((err: Error) => err);
  if (values instanceof Error) return { ok: false, error: { code: "validation", message: values.message } };
  if (values.firstOrderCap > values.orderCap) return { ok: false, error: { code: "validation", message: "El tope del primer pedido no puede ser mayor que el de después." } };
  const db = deliveryDb(admin);
  const { data: current } = await db.from("delivery_zones").select("status").eq("id", zoneId).maybeSingle();
  if (!current) return { ok: false, error: { code: "not_found", message: "No encontramos esta zona." } };
  const before = (current as { status: DeliveryZone["status"] }).status;
  // The new minimum counts already, so lowering it and opening the zone is one save.
  const missing = zoneReadiness((await publishedGiros(admin)).get(zoneId) ?? [], values.minBusinesses).missing;
  if (values.open && before !== "abierta" && missing > 0) return { ok: false, error: { code: "conflict", message: `Faltan ${missing} negocios para abrir esta zona.` } };
  const status = values.open ? "abierta" : before === "abierta" ? "pausada" : before;
  const { data, error } = await db
    .from("delivery_zones")
    .update({
      status,
      external_couriers_enabled: values.externalCouriers,
      cash_enabled: values.cash,
      transfer_enabled: values.transfer,
      card_enabled: values.card,
      credit_enabled: values.credit,
      seals_required: values.seals,
      min_businesses: values.minBusinesses,
      transfer_clabe: values.clabe || null,
      transfer_holder: values.holder || null,
      transfer_bank: values.bank || null,
      fees: values.fees,
      min_purchase: values.minPurchase,
      max_float: values.maxFloat,
      first_order_cap: values.firstOrderCap,
      order_cap: values.orderCap,
      updated_at: new Date().toISOString(),
    })
    .eq("id", zoneId)
    .select("*")
    .maybeSingle();
  if (error) return deliveryError(error);
  if (!data) return { ok: false, error: { code: "not_found", message: "No encontramos esta zona." } };
  return { ok: true, data: toSettings(data as DeliveryZone, missing) };
}
