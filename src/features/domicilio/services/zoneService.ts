import "server-only";

import { deliveryError } from "@/features/domicilio/services/deliveryDb";
import { cellOf, zoneCellsAround } from "@/lib/geo/hex";
import { slugify } from "@/lib/slugify";
import { newZonePointSchema } from "@/features/domicilio/validations/zoneSchemas";

import type { DeliveryDb } from "@/features/domicilio/services/deliveryDb";
import type { DeliveryZone, NewZoneInput } from "@/features/domicilio/interfaces/zone";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";

/** A zone is its centre and the six hexagons around it, unless the operator picked others. */
export async function createZone(db: DeliveryDb, input: NewZoneInput): Promise<ServiceResult<DeliveryZone>> {
  const name = input.name.trim();
  const municipio = input.municipio.trim();
  if (name.length < 2 || municipio.length < 2) return { ok: false, error: { code: "validation", message: "Escribe el nombre y el municipio de la zona." } };
  const cells = [...new Set(input.cells?.length ? input.cells : zoneCellsAround(input))];

  const { data: taken } = await db.from("delivery_zone_cells").select("cell").in("cell", cells).limit(1);
  if (taken?.length) return { ok: false, error: { code: "conflict", message: "Parte de ese lugar ya es de otra zona." } };

  const { data: zone, error } = await db
    .from("delivery_zones")
    .insert({ name, slug: slugify(name), municipio, municipio_slug: slugify(municipio), center_lat: input.lat, center_lng: input.lng })
    .select("*")
    .single();
  if (error?.code === "23505") return { ok: false, error: { code: "conflict", message: "Ya hay una zona con ese nombre en el municipio." } };
  if (error) return deliveryError(error);

  const { error: cellsError } = await db.from("delivery_zone_cells").insert(cells.map((cell) => ({ cell, zone_id: zone.id })));
  if (cellsError) {
    // Two operators drawing the same place at once: the second one keeps nothing half made.
    await db.from("delivery_zones").delete().eq("id", zone.id);
    return cellsError.code === "23505" ? { ok: false, error: { code: "conflict", message: "Parte de ese lugar ya es de otra zona." } } : deliveryError(cellsError);
  }
  return { ok: true, data: zone as DeliveryZone };
}

/** «Crear zona» from Ajustes: a name, its municipio and a centre. */
export async function addZone(db: DeliveryDb, input: unknown): Promise<ServiceResult<DeliveryZone>> {
  const values = await newZonePointSchema.validate(input, { stripUnknown: true }).catch((err: Error) => err);
  if (values instanceof Error) return { ok: false, error: { code: "validation", message: values.message } };
  return createZone(db, values);
}

/** The zone that covers a point, or null when Tlaco does not reach it yet. */
export async function zoneAt(db: DeliveryDb, point: { lat: number; lng: number }): Promise<DeliveryZone | null> {
  const { data } = await db.from("delivery_zone_cells").select("zone:delivery_zones(*)").eq("cell", cellOf(point)).maybeSingle();
  return (data?.zone as DeliveryZone | undefined) ?? null;
}
