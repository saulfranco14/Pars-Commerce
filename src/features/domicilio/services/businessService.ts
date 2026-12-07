import "server-only";
/* eslint-disable @typescript-eslint/no-explicit-any -- tenants and assisted tables are read through the untyped delivery client. */
import { ensureCatalogTemplates } from "@/features/catalog/catalogBootstrap";
import { provisionAssistedOnboarding } from "@/features/onboarding/services/assistedOnboardingService";
import { deliveryError } from "@/features/domicilio/services/deliveryDb";
import { zoneAt } from "@/features/domicilio/services/zoneService";
import { DELIVERY_GIROS } from "@/features/domicilio/constants/deliveryGiros";
import { defaultSale } from "@/features/domicilio/helpers/productSale";
import { publishMissing } from "@/features/domicilio/helpers/publishChecklist";
import { hoursProblem } from "@/features/domicilio/helpers/visitHours";
import { zoneReadiness } from "@/features/domicilio/helpers/zoneReadiness";
import { businessHowFieldsSchema, newBusinessSchema } from "@/features/domicilio/validations/businessSchemas";
import { readBusinessHours } from "@/features/configuracion/helpers/businessHours";
import { cellOf } from "@/lib/geo/hex";
import { normalizeMexicanPhone } from "@/lib/phone";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { DeliveryDb } from "@/features/domicilio/services/deliveryDb";
import type {
  BusinessDetail,
  BusinessHowInput,
  BusinessStatus,
  DeliveryBusinessRow,
  NewBusinessInput,
  StartedBusiness,
  ZoneAtPoint,
  ZoneBusinesses,
} from "@/features/domicilio/interfaces/business";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";

const invalid = (message: string): ServiceResult<never> => ({ ok: false, error: { code: "validation", message } });

async function validation<T>(run: () => Promise<T>): Promise<{ value: T } | { message: string }> {
  try {
    return { value: await run() };
  } catch (error) {
    return { message: error instanceof Error ? error.message : "Revisa los datos." };
  }
}

export async function zoneAtPoint(db: DeliveryDb, point: { lat: number; lng: number }): Promise<ServiceResult<ZoneAtPoint | null>> {
  if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng)) return invalid("No pudimos leer la ubicación.");
  const zone = await zoneAt(db, point);
  return { ok: true, data: zone ? { id: zone.id, name: zone.name, municipio: zone.municipio } : null };
}

/**
 * Registers a business found on a visit. It is born in Tlaco's custody (the operator owns the account) because
 * most of these owners have no email; «Entregar cuenta» hands it over later. Nobody sees it until the permission is signed.
 */
