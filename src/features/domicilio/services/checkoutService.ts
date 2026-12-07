import "server-only";

import { arrivalPhrase, deliverySlots } from "@/features/domicilio/helpers/deliveryTime";
import { currentWindow, maxListStopsAt } from "@/features/domicilio/helpers/openWindows";
import { deliveryFee } from "@/features/domicilio/helpers/pricing";
import { ensureCustomer, findCustomer, listAddresses, ownedAddress, toProfile } from "@/features/domicilio/services/customerService";
import { deliveryDb } from "@/features/domicilio/services/deliveryDb";
import { getList } from "@/features/domicilio/services/listService";
import { creditBalance } from "@/features/domicilio/services/paymentService";
import { placeRequest } from "@/features/domicilio/services/requestService";
import { normalizeMexicanPhone } from "@/lib/phone";

import type { CheckoutContext, CheckoutInput, CheckoutZone, PlacedCheckout } from "@/features/domicilio/interfaces/checkout";
import type { IfMissing } from "@/features/domicilio/interfaces/request";
import type { DeliveryZone } from "@/features/domicilio/interfaces/zone";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";
import type { SupabaseClient } from "@supabase/supabase-js";

const ACTIVE = ["por_confirmar", "confirmado", "comprando", "en_camino", "no_entregado"];
/** Leaving now: roughly what a three-business trip takes. */
const USUAL_MINUTES = 35;

const fail = (code: "not_found" | "validation" | "conflict", message: string): ServiceResult<never> => ({ ok: false, error: { code, message } });

async function zoneOfList(admin: SupabaseClient, tenantIds: string[]): Promise<{ zone: DeliveryZone | null; blocker: string | null }> {
  if (!tenantIds.length) return { zone: null, blocker: null };
  const db = deliveryDb(admin);
  const { data } = await db.from("delivery_businesses").select("zone_id").in("tenant_id", tenantIds);
  const zoneIds = [...new Set(((data ?? []) as Array<{ zone_id: string }>).map((row) => row.zone_id))];
  if (zoneIds.length > 1) return { zone: null, blocker: "Tu lista tiene negocios de dos colonias. Pide de una a la vez." };
  if (!zoneIds.length) return { zone: null, blocker: "Uno de los negocios de tu lista ya no está recibiendo pedidos." };
  const { data: zone } = await db.from("delivery_zones").select("*").eq("id", zoneIds[0]).maybeSingle();
  return { zone: (zone as DeliveryZone | null) ?? null, blocker: null };
}

async function couriersOnShift(admin: SupabaseClient, zoneId: string): Promise<number> {
  const { count } = await deliveryDb(admin).from("delivery_shifts").select("id", { count: "exact", head: true }).eq("zone_id", zoneId).is("closed_at", null);
  return count ?? 0;
}

async function phoneTrust(admin: SupabaseClient, phone: string | null): Promise<string> {
  if (!phone) return "nuevo";
  const { data } = await deliveryDb(admin).from("delivery_phones").select("trust").eq("phone_e164", phone).maybeSingle();
  return (data as { trust: string } | null)?.trust ?? "nuevo";
}

function checkoutZone(zone: DeliveryZone, stops: number, onShift: number, trusted: boolean, balance: number, now: Date): CheckoutZone {
  const fee = deliveryFee(zone, Math.max(stops, 1), "domicilio");
  return {
    id: zone.id,
    name: zone.name,
    status: zone.status,
    pauseMessage: zone.pause_message,
    center: { lat: zone.center_lat, lng: zone.center_lng },
    openNow: zone.status === "abierta" && currentWindow(zone.windows, now) !== null,
    couriersOnShift: onShift,
    maxStops: maxListStopsAt(zone.windows, zone.trip_limits, zone.max_list_stops, now) || zone.max_list_stops,
    minPurchase: Number(zone.min_purchase),
    cap: Number(trusted ? zone.order_cap : zone.first_order_cap),
    fee,
    credit: zone.credit_enabled ? Math.min(balance, fee) : 0,
    cash: zone.cash_enabled,
    transfer: zone.transfer_enabled && Boolean(zone.transfer_clabe),
    card: zone.card_enabled,
    slots: deliverySlots(zone.windows, now),
    arrival: arrivalPhrase(now, USUAL_MINUTES),
  };
}

export async function activeRequestToken(admin: SupabaseClient, customerId: string): Promise<string | null> {
  const { data } = await deliveryDb(admin)
    .from("delivery_requests")
    .select("public_token")
    .eq("customer_id", customerId)
    .in("status", ACTIVE)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data as { public_token: string } | null)?.public_token ?? null;
}

