import "server-only";

import { TLACO_HELP_PHONE } from "@/features/domicilio/constants/delivery";
import { firstName, initials } from "@/features/domicilio/helpers/deliveryTime";
import { changeToCarry } from "@/features/domicilio/helpers/pricing";
import { deliveryDb, deliveryError } from "@/features/domicilio/services/deliveryDb";
import { num, requestParts, stopSubtotal, toTrackedItem } from "@/features/domicilio/services/requestView";
import { cancelSchema } from "@/features/domicilio/validations/checkoutSchemas";

import type { RequestRow } from "@/features/domicilio/services/requestView";
import type { CancelInput, RatingInput, TrackedRequest, TrackingStep } from "@/features/domicilio/interfaces/tracking";
import type { CourierVehicle, DeliveryStatus } from "@/features/domicilio/interfaces/request";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";
import type { SupabaseClient } from "@supabase/supabase-js";

const TOKEN = /^[0-9a-f]{64}$/;
const fail = (code: "not_found" | "validation" | "conflict", message: string): ServiceResult<never> => ({ ok: false, error: { code, message } });

export async function requestByToken(admin: SupabaseClient, token: string): Promise<RequestRow | null> {
  if (!TOKEN.test(token)) return null;
  const { data } = await deliveryDb(admin).from("delivery_requests").select("*").eq("public_token", token).maybeSingle();
  return (data as RequestRow | null) ?? null;
}

async function eventTimes(admin: SupabaseClient, requestId: string): Promise<Map<string, string>> {
  const { data } = await deliveryDb(admin).from("delivery_events").select("type, created_at").eq("request_id", requestId).order("id");
  const first = new Map<string, string>();
  for (const event of (data ?? []) as Array<{ type: string; created_at: string }>) if (!first.has(event.type)) first.set(event.type, event.created_at);
  return first;
}

function steps(request: RequestRow, events: Map<string, string>): TrackingStep[] {
  const buying = events.get("repartidor_acepto") ?? events.get("asignado") ?? null;
  if (request.mode === "recoger") {
    return [
      { key: "confirmado", label: "Confirmado", at: request.confirmed_at },
      { key: "entregado", label: "Recogido", at: request.delivered_at },
    ];
  }
  return [
    { key: "confirmado", label: "Confirmado", at: request.confirmed_at },
    { key: "comprando", label: "Comprando", at: buying },
    { key: "en_camino", label: "En camino", at: request.on_the_way_at },
    { key: "entregado", label: "Entregado", at: request.delivered_at },
  ];
}

