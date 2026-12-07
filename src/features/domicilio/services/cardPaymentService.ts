import "server-only";

import { deliveryDb, deliveryError } from "@/features/domicilio/services/deliveryDb";
import { trackedPayment } from "@/features/domicilio/services/paymentService";
import { num, requestByToken, requestParts, stopSubtotal } from "@/features/domicilio/services/requestView";
import { extractMercadoPagoError } from "@/lib/mercadopagoError";

import type { ServiceResult } from "@/features/qr/services/tablePaymentService";
import type { SupabaseClient } from "@supabase/supabase-js";

export const DELIVERY_CARD_PREFIX = "mandado:";
const OPEN = ["por_confirmar", "confirmado", "asignado", "comprando"];

const fail = (code: "not_found" | "conflict" | "internal", message: string): ServiceResult<never> => ({ ok: false, error: { code, message } });
const cents = (value: number) => Math.round(value * 100) / 100;
// Loaded on use: the MP module throws without its token, and the tracking page must work regardless.
const mercadoPago = () => import("@/lib/mercadopago");

interface MpPayment {
  id?: number;
  status?: string;
  external_reference?: string;
  transaction_amount?: number;
}

interface MpItem {
  id: string;
  title: string;
  quantity: number;
  unit_price: number;
  currency_id: "MXN";
}

/** V13: one Mercado Pago payment to Tlaco, one row per business plus shipping. */
export async function startCardPayment(admin: SupabaseClient, token: string, baseUrl: string): Promise<ServiceResult<{ url: string }>> {
  const request = await requestByToken(admin, token);
  if (!request) return fail("not_found", "No encontramos este pedido.");
  if (request.payment_method !== "tarjeta" || request.payment_status === "pagado" || !OPEN.includes(request.status)) {
    return fail("conflict", "Este pedido no espera un pago con tarjeta.");
  }
  const payment = await trackedPayment(admin, request);
  const due = payment?.due ?? 0;
  if (due <= 0) return fail("conflict", "Este pedido ya está pagado.");

  const parts = await requestParts(admin, [request.id]);
  const rows: MpItem[] = parts.stops.map((stop) => ({
    id: stop.id,
    title: parts.tenants.get(stop.tenant_id)?.name ?? "Negocio",
    quantity: 1,
    unit_price: stopSubtotal(parts.items.filter((item) => item.stop_id === stop.id)),
    currency_id: "MXN",
  }));
  const fee = num(request.delivery_fee);
  if (fee > 0) rows.push({ id: "envio", title: "Envío", quantity: 1, unit_price: fee, currency_id: "MXN" });
  const listed = cents(rows.reduce((sum, row) => sum + row.unit_price, 0));
  // After a partial payment or a price change the rows no longer add up, so MP gets one line.
  const items = listed === due && rows.every((row) => row.unit_price > 0) ? rows : [{ id: request.id, title: `Pedido ${request.number}`, quantity: 1, unit_price: due, currency_id: "MXN" as const }];

  const base = baseUrl.replace(/\/$/, "");
  const back = `${base}/mandado/${token}`;
  try {
    const { preferenceClient } = await mercadoPago();
    const preference = await preferenceClient.create({
      body: {
        items,
        external_reference: `${DELIVERY_CARD_PREFIX}${request.id}`,
        notification_url: `${base}/api/mercadopago/webhook`,
        back_urls: { success: back, failure: back, pending: back },
        ...(base.startsWith("https://") ? { auto_return: "approved" as const } : {}),
        metadata: { source: "mandado", request_id: request.id, fee_absorbed_by: "platform" },
      },
    });
    if (!preference.init_point) return fail("internal", "Mercado Pago no respondió. Intenta de nuevo.");
    return { ok: true, data: { url: preference.init_point } };
  } catch (err) {
    console.error("[cardPaymentService] MP preference failed", { requestId: request.id, due, mpError: extractMercadoPagoError(err) });
    return fail("internal", "No pudimos abrir Mercado Pago. Intenta de nuevo.");
  }
}

/** Mercado Pago's word is the only proof: the payment is read back from MP, never trusted from the URL. */
export async function recordCardPayment(admin: SupabaseClient, paymentId: string, expectedRequestId?: string): Promise<ServiceResult<null>> {
  let mpPayment: MpPayment;
  try {
    const { paymentClient } = await mercadoPago();
    mpPayment = await paymentClient.get({ id: paymentId });
  } catch (err) {
    console.error("[cardPaymentService] MP payment lookup failed", { paymentId, mpError: extractMercadoPagoError(err) });
    return fail("internal", "No pudimos revisar tu pago. Intenta de nuevo.");
  }
  const reference = mpPayment.external_reference ?? "";
  if (!reference.startsWith(DELIVERY_CARD_PREFIX)) return fail("not_found", "No encontramos este pago.");
  const requestId = reference.slice(DELIVERY_CARD_PREFIX.length);
  if (expectedRequestId && requestId !== expectedRequestId) return fail("not_found", "No encontramos este pago.");
  if (mpPayment.status !== "approved") return { ok: true, data: null };
  const { error } = await deliveryDb(admin).rpc("delivery_card_paid", {
    p_request_id: requestId,
    p_external_id: String(mpPayment.id ?? paymentId),
    p_amount: Number(mpPayment.transaction_amount ?? 0),
  });
  if (error) return deliveryError(error);
  return { ok: true, data: null };
}

/** The neighbor came back from Mercado Pago before the webhook did. */
export async function confirmCardReturn(admin: SupabaseClient, token: string, paymentId: string): Promise<ServiceResult<null>> {
  const request = await requestByToken(admin, token);
  if (!request) return fail("not_found", "No encontramos este pedido.");
  if (!/^\d{1,20}$/.test(paymentId)) return fail("not_found", "No encontramos este pago.");
  return recordCardPayment(admin, paymentId, request.id);
}
