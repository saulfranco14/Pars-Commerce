import "server-only";

import { deliveryDb } from "@/features/domicilio/services/deliveryDb";
import { num } from "@/features/domicilio/services/requestView";
import { growthDb } from "@/features/growth/services/growthDb";
import { notifyOperators } from "@/features/growth/services/operatorService";
import { escapeHtml } from "@/features/growth/services/telegramApi";
import { DISPATCH_PATH, PAYMENTS_PATH } from "@/features/domicilio/constants/routes";
import { formatPesos } from "@/features/qr/helpers/format";

import type { SupabaseClient } from "@supabase/supabase-js";

const METHOD: Record<string, string> = { efectivo: "efectivo", transferencia: "transferencia", tarjeta: "tarjeta" };

interface AlertRow {
  id: string;
  number: number;
  mode: string;
  total: number | string;
  payment_method: string;
  zone: { name: string } | null;
}

const link = (path: string) => `${process.env.NEXT_PUBLIC_APP_URL ?? "https://tlaco.app"}${path}`;

async function requestOf(admin: SupabaseClient, token: string): Promise<AlertRow | null> {
  const { data } = await deliveryDb(admin)
    .from("delivery_requests")
    .select("id, number, mode, total, payment_method, zone:delivery_zones(name)")
    .eq("public_token", token)
    .maybeSingle();
  return (data as AlertRow | null) ?? null;
}

/**
 * Telegram to the Tlaco team: no address or phone, only what is needed to open the board.
 * Best effort, it never fails the neighbor's request.
 */
export async function alertNewRequest(admin: SupabaseClient, token: string): Promise<void> {
  try {
    const request = await requestOf(admin, token);
    if (!request) return;
    const { count } = await deliveryDb(admin).from("delivery_stops").select("id", { count: "exact", head: true }).eq("request_id", request.id);
    const stops = count ?? 0;
    const how = request.mode === "recoger" ? "pasa a recoger" : "a domicilio";
    await notifyOperators(growthDb(admin), {
      text: `<b>Pedido nuevo ${request.number}</b> · ${escapeHtml(request.zone?.name ?? "")}\n${stops} ${stops === 1 ? "negocio" : "negocios"}, ${formatPesos(num(request.total))} en ${METHOD[request.payment_method] ?? request.payment_method}, ${how}.\n${link(DISPATCH_PATH)}`,
    });
  } catch (error) {
    console.error("[domicilio] new request alert failed:", error);
  }
}

export async function alertTransferProof(admin: SupabaseClient, token: string): Promise<void> {
  try {
    const request = await requestOf(admin, token);
    if (!request) return;
    await notifyOperators(growthDb(admin), {
      text: `<b>Revisa una transferencia</b> · pedido ${request.number}, ${escapeHtml(request.zone?.name ?? "")}, ${formatPesos(num(request.total))}.\n${link(PAYMENTS_PATH)}`,
    });
  } catch (error) {
    console.error("[domicilio] transfer alert failed:", error);
  }
}
