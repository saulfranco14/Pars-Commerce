import "server-only";

import { createHash } from "crypto";

import { deliveryDb, deliveryError } from "@/features/domicilio/services/deliveryDb";
import { zoneAt } from "@/features/domicilio/services/zoneService";
import { addressSchema, profileSchema } from "@/features/domicilio/validations/checkoutSchemas";
import { normalizeMexicanPhone } from "@/lib/phone";
import { cellOf } from "@/lib/geo/hex";

import type { AddressInput, NeighborProfile, SavedAddress } from "@/features/domicilio/interfaces/checkout";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";
import type { SupabaseClient } from "@supabase/supabase-js";

interface CustomerRow {
  id: string;
  phone_e164: string | null;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  news_opt_in: boolean;
}

interface AddressRow {
  id: string;
  kind: SavedAddress["kind"];
  label: string;
  address_text: string;
  reference: string;
  lat: number;
  lng: number;
  recipient_name: string;
  recipient_phone: string;
  is_default: boolean;
}

const fail = (code: "not_found" | "validation" | "conflict", message: string): ServiceResult<never> => ({ ok: false, error: { code, message } });

/** Ten digits for the form; the database keeps +52. */
export const localPhone = (e164: string | null) => (e164 ?? "").replace(/^\+52/, "");

/** The device is the neighbor: its list key, hashed, names their profile. Nothing else opens it. */
const sessionHash = (owner: string) => createHash("sha256").update(`delivery-customer:${owner}`).digest("hex");

export async function findCustomer(admin: SupabaseClient, owner: string): Promise<CustomerRow | null> {
  const { data } = await deliveryDb(admin).from("delivery_customers").select("id, phone_e164, first_name, last_name, email, news_opt_in").eq("session_hash", sessionHash(owner)).maybeSingle();
  return (data as CustomerRow | null) ?? null;
}

export async function ensureCustomer(admin: SupabaseClient, owner: string): Promise<ServiceResult<CustomerRow>> {
  const found = await findCustomer(admin, owner);
  if (found) {
    await deliveryDb(admin).from("delivery_customers").update({ last_seen_at: new Date().toISOString() }).eq("id", found.id);
    return { ok: true, data: found };
  }
  const { data, error } = await deliveryDb(admin)
    .from("delivery_customers")
    .upsert({ session_hash: sessionHash(owner) }, { onConflict: "session_hash" })
    .select("id, phone_e164, first_name, last_name, email, news_opt_in")
    .single();
  if (error) return deliveryError(error);
  return { ok: true, data: data as CustomerRow };
}

export function toProfile(row: CustomerRow | null): NeighborProfile | null {
  if (!row?.first_name || !row.phone_e164) return null;
  return { firstName: row.first_name, lastName: row.last_name ?? "", phone: localPhone(row.phone_e164), email: row.email ?? "", newsOptIn: row.news_opt_in };
}

export async function saveProfile(admin: SupabaseClient, owner: string, input: NeighborProfile): Promise<ServiceResult<NeighborProfile>> {
  const values = await profileSchema.validate(input).catch((err: Error) => err);
  if (values instanceof Error) return fail("validation", values.message);
  const customer = await ensureCustomer(admin, owner);
  if (!customer.ok) return customer;
  const { error } = await deliveryDb(admin)
    .from("delivery_customers")
    .update({
      first_name: values.firstName.trim(),
      last_name: values.lastName?.trim() || null,
      phone_e164: normalizeMexicanPhone(values.phone),
      email: values.email?.trim() || null,
      news_opt_in: Boolean(values.newsOptIn),
    })
    .eq("id", customer.data.id);
  if (error) return deliveryError(error);
  return { ok: true, data: toProfile(await findCustomer(admin, owner))! };
}

/** «Eliminar mis datos»: the profile, its addresses and favorites go; requests keep what the law asks. */
export async function forgetCustomer(admin: SupabaseClient, owner: string): Promise<ServiceResult<null>> {
  const { error } = await deliveryDb(admin).from("delivery_customers").delete().eq("session_hash", sessionHash(owner));
  if (error) return deliveryError(error);
  return { ok: true, data: null };
}

const toAddress = (row: AddressRow): SavedAddress => ({
  id: row.id,
  kind: row.kind,
  label: row.label,
  text: row.address_text,
  reference: row.reference,
  lat: row.lat,
  lng: row.lng,
  recipientName: row.recipient_name,
  recipientPhone: localPhone(row.recipient_phone),
  isDefault: row.is_default,
});

