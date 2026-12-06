import { createHash, randomUUID } from "crypto";

import { createTestServiceClient, sql } from "@/test/integration/setup";
import { createZone } from "@/features/domicilio/services/zoneService";
import { deliveryDb } from "@/features/domicilio/services/deliveryDb";
import { cellOf } from "@/lib/geo/hex";

import type { PlaceRequestInput } from "@/features/domicilio/interfaces/request";

const TAG = "itest-domicilio";
export const CENTER = { lat: 19.4299, lng: -98.965 };
export const FINGERPRINT = `${TAG}-fp`;
export const OTHER_DEVICE = `${TAG}-otro`;
const deviceHashes = [FINGERPRINT, OTHER_DEVICE].map((owner) => createHash("sha256").update(`delivery-customer:${owner}`).digest("hex"));
export const ANA = "5512345678";
/** Inside the lunch window. */
export const LUNCH = new Date("2026-12-05T12:40:00-06:00");

export interface Shop {
  tenantId: string;
  productId: string;
  cartId: string;
}

export interface DeliverySeed {
  zoneId: string;
  beto: Shop;
  leti: Shop;
  pato: Shop;
  courierId: string;
  otherCourierId: string;
  operatorId: string;
}

export const db = () => deliveryDb(createTestServiceClient());

export async function cleanupDelivery(): Promise<void> {
  const tenants = sql`select id from tenants where slug like ${`${TAG}%`}`;
  const zones = sql`select id from delivery_zones where slug like ${`${TAG}%`}`;
  // The cash ledger refuses deletes, so the test switches triggers off for its own rows.
  await sql.begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    await tx`delete from delivery_cash_entries where shift_id in (select id from delivery_shifts where zone_id in (select id from delivery_zones where slug like ${`${TAG}%`}))`;
    await tx`delete from delivery_credit_entries where phone_e164 like '+52551234%'`;
  });
  await sql`delete from delivery_payments where request_id in (select id from delivery_requests where zone_id in (${zones}))`;
  await sql`delete from delivery_stop_seals where roll_id in (select id from delivery_seal_rolls where courier_id in (select user_id from delivery_couriers where display_name like 'ITest%'))`;
  await sql`delete from delivery_requests where zone_id in (${zones})`;
  await sql`delete from delivery_seal_rolls where courier_id in (select user_id from delivery_couriers where display_name like 'ITest%')`;
  await sql`delete from delivery_customers where zone_id in (${zones}) or phone_e164 like '+52551234%' or session_hash in ${sql(deviceHashes)}`;
  await sql`delete from delivery_shifts where zone_id in (${zones})`;
  await sql`delete from order_items where order_id in (select id from orders where tenant_id in (${tenants}))`;
  await sql`delete from inventory_movements where product_id in (select id from products where tenant_id in (${tenants}))`;
  await sql`delete from orders where tenant_id in (${tenants})`;
  await sql`delete from public_carts where tenant_id in (${tenants})`;
  await sql`delete from delivery_businesses where tenant_id in (${tenants})`;
  await sql`delete from product_inventory where product_id in (select id from products where tenant_id in (${tenants}))`;
  await sql`delete from products where tenant_id in (${tenants})`;
  await sql`delete from tenants where slug like ${`${TAG}%`}`;
  await sql`delete from delivery_couriers where display_name like 'ITest%'`;
  await sql`delete from delivery_zones where slug like ${`${TAG}%`}`;
  await sql`delete from delivery_phones where phone_e164 like '+52551234%'`;
  await sql`delete from auth.users where email like ${`${TAG}%`}`;
}

async function createUser(name: string): Promise<string> {
  const { data, error } = await createTestServiceClient().auth.admin.createUser({ email: `${TAG}-${name}@example.com`, password: randomUUID(), email_confirm: true });
  if (error || !data.user) throw error ?? new Error("no user");
  return data.user.id;
}

interface ShopOptions {
  name: string;
  giro: string;
  level: string;
  price: number;
  offset: number;
  hot?: boolean;
}

