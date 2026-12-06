import "server-only";

import { MAX_CODE_ATTEMPTS, TLACO_HELP_PHONE } from "@/features/domicilio/constants/delivery";
import { nextSealFolio } from "@/features/domicilio/helpers/courierStop";
import { firstName, slotLabel } from "@/features/domicilio/helpers/deliveryTime";
import { currentWindow, upcomingWindows, vehiclesAt } from "@/features/domicilio/helpers/openWindows";
import { priceLimit } from "@/features/domicilio/helpers/pricing";
import { routeLength } from "@/features/domicilio/helpers/stopOrder";
import { deliveryDb, deliveryError } from "@/features/domicilio/services/deliveryDb";
import { storePhoto } from "@/features/domicilio/services/deliveryPhotos";
import { num, requestParts } from "@/features/domicilio/services/requestView";

import type { RequestRow } from "@/features/domicilio/services/requestView";
import type { BoughtItemInput, CourierActionResult, CourierHome, CourierRequest, CourierStop } from "@/features/domicilio/interfaces/courier";
import type { BusinessLevel, CourierVehicle } from "@/features/domicilio/interfaces/request";
import type { DeliveryZone } from "@/features/domicilio/interfaces/zone";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";
import type { SupabaseClient } from "@supabase/supabase-js";

interface CourierRow {
  user_id: string;
  display_name: string;
  vehicle: CourierVehicle;
  status: string;
  max_float: number | string;
  paused_at: string | null;
}

interface BusinessRow {
  tenant_id: string;
  level: BusinessLevel;
  lat: number;
  lng: number;
  address_text: string;
  reference: string | null;
  contact_phone: string | null;
  pay_method: "efectivo" | "transferencia";
  served_hot: boolean;
}

const fail = (code: "not_found" | "validation" | "conflict" | "forbidden", message: string): ServiceResult<never> => ({ ok: false, error: { code, message } });
const IN_HAND = ["comprando", "en_camino", "no_entregado"];

export async function courierOf(admin: SupabaseClient, userId: string): Promise<CourierRow | null> {
  const { data } = await deliveryDb(admin).from("delivery_couriers").select("user_id, display_name, vehicle, status, max_float, paused_at").eq("user_id", userId).maybeSingle();
  return (data as CourierRow | null) ?? null;
}

async function openShift(admin: SupabaseClient, userId: string) {
  const { data } = await deliveryDb(admin).from("delivery_shifts").select("id, zone_id, window_key, opened_at").eq("courier_id", userId).is("closed_at", null).maybeSingle();
  return (data as { id: string; zone_id: string; window_key: string; opened_at: string } | null) ?? null;
}

/** Zones the courier knows; everybody can work an open zone until cells are given. */
async function courierZones(admin: SupabaseClient, userId: string): Promise<DeliveryZone[]> {
  const db = deliveryDb(admin);
  const { data: cells } = await db.from("delivery_courier_cells").select("cell").eq("courier_id", userId);
  const cellList = ((cells ?? []) as Array<{ cell: string }>).map((row) => row.cell);
  let zoneIds: string[] = [];
  if (cellList.length) {
    const { data } = await db.from("delivery_zone_cells").select("zone_id").in("cell", cellList);
    zoneIds = [...new Set(((data ?? []) as Array<{ zone_id: string }>).map((row) => row.zone_id))];
  }
  const query = db.from("delivery_zones").select("*").in("status", ["abierta", "pausada"]).order("name");
  const { data } = zoneIds.length ? await query.in("id", zoneIds) : await query;
  return (data ?? []) as DeliveryZone[];
}

function windowLabel(start: string, end: string): string {
  return `${start} a ${end}`;
}

