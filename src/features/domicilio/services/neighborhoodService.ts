import "server-only";

import { cache } from "react";

import { createAdminClient } from "@/lib/supabase/admin";
import { readBusinessHours } from "@/features/configuracion/helpers/businessHours";
import { DELIVERY_GIROS, giroLabel } from "@/features/domicilio/constants/deliveryGiros";
import { deliveryHours, openStatus, weekRows } from "@/features/domicilio/helpers/openStatus";
import { isOwnPhoto, realPhoto } from "@/features/domicilio/helpers/photo";
import { defaultSale } from "@/features/domicilio/helpers/productSale";
import { deliveryDb } from "@/features/domicilio/services/deliveryDb";
import { COURIER_JOIN_PATH, DOMICILIO_PATH, giroPath, municipioPath, zonePath } from "@/features/domicilio/constants/routes";
import { isGiroIndexable, isZoneIndexable } from "@/features/domicilio/helpers/zoneReadiness";

import type { ProductSale } from "@/features/domicilio/interfaces/productSale";
import type { DeliveryWindow } from "@/features/domicilio/interfaces/zone";
import type {
  GiroTile,
  NeighborBusiness,
  PopularProduct,
  StorePage,
  StoreProduct,
  ZonePage,
  ZoneRef,
  ZoneSearchResult,
  ZoneSummary,
} from "@/features/domicilio/interfaces/neighborhood";

const POPULAR_DAYS = 30;
const POPULAR_COUNT = 12;
const ZONE_COLUMNS = "id, name, slug, municipio, municipio_slug, status, pause_message, max_list_stops, windows, center_lat, center_lng";
const BUSINESS_COLUMNS =
  "tenant_id, zone_id, giro, address_text, reference, lat, lng, prep_minutes, created_at, tenants!inner(name, site_slug, logo_url, theme_color, settings, accepting_orders, public_store_enabled)";
const PRODUCT_COLUMNS = "id, tenant_id, name, description, price, unit, image_url, subcatalog_id, created_at";

interface ZoneRow {
  id: string;
  name: string;
  slug: string;
  municipio: string;
  municipio_slug: string;
  status: ZoneRef["status"];
  pause_message: string | null;
  max_list_stops: number;
  windows: DeliveryWindow[];
  center_lat: number;
  center_lng: number;
}

interface BusinessRow {
  tenant_id: string;
  zone_id: string;
  giro: string;
  address_text: string;
  reference: string | null;
  lat: number;
  lng: number;
  prep_minutes: number;
  created_at: string;
  tenants: {
    name: string;
    site_slug: string | null;
    logo_url: string | null;
    theme_color: string | null;
    settings: Record<string, unknown> | null;
    accepting_orders: boolean | null;
    public_store_enabled: boolean;
  };
}

interface ProductRow {
  id: string;
  tenant_id: string;
  name: string;
  description: string | null;
  price: number | string;
  unit: string | null;
  image_url: string | null;
  subcatalog_id: string | null;
  created_at: string;
}

const db = () => deliveryDb(createAdminClient());

const toZone = (row: ZoneRow): ZoneRef => ({
  id: row.id,
  name: row.name,
  slug: row.slug,
  municipio: row.municipio,
  municipioSlug: row.municipio_slug,
  status: row.status,
  pauseMessage: row.pause_message,
  maxListStops: row.max_list_stops,
  center: { lat: row.center_lat, lng: row.center_lng },
  deliveryHours: deliveryHours(row.windows),
});

function toBusiness(row: BusinessRow, cover: string | null, now: Date): NeighborBusiness {
  return {
    tenantId: row.tenant_id,
    name: row.tenants.name,
    siteSlug: row.tenants.site_slug ?? "",
    logoUrl: row.tenants.logo_url,
    color: row.tenants.theme_color,
    giro: row.giro,
    giroLabel: giroLabel(row.giro),
    coverUrl: cover,
    addressText: row.address_text,
    reference: row.reference,
    lat: row.lat,
    lng: row.lng,
    prepMinutes: row.prep_minutes,
    status: openStatus(readBusinessHours(row.tenants.settings), row.tenants.accepting_orders !== false, now),
    since: row.created_at,
  };
}

function toProduct(row: ProductRow, details: Map<string, ProductSale>): StoreProduct {
  const sale = details.get(row.id);
  return {
    id: row.id,
    tenantId: row.tenant_id,
    name: row.name,
    description: row.description,
    price: Number(row.price),
    imageUrl: realPhoto(row.image_url),
    subcatalogId: row.subcatalog_id,
    sale: sale
      ? { sold_by: sale.sold_by, gram_options: sale.gram_options, by_money: sale.by_money, weight_g: sale.weight_g, specs: sale.specs ?? [], allow_note: sale.allow_note }
      : defaultSale(row),
  };
}

