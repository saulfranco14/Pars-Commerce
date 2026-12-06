import "server-only";

import { loadKg, rankCouriers } from "@/features/domicilio/helpers/dispatch";
import { mexicoDateAt, mexicoMoment } from "@/features/configuracion/helpers/businessHours";
import { deliveryDb, deliveryError } from "@/features/domicilio/services/deliveryDb";
import { localPhone } from "@/features/domicilio/services/customerService";
import { num } from "@/features/domicilio/services/requestView";
import { cellOf } from "@/lib/geo/hex";

import type { RequestRow, StopRow } from "@/features/domicilio/services/requestView";
import type { BoardRequest, BoardSuggestion, DispatchAction, DispatchBoard } from "@/features/domicilio/interfaces/courierAdmin";
import type { BusinessLevel, CourierCandidate, CourierHours, CourierVehicle, TripRequest } from "@/features/domicilio/interfaces/request";
import type { DeliveryZone } from "@/features/domicilio/interfaces/zone";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";
import type { SupabaseClient } from "@supabase/supabase-js";

const LIVE = ["por_confirmar", "confirmado", "comprando", "en_camino", "no_entregado"];
const WHOLE_WEEK: CourierHours[] = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, start: "00:00", end: "24:00" }));
const fail = (code: "not_found" | "validation", message: string): ServiceResult<never> => ({ ok: false, error: { code, message } });

/** T01: what is happening now in every zone. */
export async function getDispatchBoard(admin: SupabaseClient, now: Date = new Date()): Promise<ServiceResult<DispatchBoard>> {
  const db = deliveryDb(admin);
  const startOfDay = mexicoDateAt(mexicoMoment(now).dateStr, 0).toISOString();
  const [{ data: requests, error }, { data: zones }, { count: deliveredToday }, { count: onShift }] = await Promise.all([
    db.from("delivery_requests").select("*").in("status", LIVE).order("created_at"),
    db.from("delivery_zones").select("id, name").order("name"),
    db.from("delivery_requests").select("id", { count: "exact", head: true }).eq("status", "entregado").gte("delivered_at", startOfDay),
    db.from("delivery_shifts").select("id", { count: "exact", head: true }).is("closed_at", null),
  ]);
  if (error) return deliveryError(error);
  const rows = (requests ?? []) as RequestRow[];
  const zoneName = new Map(((zones ?? []) as Array<{ id: string; name: string }>).map((zone) => [zone.id, zone.name]));
  const ids = rows.map((row) => row.id);
  const courierIds = [...new Set(rows.map((row) => row.courier_id).filter(Boolean))] as string[];
  const phones = [...new Set(rows.map((row) => row.contact_phone))];
  const [{ data: stops }, { data: couriers }, { data: trust }] = await Promise.all([
    ids.length ? db.from("delivery_stops").select("request_id, tenant_id, status, position").in("request_id", ids).order("position") : { data: [] },
    courierIds.length ? db.from("delivery_couriers").select("user_id, display_name").in("user_id", courierIds) : { data: [] },
    phones.length ? db.from("delivery_phones").select("phone_e164, delivered_count").in("phone_e164", phones) : { data: [] },
  ]);
  const stopRows = (stops ?? []) as Array<Pick<StopRow, "request_id" | "tenant_id" | "status">>;
  const tenantIds = [...new Set(stopRows.map((stop) => stop.tenant_id))];
  const { data: tenants } = tenantIds.length ? await db.from("tenants").select("id, name").in("id", tenantIds) : { data: [] };
  const tenantName = new Map(((tenants ?? []) as Array<{ id: string; name: string }>).map((row) => [row.id, row.name]));
  const courierName = new Map(((couriers ?? []) as Array<{ user_id: string; display_name: string }>).map((row) => [row.user_id, row.display_name]));
  const delivered = new Map(((trust ?? []) as Array<{ phone_e164: string; delivered_count: number }>).map((row) => [row.phone_e164, row.delivered_count]));

  return {
    ok: true,
    data: {
      zones: ((zones ?? []) as Array<{ id: string; name: string }>).map((zone) => ({ id: zone.id, name: zone.name })),
      deliveredToday: deliveredToday ?? 0,
      onShift: onShift ?? 0,
      requests: rows.map(
        (row): BoardRequest => ({
          id: row.id,
          number: row.number,
          status: row.status as BoardRequest["status"],
          mode: row.mode,
          zoneName: zoneName.get(row.zone_id) ?? "",
          contactName: row.contact_name,
          contactPhone: localPhone(row.contact_phone),
          address: row.address_text ? `${row.address_text}${row.address_reference ? ` · ${row.address_reference}` : ""}` : null,
          total: num(row.total),
          paymentMethod: row.payment_method,
          paymentStatus: row.payment_status as BoardRequest["paymentStatus"],
          cashWith: row.cash_with === null ? null : num(row.cash_with),
          firstOrder: !delivered.get(row.contact_phone),
          scheduledFor: row.scheduled_for,
          createdAt: row.created_at,
          courierName: row.courier_id ? (courierName.get(row.courier_id) ?? null) : null,
          accepted: Boolean(row.accepted_at),
          stops: stopRows.filter((stop) => stop.request_id === row.id).map((stop) => ({ name: tenantName.get(stop.tenant_id) ?? "Negocio", status: stop.status })),
        }),
      ),
    },
  };
}