async function requestsInHand(admin: SupabaseClient, userId: string): Promise<CourierRequest[]> {
  const db = deliveryDb(admin);
  const { data } = await db.from("delivery_requests").select("*").eq("courier_id", userId).in("status", IN_HAND).order("created_at");
  const requests = (data ?? []) as RequestRow[];
  if (!requests.length) return [];
  const [parts, { data: payments }] = await Promise.all([
    requestParts(admin, requests.map((request) => request.id)),
    db.from("delivery_payments").select("request_id, amount, received_amount").eq("status", "aprobado").in("request_id", requests.map((request) => request.id)),
  ]);
  const prepaidOf = (requestId: string) =>
    ((payments ?? []) as Array<{ request_id: string; amount: number | string; received_amount: number | string | null }>)
      .filter((row) => row.request_id === requestId)
      .reduce((sum, row) => sum + num(row.received_amount ?? row.amount), 0);
  const tenantIds = [...new Set(parts.stops.map((stop) => stop.tenant_id))];
  const productIds = [...new Set(parts.items.map((item) => item.product_id))];
  const [{ data: businesses }, { data: products }] = await Promise.all([
    db.from("delivery_businesses").select("tenant_id, level, lat, lng, address_text, reference, contact_phone, pay_method, served_hot").in("tenant_id", tenantIds),
    productIds.length ? db.from("products").select("id, price").in("id", productIds) : { data: [] },
  ]);
  const businessById = new Map(((businesses ?? []) as BusinessRow[]).map((row) => [row.tenant_id, row]));
  const priceById = new Map(((products ?? []) as Array<{ id: string; price: number }>).map((row) => [row.id, Number(row.price)]));

  return requests.map((request) => {
    const stops: CourierStop[] = parts.stops
      .filter((stop) => stop.request_id === request.id)
      .map((stop) => {
        const business = businessById.get(stop.tenant_id);
        const tenant = parts.tenants.get(stop.tenant_id);
        return {
          id: stop.id,
          position: stop.position,
          name: tenant?.name ?? "Negocio",
          logoUrl: tenant?.logo_url ?? null,
          color: tenant?.theme_color ?? null,
          level: business?.level ?? "acompanado",
          address: business?.address_text ?? "",
          reference: business?.reference ?? null,
          lat: business?.lat ?? 0,
          lng: business?.lng ?? 0,
          phone: business?.contact_phone ?? null,
          payMethod: business?.pay_method ?? "efectivo",
          servedHot: business?.served_hot ?? false,
          status: stop.status,
          answeredAt: stop.answered_at,
          readyAt: stop.ready_at,
          arrivedAt: stop.arrived_at,
          estimate: num(stop.estimate),
          paidAmount: stop.paid_amount === null ? null : num(stop.paid_amount),
          seals: parts.seals.get(stop.id) ?? [],
          unsealed: Boolean(stop.unsealed_photo_path),
          items: parts.items
            .filter((item) => item.stop_id === stop.id)
            .map((item) => ({
              id: item.id,
              name: item.name_snapshot,
              quantity: item.quantity,
              grams: item.grams,
              money: item.money === null ? null : num(item.money),
              specs: item.specs ?? [],
              note: item.note,
              unitPrice: num(item.unit_price),
              limit: Math.max(priceLimit(num(item.unit_price)), num(item.approved_unit_price)),
              status: item.status,
              ifMissing: item.if_missing,
              proposedUnitPrice: item.proposed_unit_price === null ? null : num(item.proposed_unit_price),
              approvedUnitPrice: item.approved_unit_price === null ? null : num(item.approved_unit_price),
              pricePerKilo: item.grams !== null && item.money === null ? (priceById.get(item.product_id) ?? null) : null,
            })),
        };
      });
    const door = request.lat !== null && request.lng !== null ? { lat: request.lat, lng: request.lng } : null;
    return {
      id: request.id,
      number: request.number,
      status: request.status as CourierRequest["status"],
      accepted: Boolean(request.accepted_at),
      firstName: firstName(request.contact_name),
      contactPhone: request.contact_phone,
      recipientName: request.recipient_name,
      recipientPhone: request.recipient_phone,
      address: request.address_text,
      reference: request.address_reference,
      lat: request.lat,
      lng: request.lng,
      total: num(request.total),
      cashWith: request.cash_with === null ? null : num(request.cash_with),
      paymentMethod: request.payment_method,
      prepaid: prepaidOf(request.id),
      tip: num(request.tip_amount),
      codeAttemptsLeft: Math.max(0, MAX_CODE_ATTEMPTS - request.code_attempts),
      routeMetres: Math.round(routeLength(stops.map((stop) => ({ lat: stop.lat, lng: stop.lng })), door)),
      stops,
    };
  });
}