/** Everything «Pedir» needs: the list at today's prices, where and when it can go, and who the neighbor is. */
export async function getCheckout(admin: SupabaseClient, owner: string, now: Date = new Date()): Promise<ServiceResult<CheckoutContext>> {
  const list = await getList(admin, owner);
  if (!list.ok) return list;
  const customer = await findCustomer(admin, owner);
  const trust = await phoneTrust(admin, customer?.phone_e164 ?? null);
  const { zone, blocker } = await zoneOfList(admin, list.data.businesses.map((business) => business.tenantId));
  const balance = zone?.credit_enabled ? await creditBalance(admin, customer?.phone_e164 ?? null) : 0;
  const shaped = zone ? checkoutZone(zone, list.data.businesses.length, await couriersOnShift(admin, zone.id), trust === "confiable", balance, now) : null;

  let reason = blocker;
  if (!reason && shaped && shaped.status === "armando") reason = "Todavía no abrimos pedidos en esta colonia.";
  if (!reason && shaped && list.data.businesses.length > shaped.maxStops) reason = `A esta hora llevamos hasta ${shaped.maxStops} negocios por pedido. Quita alguno.`;

  return {
    ok: true,
    data: {
      list: list.data,
      zone: shaped,
      blocker: reason,
      profile: toProfile(customer),
      addresses: customer ? await listAddresses(admin, customer.id) : [],
      trusted: trust === "confiable",
      activeToken: customer ? await activeRequestToken(admin, customer.id) : null,
    },
  };
}

/** «Pedir»: the neighbor's carts become one request. Prices come from the carts, never from here. */
export async function placeCheckout(admin: SupabaseClient, owner: string, input: CheckoutInput, now: Date = new Date()): Promise<ServiceResult<PlacedCheckout>> {
  const contactPhone = normalizeMexicanPhone(input.contactPhone);
  if (!contactPhone) return fail("validation", "Escribe los 10 números de tu teléfono.");
  if (!Number.isFinite(input.tipAmount) || input.tipAmount < 0 || input.tipAmount > 1000) return fail("validation", "La propina va de $0 a $1,000.");

  const list = await getList(admin, owner);
  if (!list.ok) return list;
  if (!list.data.businesses.length) return fail("validation", "Tu lista está vacía.");
  const { zone, blocker } = await zoneOfList(admin, list.data.businesses.map((business) => business.tenantId));
  if (!zone || blocker) return fail("conflict", blocker ?? "No encontramos tu colonia.");

  const customer = await ensureCustomer(admin, owner);
  if (!customer.ok) return customer;
  await deliveryDb(admin)
    .from("delivery_customers")
    .update({ first_name: input.contactName.trim().slice(0, 60), phone_e164: contactPhone, zone_id: zone.id })
    .eq("id", customer.data.id);

  let address = null;
  if (input.mode === "domicilio") {
    const saved = input.addressId ? await ownedAddress(admin, customer.data.id, input.addressId) : null;
    if (!saved) return fail("validation", "Elige a dónde te lo llevamos.");
    address = {
      text: saved.text,
      reference: saved.reference,
      lat: saved.lat,
      lng: saved.lng,
      recipientName: input.recipientName?.trim() || saved.recipientName,
      recipientPhone: input.recipientPhone?.trim() || saved.recipientPhone,
    };
  }

  const ifMissing: IfMissing = input.ifMissing;
  const placed = await placeRequest(
    admin,
    {
      idempotencyKey: input.idempotencyKey,
      fingerprint: owner,
      zoneId: zone.id,
      customerId: customer.data.id,
      contactName: input.contactName,
      contactPhone,
      mode: input.mode,
      address,
      scheduledFor: input.scheduledFor,
      paymentMethod: input.paymentMethod,
      cashWith: input.paymentMethod === "efectivo" ? input.cashWith : null,
      tipAmount: input.tipAmount,
      carts: list.data.businesses.map((business) => ({
        tenantId: business.tenantId,
        cartId: business.cartId,
        ifMissing: Object.fromEntries(business.lines.map((line) => [line.id, ifMissing])),
      })),
    },
    now,
  );
  if (!placed.ok) return placed;
  // Credit only lowers the fee; if it fails the request stands at its full price.
  if (zone.credit_enabled && input.mode === "domicilio" && !placed.data.repeated) await deliveryDb(admin).rpc("delivery_apply_credit", { p_request_id: placed.data.id });
  return { ok: true, data: { token: placed.data.publicToken, number: placed.data.number, repeated: placed.data.repeated } };
}
