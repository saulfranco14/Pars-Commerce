import "server-only";

import { deliveryError } from "@/features/domicilio/services/deliveryDb";
import { getBusiness } from "@/features/domicilio/services/businessService";
import { blockingBeforePermission } from "@/features/domicilio/helpers/publishChecklist";
import { signedBySchema } from "@/features/domicilio/validations/businessSchemas";

import type { DeliveryDb } from "@/features/domicilio/services/deliveryDb";
import type { BusinessDetail, PermissionInput } from "@/features/domicilio/interfaces/business";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";

const PERMISSION_BUCKET = "delivery-private";
const MAX_SIGNATURE_BYTES = 400_000;
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47];

export function signatureBytes(dataUrl: string): Buffer | null {
  const match = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) return null;
  const bytes = Buffer.from(match[1], "base64");
  if (bytes.length < 100 || bytes.length > MAX_SIGNATURE_BYTES) return null;
  return PNG_MAGIC.every((byte, index) => bytes[index] === byte) ? bytes : null;
}

/**
 * The owner signs on the operator's phone and the business goes live: the signature stays private,
 * the catalog counts as accepted in person, and the store starts taking orders.
 */
export async function signPermission(db: DeliveryDb, actorId: string, tenantId: string, input: PermissionInput): Promise<ServiceResult<BusinessDetail>> {
  let signedBy: string;
  try {
    signedBy = await signedBySchema.validate(input.signedBy);
  } catch (error) {
    return { ok: false, error: { code: "validation", message: error instanceof Error ? error.message : "Escribe quién firma." } };
  }
  const bytes = signatureBytes(input.signature ?? "");
  if (!bytes) return { ok: false, error: { code: "validation", message: "Pide que firme en el recuadro." } };

  const current = await getBusiness(db, tenantId);
  if (!current.ok) return current;
  if (current.data.status === "baja") return { ok: false, error: { code: "conflict", message: "Este negocio está dado de baja." } };
  const blocking = blockingBeforePermission(current.data.missing);
  if (blocking.length) return { ok: false, error: { code: "validation", message: `Antes de firmar falta: ${blocking.map((item) => item.label).join(", ").toLowerCase()}.` } };

  const path = `permisos/${tenantId}/${Date.now()}.png`;
  const { error: uploadError } = await db.storage.from(PERMISSION_BUCKET).upload(path, bytes, { contentType: "image/png", upsert: false });
  if (uploadError) return { ok: false, error: { code: "internal", message: "No pudimos guardar la firma. Intenta de nuevo." } };

  const now = new Date().toISOString();
  const { error } = await db
    .from("delivery_businesses")
    .update({ permission_signed_by: signedBy, permission_signed_at: now, permission_path: path, permission_recorded_by: actorId, status: "publicado", paused_until: null, updated_at: now })
    .eq("tenant_id", tenantId);
  if (error) return deliveryError(error);

  // The signed permission is the owner's in-person yes to the catalog; "call" is the closest off-platform source.
  const { error: approvalError } = await db.rpc("approve_initial_catalog", { p_tenant_id: tenantId, p_actor_id: actorId, p_acceptance_source: "call", p_note: `Firmó en persona: ${signedBy}` });
  if (approvalError) return deliveryError(approvalError);
  await db.from("tenants").update({ public_store_enabled: true, accepting_orders: true }).eq("id", tenantId);
  await db.from("delivery_business_requests").update({ status: "registrado" }).eq("tenant_id", tenantId).neq("status", "registrado");
  return getBusiness(db, tenantId);
}