export async function startBusiness(db: DeliveryDb, actorId: string, input: NewBusinessInput & { provisioningKey?: string }): Promise<ServiceResult<StartedBusiness>> {
  const checked = await validation(() => newBusinessSchema.validate(input, { stripUnknown: true }));
  if ("message" in checked) return invalid(checked.message);
  const values = checked.value;
  const giro = DELIVERY_GIROS.find((item) => item.key === values.giro);
  if (!giro) return invalid("Elige qué vende.");
  const zone = await zoneAt(db, input);
  if (!zone) return invalid("Ese punto está fuera de las zonas de reparto.");

  const { data: actor } = await db.from("profiles").select("email, display_name").eq("id", actorId).maybeSingle();
  if (!actor?.email) return invalid("Tu cuenta no tiene correo para guardar el negocio.");

  if (giro.catalogKey) await ensureCatalogTemplates(db);
  const provisioned = await provisionAssistedOnboarding(db as unknown as SupabaseClient<any>, actorId, {
    name: values.name,
    owner_email: actor.email,
    owner_name: actor.display_name ?? undefined,
    business_type: giro.businessType,
    catalog_template_key: giro.catalogKey ?? undefined,
    billing_mode: "configuration_limited",
    provisioning_key: input.provisioningKey,
    notes: `A domicilio: lo atiende ${values.contactName}. En custodia de Tlaco hasta entregarle su cuenta.`,
  });
  if (!provisioned.ok) return provisioned;
  const tenantId = provisioned.data.tenant_id;
  if (!tenantId) return { ok: false, error: { code: "internal", message: "No pudimos crear el negocio." } };

  const { data: existing } = await db.from("delivery_businesses").select("tenant_id").eq("tenant_id", tenantId).maybeSingle();
  if (!existing) {
    const { error } = await db.from("delivery_businesses").insert({
      tenant_id: tenantId,
      zone_id: zone.id,
      giro: giro.key,
      lat: input.lat,
      lng: input.lng,
      cell: cellOf(input),
      address_text: values.addressText,
      reference: values.reference || null,
      contact_name: values.contactName,
      contact_phone: values.contactPhone ? normalizeMexicanPhone(values.contactPhone) : null,
      served_hot: giro.servedHot,
      created_by: actorId,
    });
    if (error) return deliveryError(error);
  }

  // Custody: the operator already runs it, so there is no invitation to accept.
  await db.from("tenant_memberships").update({ status: "active", accepted_at: new Date().toISOString(), invitation_expires_at: null }).eq("tenant_id", tenantId).eq("user_id", actorId);
  // Shops sell what is on the counter: stock is never tracked, and the store stays hidden until the permission.
  await db.from("tenants").update({ public_store_enabled: false, accepting_orders: false }).eq("id", tenantId);
  const { data: products } = await db.from("products").update({ track_stock: false }).eq("tenant_id", tenantId).is("deleted_at", null).select("id, name, unit");
  const rows = (products ?? []) as Array<{ id: string; name: string; unit: string | null }>;
  if (rows.length) {
    const { error } = await db
      .from("delivery_product_details")
      .upsert(rows.map((product) => ({ product_id: product.id, tenant_id: tenantId, ...defaultSale(product) })), { onConflict: "product_id", ignoreDuplicates: true });
    if (error) return deliveryError(error);
  }

  if (input.requestId) {
    await db.from("delivery_business_requests").update({ tenant_id: tenantId, status: "agendado" }).or(`id.eq.${input.requestId},merged_into.eq.${input.requestId}`).is("tenant_id", null);
  }
  return { ok: true, data: { tenantId, productCount: rows.length } };
}

export async function getBusiness(db: DeliveryDb, tenantId: string): Promise<ServiceResult<BusinessDetail>> {
  const { data, error } = await db
    .from("delivery_businesses")
    .select("*, tenant:tenants(name, slug, site_slug, settings), zone:delivery_zones(name)")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) return deliveryError(error);
  if (!data) return { ok: false, error: { code: "not_found", message: "No encontramos este negocio." } };

  const [{ count: productCount }, { count: askedBy }] = await Promise.all([
    db.from("products").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId).eq("type", "product").eq("is_public", true).gt("price", 0).is("deleted_at", null),
    db.from("delivery_business_requests").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId),
  ]);
  const { tenant, zone, ...row } = data as DeliveryBusinessRow & { tenant: { name: string; slug: string; site_slug: string | null; settings: Record<string, unknown> | null }; zone: { name: string } };
  const hours = readBusinessHours(tenant.settings);
  return {
    ok: true,
    data: {
      ...row,
      name: tenant.name,
      slug: tenant.slug,
      siteSlug: tenant.site_slug,
      zoneName: zone.name,
      hours,
      productCount: productCount ?? 0,
      askedBy: askedBy ?? 0,
      missing: publishMissing({ hours, productCount: productCount ?? 0, permissionSigned: Boolean(row.permission_signed_at) }),
    },
  };
}

