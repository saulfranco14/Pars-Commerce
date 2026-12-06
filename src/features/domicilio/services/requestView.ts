import "server-only";

import { deliveryDb } from "@/features/domicilio/services/deliveryDb";

import type { ChosenSpec } from "@/features/domicilio/interfaces/productSale";
import type { IfMissing } from "@/features/domicilio/interfaces/request";
import type { StopItemStatus, StopStatus, TrackedItem } from "@/features/domicilio/interfaces/tracking";
import type { SupabaseClient } from "@supabase/supabase-js";

const TOKEN = /^[0-9a-f]{64}$/;

/** One row of delivery_requests as the views read it. */
export interface RequestRow {
  id: string;
  number: number;
  public_token: string;
  delivery_code: string;
  code_attempts: number;
  zone_id: string;
  customer_id: string | null;
  mode: "domicilio" | "recoger";
  status: string;
  contact_name: string;
  contact_phone: string;
  recipient_name: string | null;
  recipient_phone: string | null;
  address_text: string | null;
  address_reference: string | null;
  lat: number | null;
  lng: number | null;
  scheduled_for: string | null;
  goods_total: number | string;
  delivery_fee: number | string;
  total: number | string;
  tip_amount: number | string;
  payment_method: "efectivo" | "transferencia" | "tarjeta";
  payment_status: string;
  credit_used: number | string;
  cash_with: number | string | null;
  courier_id: string | null;
  shift_id: string | null;
  accepted_at: string | null;
  confirmed_at: string | null;
  on_the_way_at: string | null;
  delivered_at: string | null;
  closed_at: string | null;
  created_at: string;
}

export interface StopRow {
  id: string;
  request_id: string;
  tenant_id: string;
  order_id: string | null;
  position: number;
  status: StopStatus;
  supply_token: string;
  estimate: number | string;
  paid_amount: number | string | null;
  answered_at: string | null;
  closed_at: string | null;
  ready_at: string | null;
  arrived_at: string | null;
  business_paid_at: string | null;
  unsealed_photo_path: string | null;
}

export interface ItemRow {
  id: string;
  stop_id: string;
  product_id: string;
  name_snapshot: string;
  quantity: number;
  unit_price: number | string;
  status: StopItemStatus;
  if_missing: IfMissing;
  final_unit_price: number | string | null;
  proposed_unit_price: number | string | null;
  approved_unit_price: number | string | null;
  grams: number | null;
  money: number | string | null;
  specs: ChosenSpec[] | null;
  note: string | null;
}

export interface TenantRow {
  id: string;
  name: string;
  logo_url: string | null;
  theme_color: string | null;
}

export interface RequestParts {
  stops: StopRow[];
  items: ItemRow[];
  tenants: Map<string, TenantRow>;
  seals: Map<string, string[]>;
}

export const num = (value: number | string | null | undefined) => (value === null || value === undefined ? 0 : Number(value));
const cents = (value: number) => Math.round(value * 100) / 100;

/** The price a line has now: what was paid at the counter, an approved raise, or the one the neighbor saw. */
export function currentUnitPrice(item: Pick<ItemRow, "status" | "unit_price" | "final_unit_price" | "approved_unit_price">): number {
  if (item.status === "comprado") return num(item.final_unit_price ?? item.unit_price);
  if (item.status === "pendiente") return num(item.approved_unit_price ?? item.unit_price);
  return 0;
}

export function toTrackedItem(item: ItemRow): TrackedItem {
  const proposed = item.proposed_unit_price === null ? null : num(item.proposed_unit_price);
  return {
    id: item.id,
    name: item.name_snapshot,
    quantity: item.quantity,
    grams: item.grams,
    money: item.money === null ? null : num(item.money),
    specs: item.specs ?? [],
    note: item.note,
    status: item.status,
    ifMissing: item.if_missing,
    total: cents(currentUnitPrice(item) * item.quantity),
    listed: cents(num(item.unit_price) * item.quantity),
    proposed: proposed === null ? null : { unitPrice: proposed, total: cents(proposed * item.quantity) },
  };
}

/** Stops, lines, businesses and seals of some requests, in two round trips. */
export async function requestParts(admin: SupabaseClient, requestIds: string[]): Promise<RequestParts> {
  const db = deliveryDb(admin);
  if (!requestIds.length) return { stops: [], items: [], tenants: new Map(), seals: new Map() };
  const { data: stopData } = await db.from("delivery_stops").select("*").in("request_id", requestIds).order("position");
  const stops = (stopData ?? []) as StopRow[];
  const stopIds = stops.map((stop) => stop.id);
  const tenantIds = [...new Set(stops.map((stop) => stop.tenant_id))];
  const [{ data: itemData }, { data: tenantData }, { data: sealData }] = await Promise.all([
    stopIds.length ? db.from("delivery_stop_items").select("*").in("stop_id", stopIds).order("name_snapshot") : { data: [] },
    tenantIds.length ? db.from("tenants").select("id, name, logo_url, theme_color").in("id", tenantIds) : { data: [] },
    stopIds.length ? db.from("delivery_stop_seals").select("folio, stop_id").in("stop_id", stopIds).order("created_at") : { data: [] },
  ]);
  const seals = new Map<string, string[]>();
  for (const seal of (sealData ?? []) as Array<{ folio: string; stop_id: string }>) seals.set(seal.stop_id, [...(seals.get(seal.stop_id) ?? []), seal.folio]);
  return {
    stops,
    items: (itemData ?? []) as ItemRow[],
    tenants: new Map(((tenantData ?? []) as TenantRow[]).map((row) => [row.id, row])),
    seals,
  };
}

export function stopSubtotal(items: ItemRow[]): number {
  return cents(items.reduce((sum, item) => sum + currentUnitPrice(item) * item.quantity, 0));
}

/** The neighbor's link is the only key: a malformed token never reaches the database. */
export async function requestByToken(admin: SupabaseClient, token: string): Promise<RequestRow | null> {
  if (!TOKEN.test(token)) return null;
  const { data } = await deliveryDb(admin).from("delivery_requests").select("*").eq("public_token", token).maybeSingle();
  return (data as RequestRow | null) ?? null;
}