export async function listAddresses(admin: SupabaseClient, customerId: string): Promise<SavedAddress[]> {
  const { data } = await deliveryDb(admin).from("delivery_addresses").select("*").eq("customer_id", customerId).order("is_default", { ascending: false }).order("created_at");
  return ((data ?? []) as AddressRow[]).map(toAddress);
}

export async function saveAddress(admin: SupabaseClient, owner: string, input: AddressInput): Promise<ServiceResult<SavedAddress>> {
  const values = await addressSchema.validate(input).catch((err: Error) => err);
  if (values instanceof Error) return fail("validation", values.message);
  if (!Number.isFinite(input.lat) || !Number.isFinite(input.lng)) return fail("validation", "Marca en el mapa dónde es.");
  const zone = await zoneAt(deliveryDb(admin), input);
  if (!zone) return fail("conflict", "Aún no llegamos a esa dirección.");
  const customer = await ensureCustomer(admin, owner);
  if (!customer.ok) return customer;
  const db = deliveryDb(admin);
  const { count } = await db.from("delivery_addresses").select("id", { count: "exact", head: true }).eq("customer_id", customer.data.id);
  const isDefault = values.isDefault || !count;
  if (isDefault) await db.from("delivery_addresses").update({ is_default: false }).eq("customer_id", customer.data.id);
  const { data, error } = await db
    .from("delivery_addresses")
    .insert({
      customer_id: customer.data.id,
      kind: values.kind,
      label: values.label.trim(),
      address_text: `${values.street.trim()} ${values.number.trim()}, ${values.colonia.trim()}`,
      reference: values.reference.trim(),
      lat: input.lat,
      lng: input.lng,
      cell: cellOf(input),
      recipient_name: values.recipientName.trim(),
      recipient_phone: normalizeMexicanPhone(values.recipientPhone),
      is_default: isDefault,
    })
    .select("*")
    .single();
  if (error) return deliveryError(error);
  await db.from("delivery_customers").update({ zone_id: zone.id }).eq("id", customer.data.id);
  return { ok: true, data: toAddress(data as AddressRow) };
}

export async function deleteAddress(admin: SupabaseClient, owner: string, addressId: string): Promise<ServiceResult<null>> {
  const customer = await findCustomer(admin, owner);
  if (!customer) return fail("not_found", "No encontramos esa dirección.");
  const { error } = await deliveryDb(admin).from("delivery_addresses").delete().eq("id", addressId).eq("customer_id", customer.id);
  if (error) return deliveryError(error);
  return { ok: true, data: null };
}

export async function ownedAddress(admin: SupabaseClient, customerId: string, addressId: string): Promise<SavedAddress | null> {
  const { data } = await deliveryDb(admin).from("delivery_addresses").select("*").eq("id", addressId).eq("customer_id", customerId).maybeSingle();
  return data ? toAddress(data as AddressRow) : null;
}

/** «Mis negocios»: a heart on the store. */
export async function toggleFavorite(admin: SupabaseClient, owner: string, tenantId: string): Promise<ServiceResult<{ favorite: boolean }>> {
  const customer = await ensureCustomer(admin, owner);
  if (!customer.ok) return customer;
  const db = deliveryDb(admin);
  const { data: business } = await db.from("delivery_businesses").select("status").eq("tenant_id", tenantId).maybeSingle();
  if (business?.status !== "publicado") return fail("not_found", "Este negocio ya no está en Tlaco.");
  const { data: existing } = await db.from("delivery_favorites").select("tenant_id").eq("customer_id", customer.data.id).eq("tenant_id", tenantId).maybeSingle();
  const { error } = existing
    ? await db.from("delivery_favorites").delete().eq("customer_id", customer.data.id).eq("tenant_id", tenantId)
    : await db.from("delivery_favorites").insert({ customer_id: customer.data.id, tenant_id: tenantId });
  if (error) return deliveryError(error);
  return { ok: true, data: { favorite: !existing } };
}

export async function favoriteIds(admin: SupabaseClient, owner: string): Promise<string[]> {
  const customer = await findCustomer(admin, owner);
  if (!customer) return [];
  const { data } = await deliveryDb(admin).from("delivery_favorites").select("tenant_id").eq("customer_id", customer.id).order("created_at");
  return ((data ?? []) as Array<{ tenant_id: string }>).map((row) => row.tenant_id);
}
