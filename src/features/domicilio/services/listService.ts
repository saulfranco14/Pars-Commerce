import "server-only";

import { repriceCart } from "@/features/checkout/services/cartPricingService";
import { removeLine, setLineQuantity } from "@/features/checkout/services/cartLineService";
import { MAX_PIECES, priceListLine, sameLine } from "@/features/domicilio/helpers/listLine";
import { defaultSale } from "@/features/domicilio/helpers/productSale";
import { deliveryDb, deliveryError } from "@/features/domicilio/services/deliveryDb";

import type { SaleSettings } from "@/features/domicilio/interfaces/business";
import type { ListBusiness, ListLine, ListLineInput, NeighborList } from "@/features/domicilio/interfaces/list";
import type { ChosenSpec, ProductSale, SoldBy } from "@/features/domicilio/interfaces/productSale";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";
import type { SupabaseClient } from "@supabase/supabase-js";

interface ItemRow {
  id: string;
  cart_id: string;
  product_id: string;
  quantity: number;
  price_snapshot: number | string;
  grams: number | null;
  money: number | string | null;
  specs: ChosenSpec[] | null;
  note: string | null;
  group_id: string | null;
}

const fail = (code: "not_found" | "validation" | "conflict", message: string): ServiceResult<never> => ({ ok: false, error: { code, message } });
const money = (value: number) => Math.round(value * 100) / 100;

async function saleOf(admin: SupabaseClient, product: { id: string; name: string; unit: string | null }): Promise<SaleSettings> {
  const { data } = await deliveryDb(admin).from("delivery_product_details").select("*").eq("product_id", product.id).maybeSingle();
  const row = data as ProductSale | null;
  if (!row) return defaultSale(product);
  return { sold_by: row.sold_by, gram_options: row.gram_options, by_money: row.by_money, weight_g: row.weight_g, specs: row.specs ?? [], allow_note: row.allow_note };
}

/** Adds what the neighbor picked; the same pick again only grows its quantity. */
export async function addToList(admin: SupabaseClient, owner: string, input: ListLineInput): Promise<ServiceResult<NeighborList>> {
  const db = deliveryDb(admin);
  const quantity = input.quantity ?? 1;
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_PIECES) return fail("validation", `Puedes pedir de 1 a ${MAX_PIECES}.`);

  const [{ data: business }, { data: tenant }] = await Promise.all([
    db.from("delivery_businesses").select("zone_id, status").eq("tenant_id", input.tenantId).maybeSingle(),
    db.from("tenants").select("public_store_enabled, accepting_orders").eq("id", input.tenantId).maybeSingle(),
  ]);
  if (business?.status !== "publicado" || !tenant?.public_store_enabled || !tenant.accepting_orders) return fail("conflict", "Este negocio no está recibiendo pedidos.");

  const { data: product } = await db
    .from("products")
    .select("id, name, unit, price, has_variants")
    .eq("id", input.productId)
    .eq("tenant_id", input.tenantId)
    .eq("is_public", true)
    .is("deleted_at", null)
    .maybeSingle();
  if (!product) return fail("not_found", "Este producto ya no está a la venta.");
  if (product.has_variants) return fail("conflict", "Este producto se pide en la tienda del negocio.");

  const priced = priceListLine(await saleOf(admin, product), Number(product.price), input);
  if (!priced.ok) return fail("validation", priced.message);

  const { data: carts } = await db.from("public_carts").select("id, tenant_id, public_cart_items(id)").eq("fingerprint_id", owner);
  const rows = (carts ?? []) as Array<{ id: string; tenant_id: string; public_cart_items: Array<{ id: string }> }>;
  let cartId = rows.find((cart) => cart.tenant_id === input.tenantId)?.id ?? null;
  if (!cartId) {
    const { data: zone } = await db.from("delivery_zones").select("max_list_stops").eq("id", business.zone_id).maybeSingle();
    const others = rows.filter((cart) => cart.public_cart_items.length > 0).length;
    if (zone && others >= zone.max_list_stops) return fail("conflict", `Tu lista ya tiene ${zone.max_list_stops} negocios. Pide esos primero.`);
    const { data: created, error } = await db.from("public_carts").insert({ tenant_id: input.tenantId, fingerprint_id: owner }).select("id").single();
    if (error) return deliveryError(error);
    cartId = created.id as string;
  }

  const { data: lines } = await db.from("public_cart_items").select("*").eq("cart_id", cartId).eq("product_id", product.id).is("group_id", null);
  const twin = ((lines ?? []) as ItemRow[]).find((line) => sameLine({ ...line, money: line.money === null ? null : Number(line.money), specs: line.specs ?? [] }, priced.line));
  const write = twin
    ? db.from("public_cart_items").update({ quantity: Math.min(MAX_PIECES, twin.quantity + quantity) }).eq("id", twin.id)
    : db.from("public_cart_items").insert({
        cart_id: cartId,
        product_id: product.id,
        quantity,
        price_snapshot: priced.line.unitPrice,
        list_unit_price: priced.line.unitPrice,
        grams: priced.line.grams,
        money: priced.line.money,
        specs: priced.line.specs,
        note: priced.line.note,
      });
  const { error } = await write;
  if (error) return deliveryError(error);
  return getList(admin, owner);
}

