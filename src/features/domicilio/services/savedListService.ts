import "server-only";

import { priceListLine } from "@/features/domicilio/helpers/listLine";
import { defaultSale } from "@/features/domicilio/helpers/productSale";
import { findCustomer, ensureCustomer } from "@/features/domicilio/services/customerService";
import { deliveryDb, deliveryError } from "@/features/domicilio/services/deliveryDb";
import { addToList } from "@/features/domicilio/services/listService";
import { num } from "@/features/domicilio/services/requestView";
import { requestByToken } from "@/features/domicilio/services/trackingService";

import type { SaleSettings } from "@/features/domicilio/interfaces/business";
import type { SavedList } from "@/features/domicilio/interfaces/savedList";
import type { ChosenSpec, ProductSale } from "@/features/domicilio/interfaces/productSale";
import type { IfMissing } from "@/features/domicilio/interfaces/request";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";
import type { SupabaseClient } from "@supabase/supabase-js";

interface SavedItemRow {
  id: string;
  list_id: string;
  tenant_id: string;
  product_id: string;
  quantity: number;
  if_missing: IfMissing;
  grams: number | null;
  money: number | string | null;
  specs: ChosenSpec[] | null;
  note: string | null;
  unit_price: number | string | null;
}

const fail = (code: "not_found" | "validation" | "conflict", message: string): ServiceResult<never> => ({ ok: false, error: { code, message } });
const cents = (value: number) => Math.round(value * 100) / 100;

/** V20 «¿La guardo como tu lista?»: what arrived, with its weight, choices and note. */
export async function saveFromRequest(admin: SupabaseClient, owner: string, token: string, name = "Lo de siempre"): Promise<ServiceResult<{ id: string }>> {
  const request = await requestByToken(admin, token);
  if (!request || request.status !== "entregado") return fail("not_found", "Este pedido todavía no se entrega.");
  const customer = await ensureCustomer(admin, owner);
  if (!customer.ok) return customer;
  if (request.customer_id && request.customer_id !== customer.data.id) return fail("not_found", "Este pedido no es de este teléfono.");
  const db = deliveryDb(admin);
  const { data: items } = await db
    .from("delivery_stop_items")
    .select("product_id, quantity, if_missing, grams, money, specs, note, final_unit_price, delivery_stops!inner(tenant_id, request_id)")
    .eq("delivery_stops.request_id", request.id)
    .eq("status", "comprado");
  const rows = (items ?? []) as Array<{ product_id: string; quantity: number; if_missing: IfMissing; grams: number | null; money: number | string | null; specs: ChosenSpec[]; note: string | null; final_unit_price: number | string; delivery_stops: { tenant_id: string } }>;
  if (!rows.length) return fail("conflict", "No llegó nada que guardar.");
  const { data: list, error } = await db.from("delivery_saved_lists").insert({ customer_id: customer.data.id, name }).select("id").single();
  if (error) return deliveryError(error);
  const { error: itemsError } = await db.from("delivery_saved_list_items").insert(
    rows.map((row) => ({
      list_id: list.id,
      tenant_id: row.delivery_stops.tenant_id,
      product_id: row.product_id,
      quantity: row.quantity,
      if_missing: row.if_missing,
      grams: row.grams,
      money: row.money,
      specs: row.specs ?? [],
      note: row.note,
      unit_price: row.final_unit_price,
    })),
  );
  if (itemsError) return deliveryError(itemsError);
  return { ok: true, data: { id: list.id as string } };
}

async function salesOf(admin: SupabaseClient, productIds: string[]): Promise<Map<string, ProductSale>> {
  if (!productIds.length) return new Map();
  const { data } = await deliveryDb(admin).from("delivery_product_details").select("*").in("product_id", productIds);
  return new Map(((data ?? []) as ProductSale[]).map((row) => [row.product_id, row]));
}