export async function saveBusinessHow(db: DeliveryDb, tenantId: string, input: BusinessHowInput): Promise<ServiceResult<null>> {
  const checked = await validation(() => businessHowFieldsSchema.validate(input, { stripUnknown: true }));
  if ("message" in checked) return invalid(checked.message);
  const fields = checked.value;
  const problem = hoursProblem(input.hours);
  if (problem) return invalid(problem);
  const hours = { mode: "weekly", days: input.hours.days.map((day) => ({ closed: Boolean(day.closed), ranges: day.closed ? [] : day.ranges.map(({ open, close }) => ({ open, close })) })) };

  const { data: tenant } = await db.from("tenants").select("settings").eq("id", tenantId).maybeSingle();
  if (!tenant) return { ok: false, error: { code: "not_found", message: "No encontramos este negocio." } };
  const { error } = await db
    .from("delivery_businesses")
    .update({ level: fields.level, pay_method: fields.payMethod, prep_minutes: fields.prepMinutes, served_hot: fields.servedHot, updated_at: new Date().toISOString() })
    .eq("tenant_id", tenantId);
  if (error) return deliveryError(error);
  const { error: hoursError } = await db.from("tenants").update({ settings: { ...(tenant.settings ?? {}), business_hours: hours } }).eq("id", tenantId);
  if (hoursError) return deliveryError(hoursError);
  return { ok: true, data: null };
}

/** Pause, resume or retire a business. Publishing for the first time only happens with the signed permission. */
export async function setBusinessStatus(db: DeliveryDb, tenantId: string, status: Exclude<BusinessStatus, "borrador">): Promise<ServiceResult<null>> {
  const { data: row } = await db.from("delivery_businesses").select("status, permission_signed_at").eq("tenant_id", tenantId).maybeSingle();
  if (!row) return { ok: false, error: { code: "not_found", message: "No encontramos este negocio." } };
  if (status !== "baja" && !row.permission_signed_at) return { ok: false, error: { code: "conflict", message: "Primero firma su permiso." } };
  const { error } = await db.from("delivery_businesses").update({ status, paused_until: null, updated_at: new Date().toISOString() }).eq("tenant_id", tenantId);
  if (error) return deliveryError(error);
  await db.from("tenants").update({ accepting_orders: status === "publicado", public_store_enabled: status !== "baja" }).eq("id", tenantId);
  return { ok: true, data: null };
}

/** Every zone with its businesses and how far it is from the minimum mix. */
export async function listBusinesses(db: DeliveryDb): Promise<ServiceResult<ZoneBusinesses[]>> {
  const [{ data: zones, error: zonesError }, { data: businesses, error }] = await Promise.all([
    db.from("delivery_zones").select("id, name, min_businesses").order("name"),
    db.from("delivery_businesses").select("tenant_id, zone_id, giro, level, status, tenant:tenants(name)").neq("status", "baja"),
  ]);
  if (zonesError || error) return deliveryError(zonesError ?? error);
  const rows = (businesses ?? []) as Array<{ tenant_id: string; zone_id: string; giro: string; level: BusinessDetail["level"]; status: BusinessStatus; tenant: { name: string } }>;
  const ids = rows.map((row) => row.tenant_id);
  const { data: products } = ids.length
    ? await db.from("products").select("tenant_id").in("tenant_id", ids).eq("type", "product").eq("is_public", true).gt("price", 0).is("deleted_at", null)
    : { data: [] };
  const counts = new Map<string, number>();
  for (const product of (products ?? []) as Array<{ tenant_id: string }>) counts.set(product.tenant_id, (counts.get(product.tenant_id) ?? 0) + 1);

  return {
    ok: true,
    data: ((zones ?? []) as Array<{ id: string; name: string; min_businesses: number | null }>).map((zone) => {
      const inZone = rows.filter((row) => row.zone_id === zone.id);
      return {
        zoneId: zone.id,
        zoneName: zone.name,
        readiness: zoneReadiness(inZone.filter((row) => row.status === "publicado").map((row) => row.giro), zone.min_businesses),
        businesses: inZone
          .map((row) => ({ tenantId: row.tenant_id, name: row.tenant.name, giro: row.giro, level: row.level, status: row.status, zoneId: row.zone_id, productCount: counts.get(row.tenant_id) ?? 0 }))
          .sort((a, b) => a.name.localeCompare(b.name, "es")),
      };
    }),
  };
}