/** Published, visible businesses: the only ones a neighbor ever sees. */
async function publishedBusinesses(filter: { zoneId?: string; siteSlug?: string }): Promise<BusinessRow[]> {
  let query = db().from("delivery_businesses").select(BUSINESS_COLUMNS).eq("status", "publicado").eq("tenants.public_store_enabled", true);
  if (filter.zoneId) query = query.eq("zone_id", filter.zoneId);
  if (filter.siteSlug) query = query.eq("tenants.site_slug", filter.siteSlug);
  const { data } = await query.order("created_at");
  return ((data ?? []) as BusinessRow[]).filter((row) => row.tenants.site_slug);
}

async function productsOf(tenantIds: string[]): Promise<{ products: StoreProduct[]; byTenant: Map<string, StoreProduct[]> }> {
  if (tenantIds.length === 0) return { products: [], byTenant: new Map() };
  const [{ data: rows }, { data: details }] = await Promise.all([
    db().from("products").select(PRODUCT_COLUMNS).in("tenant_id", tenantIds).eq("is_public", true).eq("has_variants", false).is("deleted_at", null).order("created_at"),
    db().from("delivery_product_details").select("*").in("tenant_id", tenantIds),
  ]);
  const sales = new Map(((details ?? []) as ProductSale[]).map((row) => [row.product_id, row]));
  const products = ((rows ?? []) as ProductRow[]).map((row) => toProduct(row, sales));
  const byTenant = new Map<string, StoreProduct[]>();
  for (const product of products) byTenant.set(product.tenantId, [...(byTenant.get(product.tenantId) ?? []), product]);
  return { products, byTenant };
}

function coverOf(products: StoreProduct[] | undefined): string | null {
  const photos = (products ?? []).flatMap((product) => (product.imageUrl ? [product.imageUrl] : []));
  return photos.find(isOwnPhoto) ?? photos[0] ?? null;
}

/** What the zone ordered most in the last month; products with a photo fill the rest. */
async function popularIn(products: StoreProduct[], businesses: NeighborBusiness[]): Promise<PopularProduct[]> {
  const since = new Date(Date.now() - POPULAR_DAYS * 86_400_000).toISOString();
  const { data } = businesses.length
    ? await db()
        .from("order_items")
        .select("product_id, quantity, orders!inner(tenant_id, created_at, status)")
        .in("orders.tenant_id", businesses.map((business) => business.tenantId))
        .gte("orders.created_at", since)
        .neq("orders.status", "cancelled")
        .limit(5000)
    : { data: [] };
  const sold = new Map<string, number>();
  for (const row of (data ?? []) as Array<{ product_id: string | null; quantity: number }>) {
    if (row.product_id) sold.set(row.product_id, (sold.get(row.product_id) ?? 0) + Number(row.quantity));
  }
  const byTenant = new Map(businesses.map((business) => [business.tenantId, business]));
  const seenPerBusiness = new Map<string, number>();
  return products
    .filter((product) => product.imageUrl && byTenant.has(product.tenantId))
    .sort((left, right) => (sold.get(right.id) ?? 0) - (sold.get(left.id) ?? 0))
    // At most two per business, so one big shop does not fill the row.
    .filter((product) => {
      const seen = seenPerBusiness.get(product.tenantId) ?? 0;
      seenPerBusiness.set(product.tenantId, seen + 1);
      return seen < 2;
    })
    .slice(0, POPULAR_COUNT)
    .map((product) => {
      const business = byTenant.get(product.tenantId)!;
      return { ...product, businessName: business.name, businessLogoUrl: business.logoUrl, businessColor: business.color, siteSlug: business.siteSlug };
    });
}

function girosOf(businesses: NeighborBusiness[]): GiroTile[] {
  return DELIVERY_GIROS.flatMap((giro) => {
    const inGiro = businesses.filter((business) => business.giro === giro.key);
    if (inGiro.length === 0) return [];
    return [{ key: giro.key, slug: giro.slug, label: giro.label, imageUrl: inGiro.find((business) => business.coverUrl)?.coverUrl ?? null, count: inGiro.length }];
  });
}

export const getZone = cache(async (municipioSlug: string, zoneSlug: string): Promise<ZoneRef | null> => {
  const { data } = await db().from("delivery_zones").select(ZONE_COLUMNS).eq("municipio_slug", municipioSlug).eq("slug", zoneSlug).maybeSingle();
  return data ? toZone(data as ZoneRow) : null;
});

export const getZoneById = cache(async (zoneId: string): Promise<ZoneRef | null> => {
  if (!/^[0-9a-f-]{36}$/i.test(zoneId)) return null;
  const { data } = await db().from("delivery_zones").select(ZONE_COLUMNS).eq("id", zoneId).maybeSingle();
  return data ? toZone(data as ZoneRow) : null;
});