/** V21: each saved list with what it costs today and what changed price. */
export async function listSaved(admin: SupabaseClient, owner: string): Promise<SavedList[]> {
  const customer = await findCustomer(admin, owner);
  if (!customer) return [];
  const db = deliveryDb(admin);
  const { data: lists } = await db.from("delivery_saved_lists").select("id, name").eq("customer_id", customer.id).order("created_at", { ascending: false });
  const listRows = (lists ?? []) as Array<{ id: string; name: string }>;
  if (!listRows.length) return [];
  const { data: items } = await db.from("delivery_saved_list_items").select("*").in("list_id", listRows.map((list) => list.id));
  const itemRows = (items ?? []) as SavedItemRow[];
  const productIds = [...new Set(itemRows.map((item) => item.product_id))];
  const tenantIds = [...new Set(itemRows.map((item) => item.tenant_id))];
  const [{ data: products }, { data: tenants }, sales] = await Promise.all([
    productIds.length ? db.from("products").select("id, name, unit, price, is_public, deleted_at").in("id", productIds) : { data: [] },
    tenantIds.length ? db.from("tenants").select("id, name, logo_url, theme_color").in("id", tenantIds) : { data: [] },
    salesOf(admin, productIds),
  ]);
  const productById = new Map(((products ?? []) as Array<{ id: string; name: string; unit: string | null; price: number; is_public: boolean; deleted_at: string | null }>).map((row) => [row.id, row]));
  const tenantById = new Map(((tenants ?? []) as Array<{ id: string; name: string; logo_url: string | null; theme_color: string | null }>).map((row) => [row.id, row]));

  return listRows.map((list) => {
    const own = itemRows.filter((item) => item.list_id === list.id);
    const changes: string[] = [];
    let total = 0;
    let available = 0;
    for (const item of own) {
      const product = productById.get(item.product_id);
      if (!product?.is_public || product.deleted_at) continue;
      const sale: SaleSettings = sales.get(item.product_id) ?? defaultSale(product);
      const priced = priceListLine(sale, Number(product.price), { grams: item.grams, money: item.money === null ? null : num(item.money), specs: item.specs ?? [], note: item.note });
      if (!priced.ok) continue;
      available += 1;
      total += priced.line.unitPrice * item.quantity;
      if (item.unit_price !== null && item.money === null && Math.abs(priced.line.unitPrice - num(item.unit_price)) >= 0.01) {
        changes.push(`${product.name} ${priced.line.unitPrice > num(item.unit_price) ? "subió" : "bajó"} de $${num(item.unit_price)} a $${priced.line.unitPrice}.`);
      }
    }
    const businesses = [...new Set(own.map((item) => item.tenant_id))].map((id) => tenantById.get(id)).filter(Boolean) as Array<{ id: string; name: string; logo_url: string | null; theme_color: string | null }>;
    return {
      id: list.id,
      name: list.name,
      summary: own.map((item) => productById.get(item.product_id)?.name).filter(Boolean).slice(0, 4).join(", "),
      businesses: businesses.map((business) => ({ tenantId: business.id, name: business.name, logoUrl: business.logo_url, color: business.theme_color })),
      products: own.length,
      available,
      total: cents(total),
      changes,
    };
  });
}

/** «Repetir»: every line goes back into the list at today's price; the list page shows the result. */
export async function repeatSaved(admin: SupabaseClient, owner: string, listId: string): Promise<ServiceResult<{ added: number; skipped: number }>> {
  const customer = await findCustomer(admin, owner);
  if (!customer) return fail("not_found", "No encontramos esa lista.");
  const db = deliveryDb(admin);
  const { data: list } = await db.from("delivery_saved_lists").select("id").eq("id", listId).eq("customer_id", customer.id).maybeSingle();
  if (!list) return fail("not_found", "No encontramos esa lista.");
  const { data: items } = await db.from("delivery_saved_list_items").select("*").eq("list_id", listId);
  let added = 0;
  let skipped = 0;
  for (const item of (items ?? []) as SavedItemRow[]) {
    const result = await addToList(admin, owner, {
      tenantId: item.tenant_id,
      productId: item.product_id,
      quantity: item.quantity,
      grams: item.grams,
      money: item.money === null ? null : num(item.money),
      specs: item.specs ?? [],
      note: item.note,
    });
    if (result.ok) added += 1;
    else skipped += 1;
  }
  if (!added) return fail("conflict", "Ninguno de esos productos está disponible ahora.");
  return { ok: true, data: { added, skipped } };
}

export async function deleteSaved(admin: SupabaseClient, owner: string, listId: string): Promise<ServiceResult<null>> {
  const customer = await findCustomer(admin, owner);
  if (!customer) return fail("not_found", "No encontramos esa lista.");
  const { error } = await deliveryDb(admin).from("delivery_saved_lists").delete().eq("id", listId).eq("customer_id", customer.id);
  if (error) return deliveryError(error);
  return { ok: true, data: null };
}