async function nextSealOf(admin: SupabaseClient, userId: string): Promise<string | null> {
  const db = deliveryDb(admin);
  const { data: rolls } = await db.from("delivery_seal_rolls").select("id, prefix, first_number, last_number").eq("courier_id", userId).order("created_at");
  const rows = (rolls ?? []) as Array<{ id: string; prefix: string; first_number: number; last_number: number }>;
  if (!rows.length) return null;
  const { data: used } = await db.from("delivery_stop_seals").select("folio").in("roll_id", rows.map((roll) => roll.id));
  return nextSealFolio(
    rows.map((roll) => ({ prefix: roll.prefix, first: roll.first_number, last: roll.last_number })),
    ((used ?? []) as Array<{ folio: string }>).map((seal) => seal.folio),
  );
}

/** Everything the courier's phone shows: shift, cash, seals and the requests in hand. */
export async function getCourierHome(admin: SupabaseClient, userId: string, now: Date = new Date()): Promise<ServiceResult<CourierHome>> {
  const courier = await courierOf(admin, userId);
  if (!courier || courier.status !== "activo") return fail("forbidden", "Tu cuenta no está dada de alta para entregar. Habla con Tlaco.");
  const db = deliveryDb(admin);
  const [zones, shift, sealsLeft, nextSeal] = await Promise.all([courierZones(admin, userId), openShift(admin, userId), db.rpc("delivery_seals_left", { p_courier_id: userId }), nextSealOf(admin, userId)]);
  const zone = zones.find((row) => row.id === shift?.zone_id) ?? zones[0] ?? null;
  const allowed = zone ? currentWindow(zone.windows.filter((window) => !window.vehicles || window.vehicles.includes(courier.vehicle)), now) : null;
  const next = zone ? upcomingWindows(zone.windows.filter((window) => !window.vehicles || window.vehicles.includes(courier.vehicle)), now, 1)[0] : null;

  let shiftView: CourierHome["shift"] = null;
  if (shift) {
    const [{ data: cash }, { data: entries }, { data: done }] = await Promise.all([
      db.rpc("delivery_cash_in_hand", { p_shift_id: shift.id }),
      db.from("delivery_cash_entries").select("amount").eq("shift_id", shift.id).eq("kind", "fondo"),
      db.from("delivery_requests").select("tip_amount").eq("shift_id", shift.id).eq("status", "entregado"),
    ]);
    const delivered = (done ?? []) as Array<{ tip_amount: number | string }>;
    shiftView = {
      id: shift.id,
      zoneName: zone?.name ?? "",
      windowKey: shift.window_key,
      openedAt: shift.opened_at,
      cashInHand: num(cash as number),
      float: ((entries ?? []) as Array<{ amount: number | string }>).reduce((sum, row) => sum + num(row.amount), 0),
      delivered: delivered.length,
      tips: delivered.reduce((sum, row) => sum + num(row.tip_amount), 0),
    };
  }

  return {
    ok: true,
    data: {
      courier: {
        name: courier.display_name,
        vehicle: courier.vehicle,
        paused: Boolean(courier.paused_at),
        sealsLeft: Number(sealsLeft.data ?? 0),
        nextSeal,
        maxFloat: Math.min(num(courier.max_float), zone ? num(zone.max_float) : num(courier.max_float)),
        sealsRequired: zone?.seals_required ?? true,
      },
      zones: zones.map((row) => ({ id: row.id, name: row.name })),
      window: allowed ? { key: allowed.key, label: windowLabel(allowed.start, allowed.end) } : null,
      nextWindow: next ? slotLabel(next.startsAt, now) : null,
      shift: shiftView,
      requests: shift ? await requestsInHand(admin, userId) : [],
      helpPhone: TLACO_HELP_PHONE,
    },
  };
}

export async function startShift(admin: SupabaseClient, userId: string, input: { zoneId: string; float: number; selfie: File | null }, now: Date = new Date()): Promise<ServiceResult<null>> {
  const courier = await courierOf(admin, userId);
  if (!courier) return fail("forbidden", "Tu cuenta no está dada de alta para entregar.");
  if (!Number.isFinite(input.float) || input.float < 0) return fail("validation", "Escribe el fondo que recibiste.");
  const { data: zone } = await deliveryDb(admin).from("delivery_zones").select("*").eq("id", input.zoneId).maybeSingle();
  const zoneRow = zone as DeliveryZone | null;
  if (!zoneRow) return fail("not_found", "Elige tu zona.");
  const window = currentWindow(zoneRow.windows, now);
  if (!window || !vehiclesAt(zoneRow.windows, now).includes(courier.vehicle)) return fail("conflict", "A esta hora no se puede repartir con tu vehículo.");
  const selfie = await storePhoto(admin, "selfie", userId, input.selfie);
  if (!selfie.ok) return selfie;
  const { error } = await deliveryDb(admin).rpc("delivery_open_shift", {
    p_courier_id: userId,
    p_zone_id: zoneRow.id,
    p_window_key: window.key,
    p_float: input.float,
    p_actor_id: userId,
    p_selfie_path: selfie.data,
  });
  if (error) return deliveryError(error);
  return { ok: true, data: null };
}