/** Every business in the neighbor's list with today's prices. */
export async function getList(admin: SupabaseClient, owner: string): Promise<ServiceResult<NeighborList>> {
  const db = deliveryDb(admin);
  const { data: carts, error } = await db.from("public_carts").select("id, tenant_id, created_at").eq("fingerprint_id", owner).order("created_at");
  if (error) return deliveryError(error);
  const cartRows = (carts ?? []) as Array<{ id: string; tenant_id: string }>;
  if (cartRows.length === 0) return { ok: true, data: { businesses: [], count: 0, total: 0 } };

  for (const cart of cartRows) {
    const repriced = await repriceCart(admin, { tenantId: cart.tenant_id, cartId: cart.id });
    if (!repriced.ok) return repriced;
  }

  const cartIds = cartRows.map((cart) => cart.id);
  const tenantIds = cartRows.map((cart) => cart.tenant_id);
  const { data: items } = await db.from("public_cart_items").select("*").in("cart_id", cartIds).order("added_at");
  const itemRows = (items ?? []) as ItemRow[];
  const productIds = [...new Set(itemRows.map((item) => item.product_id))];
  const [{ data: products }, { data: details }, { data: tenants }] = await Promise.all([
    productIds.length ? db.from("products").select("id, name, image_url").in("id", productIds) : { data: [] },
    productIds.length ? db.from("delivery_product_details").select("product_id, sold_by").in("product_id", productIds) : { data: [] },
    db.from("tenants").select("id, name, site_slug, logo_url, theme_color").in("id", tenantIds),
  ]);
  const productById = new Map(((products ?? []) as Array<{ id: string; name: string; image_url: string | null }>).map((row) => [row.id, row]));
  const soldBy = new Map(((details ?? []) as Array<{ product_id: string; sold_by: SoldBy }>).map((row) => [row.product_id, row.sold_by]));
  const tenantById = new Map(((tenants ?? []) as Array<{ id: string; name: string; site_slug: string | null; logo_url: string | null; theme_color: string | null }>).map((row) => [row.id, row]));

  const businesses: ListBusiness[] = [];
  for (const cart of cartRows) {
    const tenant = tenantById.get(cart.tenant_id);
    const lines: ListLine[] = itemRows
      .filter((item) => item.cart_id === cart.id)
      .map((item) => ({
        id: item.id,
        productId: item.product_id,
        name: productById.get(item.product_id)?.name ?? "Producto",
        imageUrl: productById.get(item.product_id)?.image_url ?? null,
        soldBy: soldBy.get(item.product_id) ?? (item.grams ? "kilo" : "pieza"),
        quantity: item.quantity,
        grams: item.grams,
        money: item.money === null ? null : Number(item.money),
        specs: item.specs ?? [],
        note: item.note,
        total: money(Number(item.price_snapshot) * item.quantity),
      }));
    if (!tenant || lines.length === 0) continue;
    businesses.push({
      tenantId: cart.tenant_id,
      cartId: cart.id,
      name: tenant.name,
      siteSlug: tenant.site_slug,
      logoUrl: tenant.logo_url,
      color: tenant.theme_color,
      lines,
      subtotal: money(lines.reduce((sum, line) => sum + line.total, 0)),
    });
  }
  return {
    ok: true,
    data: {
      businesses,
      count: businesses.reduce((sum, business) => sum + business.lines.length, 0),
      total: money(businesses.reduce((sum, business) => sum + business.subtotal, 0)),
    },
  };
}

async function ownedLine(admin: SupabaseClient, owner: string, itemId: string): Promise<{ cartId: string } | null> {
  const { data } = await deliveryDb(admin).from("public_cart_items").select("cart_id, public_carts!inner(fingerprint_id)").eq("id", itemId).eq("public_carts.fingerprint_id", owner).maybeSingle();
  return data ? { cartId: data.cart_id as string } : null;
}

export async function setListQuantity(admin: SupabaseClient, owner: string, itemId: string, quantity: number): Promise<ServiceResult<NeighborList>> {
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > MAX_PIECES) return fail("validation", `Puedes pedir de 1 a ${MAX_PIECES}.`);
  const line = await ownedLine(admin, owner, itemId);
  if (!line) return fail("not_found", "Ese producto ya no está en tu lista.");
  const result = await setLineQuantity(admin, { cartId: line.cartId, itemId, quantity });
  if (!result.ok) return result;
  return getList(admin, owner);
}

export async function removeFromList(admin: SupabaseClient, owner: string, itemId: string): Promise<ServiceResult<NeighborList>> {
  const line = await ownedLine(admin, owner, itemId);
  if (line) {
    const result = await removeLine(admin, { cartId: line.cartId, itemId });
    if (!result.ok) return result;
  }
  return getList(admin, owner);
}
