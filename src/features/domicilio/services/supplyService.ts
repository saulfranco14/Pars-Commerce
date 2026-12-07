import "server-only";

import { TLACO_HELP_PHONE } from "@/features/domicilio/constants/delivery";
import { firstName, initials } from "@/features/domicilio/helpers/deliveryTime";
import { deliveryDb, deliveryError } from "@/features/domicilio/services/deliveryDb";
import { num, stopSubtotal, toTrackedItem } from "@/features/domicilio/services/requestView";

import type { ItemRow, StopRow } from "@/features/domicilio/services/requestView";
import type { SupplyAction, SupplyView } from "@/features/domicilio/interfaces/supply";
import type { CourierVehicle } from "@/features/domicilio/interfaces/request";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";
import type { SupabaseClient } from "@supabase/supabase-js";

const TOKEN = /^[0-9a-f]{64}$/;
const fail = (code: "not_found" | "validation", message: string): ServiceResult<never> => ({ ok: false, error: { code, message } });

async function stopByToken(admin: SupabaseClient, token: string): Promise<StopRow | null> {
  if (!TOKEN.test(token)) return null;
  const { data } = await deliveryDb(admin).from("delivery_stops").select("*").eq("supply_token", token).maybeSingle();
  return (data as StopRow | null) ?? null;
}

/** The business link (N01–N09): what to prepare, who comes and when it was paid. Never the neighbor's phone or address. */
export async function getSupply(admin: SupabaseClient, token: string): Promise<ServiceResult<SupplyView>> {
  const stop = await stopByToken(admin, token);
  if (!stop) return fail("not_found", "Esta liga ya no sirve.");
  const db = deliveryDb(admin);
  const [{ data: request }, { data: items }, { data: tenant }, { data: seals }] = await Promise.all([
    db.from("delivery_requests").select("number, status, mode, contact_name, courier_id, confirmed_at").eq("id", stop.request_id).single(),
    db.from("delivery_stop_items").select("*").eq("stop_id", stop.id).order("name_snapshot"),
    db.from("tenants").select("name, logo_url, theme_color").eq("id", stop.tenant_id).single(),
    db.from("delivery_stop_seals").select("folio").eq("stop_id", stop.id).order("created_at"),
  ]);
  // Before confirming, the business has nothing to see.
  if (!request?.confirmed_at) return fail("not_found", "Esta liga ya no sirve.");
  const { data: courier } = request.courier_id
    ? await db.from("delivery_couriers").select("display_name, vehicle, plates").eq("user_id", request.courier_id).maybeSingle()
    : { data: null };
  const courierRow = courier as { display_name: string; vehicle: CourierVehicle; plates: string | null } | null;
  const itemRows = (items ?? []) as ItemRow[];

  return {
    ok: true,
    data: {
      business: { name: tenant?.name ?? "Tu negocio", logoUrl: tenant?.logo_url ?? null, color: tenant?.theme_color ?? null },
      number: request.number,
      forName: firstName(request.contact_name),
      status: stop.status,
      requestStatus: request.status,
      pickup: request.mode === "recoger",
      items: itemRows.map(toTrackedItem),
      total: stopSubtotal(itemRows),
      paidAmount: stop.paid_amount === null ? null : num(stop.paid_amount),
      answeredAt: stop.answered_at,
      readyAt: stop.ready_at,
      arrivedAt: stop.arrived_at,
      closedAt: stop.closed_at,
      businessPaidAt: stop.business_paid_at,
      seals: ((seals ?? []) as Array<{ folio: string }>).map((seal) => seal.folio),
      courier: courierRow ? { name: courierRow.display_name, initials: initials(courierRow.display_name), vehicle: courierRow.vehicle, plates: courierRow.plates } : null,
      helpPhone: TLACO_HELP_PHONE,
    },
  };
}

export async function actOnSupply(admin: SupabaseClient, token: string, action: SupplyAction): Promise<ServiceResult<SupplyView>> {
  if (!TOKEN.test(token)) return fail("not_found", "Esta liga ya no sirve.");
  const db = deliveryDb(admin);
  const call =
    action === "tengo" || action === "no_hay"
      ? db.rpc("delivery_supply_answer", { p_supply_token: token, p_has: action === "tengo" })
      : action === "listo"
        ? db.rpc("delivery_supply_ready", { p_supply_token: token })
        : action === "recibi" || action === "no_recibi"
          ? db.rpc("delivery_supply_paid", { p_supply_token: token, p_received: action === "recibi" })
          : null;
  if (!call) return fail("validation", "Elige qué hacer.");
  const { error } = await call;
  if (error) return deliveryError(error);
  return getSupply(admin, token);
}