export async function endShift(admin: SupabaseClient, userId: string, input: { handedIn: number; reason: string | null }): Promise<ServiceResult<{ expected: number; handedIn: number; difference: number }>> {
  const shift = await openShift(admin, userId);
  if (!shift) return fail("conflict", "No tienes un turno abierto.");
  if (!Number.isFinite(input.handedIn) || input.handedIn < 0) return fail("validation", "Escribe cuánto entregas.");
  const { data, error } = await deliveryDb(admin).rpc("delivery_close_shift", { p_shift_id: shift.id, p_handed_in: input.handedIn, p_reason: input.reason, p_actor_id: userId });
  if (error) return deliveryError(error);
  const result = data as { expected: number; handed_in: number; difference: number };
  return { ok: true, data: { expected: num(result.expected), handedIn: num(result.handed_in), difference: num(result.difference) } };
}

export async function resumeCourier(admin: SupabaseClient, userId: string): Promise<ServiceResult<null>> {
  const { error } = await deliveryDb(admin).rpc("delivery_courier_resume", { p_courier_id: userId });
  if (error) return deliveryError(error);
  return { ok: true, data: null };
}

async function ownStop(admin: SupabaseClient, userId: string, stopId: string) {
  const { data } = await deliveryDb(admin)
    .from("delivery_stops")
    .select("id, unsealed_photo_path, delivery_requests!inner(id, courier_id, zone_id, mode)")
    .eq("id", stopId)
    .eq("delivery_requests.courier_id", userId)
    .maybeSingle();
  return data as { id: string; unsealed_photo_path: string | null; delivery_requests: { id: string; zone_id: string; mode: string } } | null;
}

/** «Pagué»: every line bought or missing, the ticket photo, and a seal on the bag first. */
export async function payStop(admin: SupabaseClient, userId: string, input: { stopId: string; items: BoughtItemInput[]; ticket: File | null }): Promise<ServiceResult<CourierActionResult>> {
  const stop = await ownStop(admin, userId, input.stopId);
  if (!stop) return fail("not_found", "No encontramos esta parada.");
  const db = deliveryDb(admin);
  const bought = input.items.some((item) => item.status === "comprado");
  if (bought) {
    const { data: zone } = await db.from("delivery_zones").select("seals_required").eq("id", stop.delivery_requests.zone_id).single();
    const { count } = await db.from("delivery_stop_seals").select("folio", { count: "exact", head: true }).eq("stop_id", stop.id);
    if (zone?.seals_required && !count && !stop.unsealed_photo_path) return fail("conflict", "Sella la bolsa frente al negocio antes de pagar.");
  }
  let ticketPath: string | null = null;
  if (bought) {
    const ticket = await storePhoto(admin, "ticket", userId, input.ticket);
    if (!ticket.ok) return ticket;
    ticketPath = ticket.data;
  }
  const { error } = await db.rpc("delivery_close_stop", {
    p_stop_id: stop.id,
    p_courier_id: userId,
    p_items: input.items.map((item) => ({ id: item.id, status: item.status, unit_price: item.unitPrice })),
    p_ticket_path: ticketPath,
  });
  if (error) return deliveryError(error);
  return { ok: true, data: { ok: true } };
}

export async function sealStop(admin: SupabaseClient, userId: string, input: { stopId: string; folio: string; lat: number; lng: number; photo: File | null }): Promise<ServiceResult<CourierActionResult>> {
  if (!Number.isFinite(input.lat) || !Number.isFinite(input.lng)) return fail("validation", "Activa tu ubicación para sellar.");
  const photo = await storePhoto(admin, "sello", userId, input.photo);
  if (!photo.ok) return photo;
  const { data, error } = await deliveryDb(admin).rpc("delivery_seal_stop", {
    p_stop_id: input.stopId,
    p_courier_id: userId,
    p_folio: input.folio,
    p_photo_path: photo.data,
    p_lat: input.lat,
    p_lng: input.lng,
  });
  if (error) return deliveryError(error);
  return { ok: true, data: { ok: true, sealsLeft: Number(data) } };
}