export async function createShop(zoneId: string, key: string, options: ShopOptions): Promise<Shop> {
  const [tenant] = await sql`
    insert into tenants (name, slug, public_store_enabled, accepting_orders) values (${options.name}, ${`${TAG}-${key}`}, true, true) returning id`;
  const [product] = await sql`
    insert into products (tenant_id, name, slug, price, is_public, track_stock, type)
    values (${tenant.id}, ${`Producto ${key}`}, ${key}, ${options.price}, true, true, 'product') returning id`;
  await sql`delete from product_inventory where product_id = ${product.id}`;
  await sql`insert into product_inventory (product_id, quantity) values (${product.id}, 10)`;
  const point = { lat: CENTER.lat + options.offset, lng: CENTER.lng };
  await sql`
    insert into delivery_businesses (tenant_id, zone_id, giro, level, status, lat, lng, cell, address_text, served_hot, permission_signed_by, permission_signed_at)
    values (${tenant.id}, ${zoneId}, ${options.giro}, ${options.level}, 'publicado', ${point.lat}, ${point.lng}, ${cellOf(point)}, 'Av. Agrarismo', ${options.hot ?? false}, 'Dueño', now())`;
  const [cart] = await sql`insert into public_carts (tenant_id, fingerprint_id) values (${tenant.id}, ${FINGERPRINT}) returning id`;
  const shop = { tenantId: tenant.id as string, productId: product.id as string, cartId: cart.id as string };
  await fillCart(shop, options.price);
  return shop;
}

export async function fillCart(shop: Shop, price: number, quantity = 1): Promise<void> {
  await sql`
    insert into public_cart_items (cart_id, product_id, quantity, price_snapshot, list_unit_price)
    values (${shop.cartId}, ${shop.productId}, ${quantity}, ${price}, ${price})`;
}

/** Don Beto uses Tlaco, Doña Leti answers on her phone and Pato uses nothing: $92 + $130 + $24. */
export async function seedDelivery(): Promise<DeliverySeed> {
  const zone = await createZone(db(), { name: "ITest Domicilio", municipio: "Chimalhuacán", ...CENTER });
  if (!zone.ok) throw new Error(zone.error.message);
  const zoneId = zone.data.id;
  // Shifts and assignments check the real clock; one window all day keeps the tests independent of when they run.
  // Seals are switched on only by the tests about them.
  await sql`update delivery_zones set status = 'abierta', seals_required = false, windows = '[{"key":"todo","start":"00:00","end":"24:00"}]'::jsonb where id = ${zoneId}`;
  const courierId = await createUser("luis");
  const otherCourierId = await createUser("marta");
  const operatorId = await createUser("operador");
  await sql`
    insert into delivery_couriers (user_id, display_name, phone_e164, vehicle) values
      (${courierId}, 'ITest Luis', '+525511112222', 'auto'), (${otherCourierId}, 'ITest Marta', '+525511113333', 'pie')`;
  return {
    zoneId,
    beto: await createShop(zoneId, "beto", { name: "Don Beto", giro: "tienda", level: "tlaco", price: 92, offset: 0.001 }),
    leti: await createShop(zoneId, "leti", { name: "Doña Leti", giro: "polleria", level: "celular", price: 130, offset: 0.0015 }),
    pato: await createShop(zoneId, "pato", { name: "Pato", giro: "tortilleria", level: "acompanado", price: 24, offset: 0.002, hot: true }),
    courierId,
    otherCourierId,
    operatorId,
  };
}

export function anasRequest(seed: DeliverySeed, patch: Partial<PlaceRequestInput> = {}): PlaceRequestInput {
  return {
    idempotencyKey: `${TAG}-${randomUUID()}`,
    fingerprint: FINGERPRINT,
    zoneId: seed.zoneId,
    customerId: null,
    contactName: "Ana Morales",
    contactPhone: ANA,
    mode: "domicilio",
    address: { text: "Av. Agrarismo 12", reference: "Portón verde", ...CENTER, recipientName: "Ana", recipientPhone: ANA },
    scheduledFor: null,
    paymentMethod: "efectivo",
    cashWith: 500,
    tipAmount: 0,
    carts: [seed.beto, seed.leti, seed.pato].map(({ tenantId, cartId }) => ({ tenantId, cartId })),
    ...patch,
  };
}

/** Runs a delivery function and throws its DELIVERY_* code when the database refuses. */
export async function run<T = unknown>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await db().rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export async function requestRow(id: string) {
  const [row] = await sql`select * from delivery_requests where id = ${id}`;
  return row;
}

export async function stopsOf(requestId: string) {
  return sql`
    select s.*, i.id as item_id, i.status as item_status, i.unit_price, i.final_unit_price
    from delivery_stops s join delivery_stop_items i on i.stop_id = s.id where s.request_id = ${requestId} order by s.position`;
}

export async function cashOf(shiftId: string): Promise<number> {
  return Number(await run("delivery_cash_in_hand", { p_shift_id: shiftId }));
}

export async function stock(productId: string): Promise<number> {
  const [row] = await sql`select quantity from product_inventory where product_id = ${productId}`;
  return Number(row.quantity);
}
