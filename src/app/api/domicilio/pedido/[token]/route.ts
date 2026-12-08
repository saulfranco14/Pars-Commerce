import { after } from "next/server";

import { createAdminClient } from "@/lib/supabase/admin";

import { confirmCardReturn, startCardPayment } from "@/features/domicilio/services/cardPaymentService";
import { alertTransferProof } from "@/features/domicilio/services/deliveryAlerts";
import { badRequest, deliveryOff, formFile, readJson, reply } from "@/features/domicilio/services/deliveryRoutes";
import { submitTransfer } from "@/features/domicilio/services/paymentService";
import { answerPrice, cancelByNeighbor, getTracking, rateRequest } from "@/features/domicilio/services/trackingService";

import type { CancelInput, RatingInput } from "@/features/domicilio/interfaces/tracking";

interface Params {
  params: Promise<{ token: string }>;
}

/** The 64-hex token is the neighbor's key to their request: whoever has the link follows it. */
export async function GET(_request: Request, { params }: Params) {
  const off = deliveryOff();
  if (off) return off;
  const { token } = await params;
  return reply(await getTracking(createAdminClient(), token));
}

type Body =
  | { action: "tarjeta" }
  | { action: "tarjeta_volvio"; paymentId: string }
  | ({ action: "precio"; itemId: string; accepts: boolean }) | ({ action: "cancelar" } & CancelInput) | ({ action: "calificar" } & RatingInput);

export async function POST(request: Request, { params }: Params) {
  const off = deliveryOff();
  if (off) return off;
  const { token } = await params;
  const admin = createAdminClient();
  if (request.headers.get("content-type")?.startsWith("multipart/form-data")) {
    const form = await request.formData().catch(() => null);
    if (!form) return badRequest("Sube la foto de tu comprobante.");
    const sent = await submitTransfer(admin, token, formFile(form, "comprobante"));
    if (sent.ok) after(() => alertTransferProof(admin, token));
    return reply(sent);
  }
  const body = await readJson<Body>(request);
  if (body?.action === "tarjeta") return reply(await startCardPayment(admin, token, process.env.NEXT_PUBLIC_APP_URL ?? new URL(request.url).origin));
  if (body?.action === "tarjeta_volvio" && body.paymentId) return reply(await confirmCardReturn(admin, token, String(body.paymentId)));
  if (body?.action === "precio" && body.itemId) return reply(await answerPrice(admin, token, body.itemId, Boolean(body.accepts)));
  if (body?.action === "cancelar") return reply(await cancelByNeighbor(admin, token, { reason: body.reason, note: body.note ?? null, keepBought: body.keepBought !== false }));
  if (body?.action === "calificar") return reply(await rateRequest(admin, token, { courier: body.courier ?? null, businesses: body.businesses ?? {} }));
  return badRequest("Elige qué hacer.");
}