/** The neighbor's page: every business, what was bought, who brings it and the code once it is on the way. */
export async function getTracking(admin: SupabaseClient, token: string): Promise<ServiceResult<TrackedRequest>> {
  const request = await requestByToken(admin, token);
  if (!request) return fail("not_found", "No encontramos este pedido.");
  const db = deliveryDb(admin);
  const [parts, events, courierRow, cancelRow, ratingRow] = await Promise.all([
    requestParts(admin, [request.id]),
    eventTimes(admin, request.id),
    request.courier_id ? db.from("delivery_couriers").select("display_name, vehicle, plates, phone_e164").eq("user_id", request.courier_id).maybeSingle() : { data: null },
    db.from("delivery_cancellations").select("id, reason, created_at").eq("request_id", request.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    db.from("delivery_ratings").select("score").eq("request_id", request.id).limit(1).maybeSingle(),
  ]);

  const stops = parts.stops.map((stop) => {
    const tenant = parts.tenants.get(stop.tenant_id);
    const items = parts.items.filter((item) => item.stop_id === stop.id);
    return {
      id: stop.id,
      tenantId: stop.tenant_id,
      name: tenant?.name ?? "Negocio",
      logoUrl: tenant?.logo_url ?? null,
      color: tenant?.theme_color ?? null,
      status: stop.status,
      readyAt: stop.ready_at,
      arrivedAt: stop.arrived_at,
      closedAt: stop.closed_at,
      subtotal: stopSubtotal(items),
      seals: parts.seals.get(stop.id) ?? [],
      unsealed: Boolean(stop.unsealed_photo_path),
      items: items.map(toTrackedItem),
    };
  });

  const placedTotal = parts.items.reduce((sum, item) => sum + num(item.unit_price) * item.quantity, 0) + num(request.delivery_fee);
  const boughtTotal = parts.stops.filter((stop) => stop.status === "comprado").reduce((sum, stop) => sum + num(stop.paid_amount), 0);
  const status = request.status as DeliveryStatus;
  const courier = courierRow.data as { display_name: string; vehicle: CourierVehicle; plates: string | null; phone_e164: string } | null;
  const cancel = cancelRow.data as { id: string; reason: string } | null;
  const total = num(request.total);
  const cashWith = request.cash_with === null ? null : num(request.cash_with);

  return {
    ok: true,
    data: {
      number: request.number,
      status,
      mode: request.mode,
      firstName: firstName(request.contact_name),
      createdAt: request.created_at,
      scheduledFor: request.scheduled_for,
      deliveredAt: request.delivered_at,
      steps: steps(request, events),
      stops,
      code: status === "en_camino" || status === "no_entregado" ? request.delivery_code : null,
      goodsTotal: num(request.goods_total),
      fee: num(request.delivery_fee),
      total,
      placedTotal: Math.round(placedTotal * 100) / 100,
      tip: num(request.tip_amount),
      paymentMethod: request.payment_method,
      cashWith,
      change: request.payment_method === "efectivo" ? changeToCarry(total, cashWith) : null,
      address: request.address_text,
      courier: courier ? { name: courier.display_name, initials: initials(courier.display_name), vehicle: courier.vehicle, plates: courier.plates, phone: courier.phone_e164 } : null,
      boughtTotal,
      canCancel: ["por_confirmar", "confirmado", "comprando"].includes(status),
      cancellation: status === "cancelado" && cancel ? { folio: `C-${request.number}`, reason: cancel.reason, pays: 0 } : null,
      rated: Boolean(ratingRow.data),
      helpPhone: TLACO_HELP_PHONE,
    },
  };
}

export async function answerPrice(admin: SupabaseClient, token: string, itemId: string, accepts: boolean): Promise<ServiceResult<null>> {
  if (!TOKEN.test(token)) return fail("not_found", "No encontramos este pedido.");
  const { error } = await deliveryDb(admin).rpc("delivery_answer_price", { p_public_token: token, p_item_id: itemId, p_accepts: accepts });
  if (error) return deliveryError(error);
  return { ok: true, data: null };
}

/**
 * Before anything is bought the request just ends. With something bought the neighbor either keeps it
 * («Tráiganmelo») or asks for a call; only Tlaco returns goods to a business.
 */
export async function cancelByNeighbor(admin: SupabaseClient, token: string, input: CancelInput): Promise<ServiceResult<{ status: string; pays: number; called: boolean }>> {
  const values = await cancelSchema.validate(input).catch((err: Error) => err);
  if (values instanceof Error) return fail("validation", values.message);
  const request = await requestByToken(admin, token);
  if (!request) return fail("not_found", "No encontramos este pedido.");
  const { data: bought } = await deliveryDb(admin).from("delivery_stops").select("id").eq("request_id", request.id).eq("status", "comprado").limit(1);
  if ((bought ?? []).length && !values.keepBought) {
    await deliveryDb(admin).rpc("delivery_log", { p_request_id: request.id, p_type: "pide_llamada", p_actor_kind: "vecino", p_payload: { reason: values.reason } });
    return { ok: true, data: { status: request.status, pays: num(request.total), called: true } };
  }
  const { data, error } = await deliveryDb(admin).rpc("delivery_cancel", {
    p_request_id: request.id,
    p_actor_kind: "vecino",
    p_actor_id: null,
    p_reason: values.reason,
    p_note: values.note,
    p_goods_action: (bought ?? []).length ? "llevar" : "nada",
  });
  if (error) return deliveryError(error);
  const result = data as { status: string; pays: number };
  return { ok: true, data: { status: result.status, pays: num(result.pays), called: false } };
}

/** One rating per request: the delivery from 1 to 5, each business 0 or 1. */
export async function rateRequest(admin: SupabaseClient, token: string, input: RatingInput): Promise<ServiceResult<null>> {
  const request = await requestByToken(admin, token);
  if (!request || request.status !== "entregado") return fail("not_found", "Este pedido todavía no se entrega.");
  const { data: stops } = await deliveryDb(admin).from("delivery_stops").select("tenant_id").eq("request_id", request.id);
  const tenantIds = new Set(((stops ?? []) as Array<{ tenant_id: string }>).map((stop) => stop.tenant_id));
  const rows: Array<{ request_id: string; tenant_id: string | null; score: number }> = [];
  if (input.courier !== null) {
    if (!Number.isInteger(input.courier) || input.courier < 1 || input.courier > 5) return fail("validation", "Califica de 1 a 5.");
    rows.push({ request_id: request.id, tenant_id: null, score: input.courier });
  }
  for (const [tenantId, score] of Object.entries(input.businesses)) {
    if (!tenantIds.has(tenantId) || (score !== 0 && score !== 1)) return fail("validation", "Revisa tu calificación.");
    rows.push({ request_id: request.id, tenant_id: tenantId, score });
  }
  if (!rows.length) return { ok: true, data: null };
  const { error } = await deliveryDb(admin).from("delivery_ratings").insert(rows);
  if (error && !/duplicate|unique/i.test(error.message)) return deliveryError(error);
  return { ok: true, data: null };
}