export async function stopWithoutSeal(admin: SupabaseClient, userId: string, input: { stopId: string; photo: File | null }): Promise<ServiceResult<CourierActionResult>> {
  const photo = await storePhoto(admin, "sin-sello", userId, input.photo);
  if (!photo.ok) return photo;
  const { error } = await deliveryDb(admin).rpc("delivery_stop_unsealed", { p_stop_id: input.stopId, p_courier_id: userId, p_photo_path: photo.data });
  if (error) return deliveryError(error);
  return { ok: true, data: { ok: true } };
}

export async function nobodyHome(admin: SupabaseClient, userId: string, input: { requestId: string; note: string | null; photo: File | null }): Promise<ServiceResult<CourierActionResult>> {
  const photo = await storePhoto(admin, "puerta", userId, input.photo);
  if (!photo.ok) return photo;
  const { error } = await deliveryDb(admin).rpc("delivery_mark_unreachable", { p_request_id: input.requestId, p_courier_id: userId, p_photo_path: photo.data, p_note: input.note });
  if (error) return deliveryError(error);
  return { ok: true, data: { ok: true } };
}

/** Actions without a photo. Each one is checked again by its SQL function. */
export async function courierAct(
  admin: SupabaseClient,
  userId: string,
  requestId: string,
  input:
    | { action: "aceptar" | "rechazar" }
    | { action: "llegue"; stopId: string }
    | { action: "precio"; itemId: string; unitPrice: number }
    | { action: "entregar"; code: string; tip: number | null }
    | { action: "propina"; tip: number },
): Promise<ServiceResult<CourierActionResult>> {
  const db = deliveryDb(admin);
  if (input.action === "aceptar" || input.action === "rechazar") {
    const { error } = await db.rpc("delivery_courier_answer", { p_request_id: requestId, p_courier_id: userId, p_accepts: input.action === "aceptar" });
    if (error) return deliveryError(error);
    return { ok: true, data: { ok: true } };
  }
  if (input.action === "llegue") {
    const { error } = await db.rpc("delivery_stop_arrived", { p_stop_id: input.stopId, p_courier_id: userId });
    if (error) return deliveryError(error);
    return { ok: true, data: { ok: true } };
  }
  if (input.action === "precio") {
    if (!Number.isFinite(input.unitPrice) || input.unitPrice < 0) return fail("validation", "Escribe cuánto te cobraron.");
    const { data, error } = await db.rpc("delivery_propose_price", { p_item_id: input.itemId, p_courier_id: userId, p_unit_price: input.unitPrice });
    if (error) return deliveryError(error);
    return { ok: true, data: { ok: true, needsApproval: Boolean(data) } };
  }
  if (input.action === "propina") {
    if (!Number.isFinite(input.tip) || input.tip < 0 || input.tip > 1000) return fail("validation", "La propina va de $0 a $1,000.");
    const { error } = await db.rpc("delivery_set_tip", { p_request_id: requestId, p_courier_id: userId, p_tip: input.tip });
    if (error) return deliveryError(error);
    return { ok: true, data: { ok: true } };
  }
  if (input.action !== "entregar") return fail("validation", "Elige qué hacer.");
  const code = input.code.replace(/\D/g, "");
  if (code.length !== 4) return fail("validation", "El código tiene 4 números.");
  if (input.tip !== null && (!Number.isFinite(input.tip) || input.tip < 0 || input.tip > 1000)) return fail("validation", "La propina va de $0 a $1,000.");
  const { data, error } = await db.rpc("delivery_complete", { p_request_id: requestId, p_courier_id: userId, p_code: code, p_tip: input.tip });
  if (error) return deliveryError(error);
  const result = data as { ok: boolean; attempts_left?: number; collect?: number; give_back?: number };
  return {
    ok: true,
    data: {
      ok: result.ok,
      attemptsLeft: result.attempts_left,
      collect: result.collect === undefined ? undefined : num(result.collect),
      giveBack: result.give_back === undefined ? undefined : num(result.give_back),
    },
  };
}
