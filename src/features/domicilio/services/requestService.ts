import "server-only";

import { randomBytes, randomInt } from "crypto";

import { repriceCart } from "@/features/checkout/services/cartPricingService";
import { currentWindow, isDeliverableAt, maxListStopsAt } from "@/features/domicilio/helpers/openWindows";
import { orderStops } from "@/features/domicilio/helpers/stopOrder";
import { deliveryDb, deliveryError } from "@/features/domicilio/services/deliveryDb";
import { cellOf } from "@/lib/geo/hex";
import { normalizeMexicanPhone } from "@/lib/phone";

import type { PlacedRequest, PlaceRequestInput } from "@/features/domicilio/interfaces/request";
import type { DeliveryZone } from "@/features/domicilio/interfaces/zone";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";
import type { SupabaseClient } from "@supabase/supabase-js";

const token = () => randomBytes(32).toString("hex");

function fail(code: "not_found" | "validation" | "conflict", message: string): ServiceResult<never> {
  return { ok: false, error: { code, message } };
}

/**
 * Turns one cart per business into a single request. The carts are re-priced here and read again,
 * locked, by `delivery_place_request`: nothing about money comes from the browser.
 */
export async function placeRequest(admin: SupabaseClient, input: PlaceRequestInput, now: Date = new Date()): Promise<ServiceResult<PlacedRequest>> {
  const db = deliveryDb(admin);
  const contactPhone = normalizeMexicanPhone(input.contactPhone);
  if (!contactPhone) return fail("validation", "Escribe los 10 dígitos de tu teléfono.");
  const contactName = input.contactName.trim().replace(/\s+/g, " ");
  if (contactName.length < 2) return fail("validation", "Escribe tu nombre.");
  const recipientPhone = input.address ? normalizeMexicanPhone(input.address.recipientPhone) : null;
  if (input.mode === "domicilio" && (!input.address || !recipientPhone)) return fail("validation", "Completa la dirección y quién recibe.");
  const tenantIds = input.carts.map((cart) => cart.tenantId);
  if (!input.carts.length || new Set(tenantIds).size !== tenantIds.length) return fail("validation", "Tu lista tiene un negocio repetido.");

  const { data: zoneRow } = await db.from("delivery_zones").select("*").eq("id", input.zoneId).maybeSingle();
  const zone = zoneRow as DeliveryZone | null;
  if (!zone) return fail("not_found", "No encontramos esa colonia.");
  const scheduledFor = input.scheduledFor ? new Date(input.scheduledFor) : null;
  if (input.mode === "domicilio") {
    if (scheduledFor && !isDeliverableAt(zone.windows, scheduledFor, now)) return fail("validation", "Elige una hora dentro de los horarios de entrega.");
    if (!scheduledFor && !currentWindow(zone.windows, now)) return fail("conflict", "Ya cerramos por ahora. Elige a qué hora lo quieres.");
    const maxStops = maxListStopsAt(zone.windows, zone.trip_limits, zone.max_list_stops, scheduledFor ?? now);
    if (input.carts.length > maxStops) return fail("validation", `A esa hora podemos llevar hasta ${maxStops} negocios por pedido.`);
  } else if (input.carts.length > zone.max_list_stops) {
    return fail("validation", `Puedes pedir en hasta ${zone.max_list_stops} negocios a la vez.`);
  }

  const { data: owned } = await db.from("public_carts").select("id, tenant_id").in("id", input.carts.map((cart) => cart.cartId)).eq("fingerprint_id", input.fingerprint);
  if ((owned ?? []).length !== input.carts.length) return fail("not_found", "Tu lista ya no está. Vuelve a armarla.");

  for (const cart of input.carts) {
    const repriced = await repriceCart(admin, { tenantId: cart.tenantId, cartId: cart.cartId });
    if (!repriced.ok) return repriced;
    if (repriced.data.changed) return fail("conflict", "Algunos precios cambiaron. Revisa tu lista antes de pedir.");
  }

  const { data: businesses } = await db.from("delivery_businesses").select("tenant_id, lat, lng, served_hot").in("tenant_id", tenantIds);
  const places = new Map(((businesses ?? []) as Array<{ tenant_id: string; lat: number; lng: number; served_hot: boolean }>).map((row) => [row.tenant_id, row]));
  if (places.size !== tenantIds.length) return fail("conflict", "Uno de los negocios de tu lista ya no está recibiendo pedidos.");
  const route = orderStops(
    input.carts.map((cart) => {
      const place = places.get(cart.tenantId)!;
      return { ...cart, lat: place.lat, lng: place.lng, servedHot: place.served_hot };
    }),
    input.address,
  );

  const { data, error } = await db.rpc("delivery_place_request", {
    p: {
      idempotency_key: input.idempotencyKey,
      public_token: token(),
      delivery_code: String(randomInt(0, 10_000)).padStart(4, "0"),
      zone_id: zone.id,
      customer_id: input.customerId,
      source: input.operatorId ? "telefono" : "web",
      created_by: input.operatorId ?? null,
      mode: input.mode,
      contact_name: contactName,
      contact_phone: contactPhone,
      recipient_name: input.address?.recipientName.trim() ?? null,
      recipient_phone: recipientPhone,
      address_text: input.address?.text.trim() ?? null,
      address_reference: input.address?.reference.trim() ?? null,
      lat: input.address?.lat ?? null,
      lng: input.address?.lng ?? null,
      cell: input.address ? cellOf(input.address) : null,
      scheduled_for: scheduledFor?.toISOString() ?? null,
      payment_method: input.paymentMethod,
      cash_with: input.cashWith,
      tip_amount: input.tipAmount,
      stops: route.map((stop) => ({ tenant_id: stop.tenantId, cart_id: stop.cartId, supply_token: token(), if_missing: stop.ifMissing ?? {} })),
    },
  });
  if (error) return deliveryError(error);
  const placed = data as { id: string; number: number; public_token: string; status: PlacedRequest["status"]; repeated: boolean };
  return { ok: true, data: { id: placed.id, number: placed.number, publicToken: placed.public_token, status: placed.status, repeated: placed.repeated } };
}
