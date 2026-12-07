import "server-only";

import { deliveryDb, deliveryError } from "@/features/domicilio/services/deliveryDb";
import { storePhoto } from "@/features/domicilio/services/deliveryPhotos";
import { num, requestByToken } from "@/features/domicilio/services/requestView";
import { creditSchema, transferReviewSchema } from "@/features/domicilio/validations/paymentSchemas";
import { normalizeMexicanPhone } from "@/lib/phone";

import type { CreditInput, PaymentAction, PaymentNextStep, PaymentRefund, PaymentReview, PaymentsBoard, TrackedPayment } from "@/features/domicilio/interfaces/payments";
import type { RequestRow } from "@/features/domicilio/services/requestView";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";
import type { SupabaseClient } from "@supabase/supabase-js";

const BUCKET = "delivery-private";
const PROOF_SECONDS = 600;
const fail = (code: "not_found" | "validation" | "conflict", message: string): ServiceResult<never> => ({ ok: false, error: { code, message } });

interface PaymentRow {
  id: string;
  request_id: string;
  method: "transferencia" | "tarjeta";
  amount: number | string;
  status: "en_revision" | "aprobado" | "rechazado" | "devuelto";
  proof_path: string | null;
  received_amount: number | string | null;
  rejection_reason: string | null;
  next_step: PaymentNextStep | null;
  reviewed_at: string | null;
  created_at: string;
}

/** Transfer and card only: what is paid, what is missing and the last transfer that fell short. */
export async function trackedPayment(admin: SupabaseClient, request: RequestRow): Promise<TrackedPayment | null> {
  if (request.payment_method === "efectivo") return null;
  const db = deliveryDb(admin);
  const [{ data: payments }, { data: zone }] = await Promise.all([
    db.from("delivery_payments").select("*").eq("request_id", request.id).order("created_at", { ascending: false }),
    request.payment_method === "transferencia"
      ? db.from("delivery_zones").select("transfer_clabe, transfer_holder, transfer_bank").eq("id", request.zone_id).single()
      : { data: null },
  ]);
  const rows = (payments ?? []) as PaymentRow[];
  const paid = rows.filter((row) => row.status === "aprobado").reduce((sum, row) => sum + num(row.received_amount ?? row.amount), 0);
  const total = num(request.total);
  const latest = rows[0];
  const short = latest?.next_step && latest.rejection_reason ? latest : null;
  const account = zone as { transfer_clabe: string | null; transfer_holder: string | null; transfer_bank: string | null } | null;
  return {
    status: request.payment_status as TrackedPayment["status"],
    due: Math.max(0, Math.round((total - paid) * 100) / 100),
    paid,
    account: account?.transfer_clabe && account.transfer_holder ? { clabe: account.transfer_clabe, holder: account.transfer_holder, bank: account.transfer_bank } : null,
    issue: short ? { reason: short.rejection_reason!, received: num(short.received_amount ?? 0), next: short.next_step! } : null,
  };
}

/** V12: the receipt goes to Tlaco, who checks the account before anything is bought. */
export async function submitTransfer(admin: SupabaseClient, token: string, proof: File | null): Promise<ServiceResult<null>> {
  const request = await requestByToken(admin, token);
  if (!request) return fail("not_found", "No encontramos este pedido.");
  if (request.payment_method !== "transferencia" || request.payment_status !== "pendiente") return fail("conflict", "Este pedido no espera una transferencia.");
  const stored = await storePhoto(admin, "comprobante", request.id, proof);
  if (!stored.ok) return stored.error.message === "Toma la foto." ? fail("validation", "Sube la foto de tu comprobante.") : stored;
  const { error } = await deliveryDb(admin).rpc("delivery_submit_transfer", { p_public_token: token, p_proof_path: stored.data });
  if (error) return deliveryError(error);
  return { ok: true, data: null };
}

