import "server-only";

import { randomUUID } from "crypto";

import { deliveryDb } from "@/features/domicilio/services/deliveryDb";

import type { ServiceResult } from "@/features/qr/services/tablePaymentService";
import type { SupabaseClient } from "@supabase/supabase-js";

const BUCKET = "delivery-private";
const MAX_BYTES = 8 * 1024 * 1024;
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic" };

export type PhotoKind = "selfie" | "sello" | "ticket" | "puerta" | "sin-sello" | "comprobante";

/** Selfies, seals, tickets and doors stay private: only Tlaco reads them. */
export async function storePhoto(admin: SupabaseClient, kind: PhotoKind, ownerId: string, file: File | null): Promise<ServiceResult<string>> {
  if (!file || file.size === 0) return { ok: false, error: { code: "validation", message: "Toma la foto." } };
  const extension = TYPES[file.type];
  if (!extension) return { ok: false, error: { code: "validation", message: "La foto debe ser JPG, PNG o WEBP." } };
  if (file.size > MAX_BYTES) return { ok: false, error: { code: "validation", message: "La foto pesa demasiado. Tómala de nuevo." } };
  const path = `${kind}/${ownerId}/${new Date().toISOString().slice(0, 10)}-${randomUUID()}.${extension}`;
  const { error } = await deliveryDb(admin).storage.from(BUCKET).upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type, upsert: false });
  if (error) return { ok: false, error: { code: "internal", message: "No pudimos guardar la foto. Intenta de nuevo." } };
  return { ok: true, data: path };
}