/** Every zone with how many businesses a neighbor can order from. */
export const listZones = cache(async (): Promise<ZoneSummary[]> => {
  const [{ data: zones }, businesses] = await Promise.all([db().from("delivery_zones").select(ZONE_COLUMNS).order("municipio").order("name"), publishedBusinesses({})]);
  return ((zones ?? []) as ZoneRow[]).map((row) => ({ ...toZone(row), businessCount: businesses.filter((business) => business.zone_id === row.id).length }));
});

export const getZonePage = cache(async (municipioSlug: string, zoneSlug: string): Promise<ZonePage | null> => {
  const zone = await getZone(municipioSlug, zoneSlug);
  if (!zone) return null;
  const now = new Date();
  const rows = await publishedBusinesses({ zoneId: zone.id });
  const { products, byTenant } = await productsOf(rows.map((row) => row.tenant_id));
  const businesses = rows
    .map((row) => toBusiness(row, coverOf(byTenant.get(row.tenant_id)), now))
    .sort((left, right) => Number(right.status.open) - Number(left.status.open));
  return { zone, businesses, popular: await popularIn(products, businesses), giros: girosOf(businesses) };
});

export const getStorePage = cache(async (siteSlug: string): Promise<StorePage | null> => {
  const [row] = await publishedBusinesses({ siteSlug });
  if (!row) return null;
  const [{ data: zone }, { products, byTenant }, { data: subcatalogs }] = await Promise.all([
    db().from("delivery_zones").select(ZONE_COLUMNS).eq("id", row.zone_id).single(),
    productsOf([row.tenant_id]),
    db().from("product_subcatalogs").select("id, name").eq("tenant_id", row.tenant_id).order("created_at"),
  ]);
  const now = new Date();
  const hours = readBusinessHours(row.tenants.settings);
  const used = new Set(products.map((product) => product.subcatalogId));
  return {
    business: toBusiness(row, coverOf(byTenant.get(row.tenant_id)), now),
    zone: toZone(zone as ZoneRow),
    products,
    subcatalogs: ((subcatalogs ?? []) as Array<{ id: string; name: string }>).filter((item) => used.has(item.id)),
    hours,
    week: weekRows(hours, now),
    photos: [...new Set(products.flatMap((product) => (product.imageUrl ? [product.imageUrl] : [])))].slice(0, 6),
  };
});

const searchable = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/** «pollo», «tortillas», «Doña Leti»: products and businesses of one zone, accents ignored. */
export async function searchZone(zoneId: string, query: string): Promise<ZoneSearchResult> {
  const words = searchable(query).trim().split(/\s+/).filter((word) => word.length >= 2).map((word) => word.replace(/s$/, ""));
  if (words.length === 0) return { products: [], businesses: [] };
  const { data: zone } = await db().from("delivery_zones").select("municipio_slug, slug").eq("id", zoneId).maybeSingle();
  const page = zone ? await getZonePage(zone.municipio_slug, zone.slug) : null;
  if (!page) return { products: [], businesses: [] };
  const { products } = await productsOf(page.businesses.map((business) => business.tenantId));
  const byTenant = new Map(page.businesses.map((business) => [business.tenantId, business]));
  const matches = (text: string) => words.every((word) => searchable(text).includes(word));
  return {
    businesses: page.businesses.filter((business) => matches(`${business.name} ${business.giroLabel}`)),
    products: products
      .filter((product) => matches(`${product.name} ${product.description ?? ""}`))
      .slice(0, 30)
      .map((product) => {
        const business = byTenant.get(product.tenantId)!;
        return { ...product, businessName: business.name, businessLogoUrl: business.logoUrl, businessColor: business.color, siteSlug: business.siteSlug };
      }),
  };
}

/** Public pages worth listing for search engines: zones with 5 businesses, giros with 3. */
export async function neighborSitemapPaths(): Promise<string[]> {
  const [zones, businesses] = await Promise.all([listZones(), publishedBusinesses({})]);
  const paths = [DOMICILIO_PATH, COURIER_JOIN_PATH];
  for (const municipio of new Set(zones.filter((zone) => isZoneIndexable(zone.businessCount)).map((zone) => zone.municipioSlug))) paths.push(municipioPath(municipio));
  for (const zone of zones) {
    const inZone = businesses.filter((business) => business.zone_id === zone.id);
    if (isZoneIndexable(inZone.length)) paths.push(zonePath(zone.municipioSlug, zone.slug));
    for (const giro of DELIVERY_GIROS) {
      if (isGiroIndexable(inZone.filter((business) => business.giro === giro.key).length)) paths.push(giroPath(zone.municipioSlug, zone.slug, giro.slug));
    }
  }
  return paths;
}