/** T07: transfers waiting for review, and money of cancelled requests still to return. */
export async function getPaymentsBoard(admin: SupabaseClient): Promise<ServiceResult<PaymentsBoard>> {
  const db = deliveryDb(admin);
  const [{ data: reviewing }, { data: approved }, { count: creditZones }] = await Promise.all([
    db.from("delivery_payments").select("*").eq("status", "en_revision").order("created_at"),
    db.from("delivery_payments").select("*").eq("status", "aprobado").order("reviewed_at", { ascending: false }).limit(200),
    db.from("delivery_zones").select("id", { count: "exact", head: true }).eq("credit_enabled", true),
  ]);
  const reviewRows = (reviewing ?? []) as PaymentRow[];
  const approvedRows = (approved ?? []) as PaymentRow[];
  const requestIds = [...new Set([...reviewRows, ...approvedRows].map((row) => row.request_id))];
  const { data: requests } = requestIds.length
    ? await db.from("delivery_requests").select("id, number, status, contact_name, contact_phone, goods_total, delivery_fee, zone_id").in("id", requestIds)
    : { data: [] };
  const requestRows = (requests ?? []) as Array<{ id: string; number: number; status: string; contact_name: string; contact_phone: string; goods_total: number | string; delivery_fee: number | string; zone_id: string }>;
  const requestById = new Map(requestRows.map((row) => [row.id, row]));
  const paidBefore = (requestId: string) => approvedRows.filter((row) => row.request_id === requestId).reduce((sum, row) => sum + num(row.received_amount ?? row.amount), 0);
  const zoneIds = [...new Set(requestRows.map((row) => row.zone_id))];
  const { data: zones } = zoneIds.length ? await db.from("delivery_zones").select("id, name").in("id", zoneIds) : { data: [] };
  const zoneName = new Map(((zones ?? []) as Array<{ id: string; name: string }>).map((row) => [row.id, row.name]));

  const proofs = await Promise.all(
    reviewRows.map(async (row) => {
      if (!row.proof_path) return null;
      const { data } = await admin.storage.from(BUCKET).createSignedUrl(row.proof_path, PROOF_SECONDS);
      return data?.signedUrl ?? null;
    }),
  );

  const review: PaymentReview[] = reviewRows.flatMap((row, index) => {
    const request = requestById.get(row.request_id);
    if (!request) return [];
    return [
      {
        id: row.id,
        requestId: row.request_id,
        number: request.number,
        contactName: request.contact_name,
        zoneName: zoneName.get(request.zone_id) ?? "",
        amount: num(row.amount),
        goodsTotal: num(request.goods_total),
        fee: num(request.delivery_fee),
        paidBefore: paidBefore(row.request_id),
        createdAt: row.created_at,
        proofUrl: proofs[index],
      },
    ];
  });
  const toReturn: PaymentRefund[] = approvedRows.flatMap((row) => {
    const request = requestById.get(row.request_id);
    if (request?.status !== "cancelado") return [];
    return [{ id: row.id, number: request.number, contactName: request.contact_name, contactPhone: request.contact_phone, method: row.method, amount: num(row.received_amount ?? row.amount), reviewedAt: row.reviewed_at }];
  });
  return { ok: true, data: { reviewing: review, toReturn, creditEnabled: (creditZones ?? 0) > 0 } };
}

export async function actOnPayment(admin: SupabaseClient, actorId: string, paymentId: string, input: PaymentAction): Promise<ServiceResult<null>> {
  const db = deliveryDb(admin);
  if (input.action === "devuelto") {
    const { error } = await db.rpc("delivery_mark_refunded", { p_payment_id: paymentId, p_actor_id: actorId });
    if (error) return deliveryError(error);
    return { ok: true, data: null };
  }
  const values = await transferReviewSchema.validate(input).catch((err: Error) => err);
  if (values instanceof Error) return fail("validation", values.message);
  const { error } = await db.rpc("delivery_review_transfer", {
    p_payment_id: paymentId,
    p_received: values.received,
    p_reason: values.reason ?? null,
    p_next: values.next ?? null,
    p_actor_id: actorId,
  });
  if (error) return deliveryError(error);
  return { ok: true, data: null };
}

/** Credit only ever pays shipping; Tlaco gives it, nobody buys it. */
export async function giveCredit(admin: SupabaseClient, actorId: string, input: CreditInput): Promise<ServiceResult<{ balance: number }>> {
  const values = await creditSchema.validate(input).catch((err: Error) => err);
  if (values instanceof Error) return fail("validation", values.message);
  const phone = normalizeMexicanPhone(values.phone);
  if (!phone) return fail("validation", "Escribe los 10 números del teléfono.");
  const { data, error } = await deliveryDb(admin).rpc("delivery_give_credit", { p_phone: phone, p_amount: values.amount, p_reason: values.reason, p_request_id: null, p_actor_id: actorId });
  if (error) return deliveryError(error);
  return { ok: true, data: { balance: num(data as number) } };
}

export async function creditBalance(admin: SupabaseClient, phone: string | null): Promise<number> {
  if (!phone) return 0;
  const { data } = await deliveryDb(admin).rpc("delivery_credit_balance", { p_phone: phone });
  return num((data as number | null) ?? 0);
}