/** Who should go, best first, and why the others cannot. The operator decides; the database checks again. */
export async function suggestCouriers(admin: SupabaseClient, requestId: string, now: Date = new Date()): Promise<ServiceResult<BoardSuggestion[]>> {
  const db = deliveryDb(admin);
  const { data: requestData } = await db.from("delivery_requests").select("*").eq("id", requestId).maybeSingle();
  const request = requestData as RequestRow | null;
  if (!request) return fail("not_found", "No encontramos este pedido.");
  if (request.lat === null || request.lng === null) return { ok: true, data: [] };
  const { data: zoneData } = await db.from("delivery_zones").select("*").eq("id", request.zone_id).single();
  const zone = zoneData as DeliveryZone;

  const [{ data: stops }, { data: shifts }] = await Promise.all([
    db.from("delivery_stops").select("id, tenant_id, estimate, status").eq("request_id", requestId).in("status", ["pendiente", "aceptado"]).order("position"),
    db.from("delivery_shifts").select("id, courier_id").eq("zone_id", request.zone_id).is("closed_at", null),
  ]);
  const stopRows = (stops ?? []) as Array<{ id: string; tenant_id: string; estimate: number | string }>;
  const tenantIds = stopRows.map((stop) => stop.tenant_id);
  const [{ data: businesses }, { data: items }] = await Promise.all([
    tenantIds.length ? db.from("delivery_businesses").select("tenant_id, lat, lng, level, pay_method").in("tenant_id", tenantIds) : { data: [] },
    stopRows.length ? db.from("delivery_stop_items").select("quantity, grams, product_id").in("stop_id", stopRows.map((stop) => stop.id)) : { data: [] },
  ]);
  const businessById = new Map(((businesses ?? []) as Array<{ tenant_id: string; lat: number; lng: number; level: BusinessLevel; pay_method: string }>).map((row) => [row.tenant_id, row]));
  const itemRows = (items ?? []) as Array<{ quantity: number; grams: number | null; product_id: string }>;
  const { data: weights } = itemRows.length ? await db.from("delivery_product_details").select("product_id, weight_g").in("product_id", itemRows.map((item) => item.product_id)) : { data: [] };
  const weightOf = new Map(((weights ?? []) as Array<{ product_id: string; weight_g: number | null }>).map((row) => [row.product_id, row.weight_g]));

  const door = { lat: request.lat, lng: request.lng };
  const trip: TripRequest = {
    stops: stopRows.map((stop) => {
      const business = businessById.get(stop.tenant_id);
      return { lat: business?.lat ?? door.lat, lng: business?.lng ?? door.lng, level: business?.level ?? "acompanado" };
    }),
    door,
    cell: cellOf(door),
    kg: loadKg(itemRows.map((item) => ({ quantity: item.quantity, grams: item.grams, weightG: weightOf.get(item.product_id) ?? null }))),
    cashNeeded: stopRows.filter((stop) => businessById.get(stop.tenant_id)?.pay_method !== "transferencia").reduce((sum, stop) => sum + num(stop.estimate), 0),
  };

  const shiftRows = (shifts ?? []) as Array<{ id: string; courier_id: string }>;
  const courierIds = shiftRows.map((shift) => shift.courier_id).filter((id) => id !== request.courier_id);
  if (!courierIds.length) return { ok: true, data: [] };
  const [{ data: couriers }, { data: hours }, { data: cells }, { data: carrying }] = await Promise.all([
    db.from("delivery_couriers").select("user_id, display_name, vehicle, max_active, paused_at, status").in("user_id", courierIds),
    db.from("delivery_courier_hours").select("courier_id, weekday, start_time, end_time").in("courier_id", courierIds),
    db.from("delivery_courier_cells").select("courier_id, cell").in("courier_id", courierIds),
    db.from("delivery_requests").select("id, courier_id, lat, lng").in("courier_id", courierIds).in("status", ["comprando", "en_camino"]),
  ]);
  const carryingRows = (carrying ?? []) as Array<{ id: string; courier_id: string; lat: number | null; lng: number | null }>;
  const { data: carriedStops } = carryingRows.length
    ? await db.from("delivery_stops").select("request_id, estimate, tenant_id").in("request_id", carryingRows.map((row) => row.id)).in("status", ["pendiente", "aceptado"])
    : { data: [] };
  const carriedRows = (carriedStops ?? []) as Array<{ request_id: string; estimate: number | string }>;

  const courierRows = (couriers ?? []) as Array<{ user_id: string; display_name: string; vehicle: CourierVehicle; max_active: number; paused_at: string | null; status: string }>;
  const candidates: CourierCandidate[] = await Promise.all(
    courierRows
      .filter((courier) => courier.status === "activo" && !courier.paused_at)
      .map(async (courier) => {
        const shift = shiftRows.find((row) => row.courier_id === courier.user_id)!;
        const { data: cash } = await db.rpc("delivery_cash_in_hand", { p_shift_id: shift.id });
        const own = carryingRows.filter((row) => row.courier_id === courier.user_id);
        const ownStops = carriedRows.filter((stop) => own.some((row) => row.id === stop.request_id));
        const last = own.at(-1);
        const ownHours = ((hours ?? []) as Array<{ courier_id: string; weekday: number; start_time: string; end_time: string }>)
          .filter((row) => row.courier_id === courier.user_id)
          .map((row) => ({ weekday: row.weekday, start: row.start_time.slice(0, 5), end: row.end_time.slice(0, 5) }));
        return {
          id: courier.user_id,
          vehicle: courier.vehicle,
          // Without a GPS reading, the courier waits at the zone center or at their last door.
          lat: last?.lat ?? zone.center_lat,
          lng: last?.lng ?? zone.center_lng,
          cells: ((cells ?? []) as Array<{ courier_id: string; cell: string }>).filter((row) => row.courier_id === courier.user_id).map((row) => row.cell),
          hours: ownHours.length ? ownHours : WHOLE_WEEK,
          activeRequests: own.length,
          maxActive: courier.max_active,
          cashInHand: num(cash as number),
          load: { stops: ownStops.length, kg: 0, cash: ownStops.reduce((sum, stop) => sum + num(stop.estimate), 0), minutesLeft: own.length * 15 },
        };
      }),
  );
  const ranking = rankCouriers(candidates, trip, { windows: zone.windows, limits: zone.trip_limits, at: now });
  const byId = new Map(courierRows.map((row) => [row.user_id, row]));
  return {
    ok: true,
    data: [
      ...ranking.suggested.map((item) => ({ courierId: item.id, name: byId.get(item.id)?.display_name ?? "", vehicle: byId.get(item.id)!.vehicle, minutes: item.minutes, knowsArea: item.knowsArea, reason: null })),
      ...ranking.rejected.map((item) => ({ courierId: item.id, name: byId.get(item.id)?.display_name ?? "", vehicle: byId.get(item.id)!.vehicle, minutes: null, knowsArea: false, reason: item.reason })),
    ],
  };
}

export async function actOnRequest(admin: SupabaseClient, actorId: string, requestId: string, input: DispatchAction): Promise<ServiceResult<null>> {
  const db = deliveryDb(admin);
  const call =
    input.action === "confirmar"
      ? db.rpc("delivery_confirm", { p_request_id: requestId, p_actor_id: actorId })
      : input.action === "asignar"
        ? db.rpc("delivery_assign", { p_request_id: requestId, p_courier_id: input.courierId, p_actor_id: actorId })
        : input.action === "cancelar"
          ? db.rpc("delivery_cancel", { p_request_id: requestId, p_actor_kind: "tlaco", p_actor_id: actorId, p_reason: input.reason?.trim() || "Lo canceló Tlaco", p_goods_action: input.goods })
          : input.action === "reintentar"
            ? db.rpc("delivery_retry", { p_request_id: requestId, p_actor_id: actorId })
            : null;
  if (!call) return fail("validation", "Elige qué hacer.");
  const { error } = await call;
  if (error) return deliveryError(error);
  return { ok: true, data: null };
}
