import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { DELETE, GET, PATCH, POST } from "@/app/api/public-cart/route";
import { sql } from "@/test/integration/setup";

const SLUG = "itest-public-cart";
const URL_BASE = "http://localhost/api/public-cart";
let tenantId: string;
let productId: string;

async function cleanup() {
  await sql`delete from public_carts where tenant_id in (select id from tenants where slug = ${SLUG})`;
  await sql`delete from product_inventory where product_id in (select id from products where tenant_id in (select id from tenants where slug = ${SLUG}))`;
  await sql`delete from products where tenant_id in (select id from tenants where slug = ${SLUG})`;
  await sql`delete from tenants where slug = ${SLUG}`;
}

beforeAll(async () => {
  await cleanup();
  const [tenant] = await sql`insert into tenants (name, slug, public_store_enabled) values ('ITest Cart', ${SLUG}, true) returning id`;
  const [product] = await sql`
    insert into products (tenant_id, name, slug, price, is_public, track_stock, type) values (${tenant.id}, 'Arroz', 'arroz', 30, true, false, 'product') returning id`;
  tenantId = tenant.id;
  productId = product.id;
});
afterAll(cleanup);

function call(method: string, fingerprint: string, body?: unknown, query = "") {
  return new Request(`${URL_BASE}${query}`, {
    method,
    headers: { "x-fingerprint-id": fingerprint, "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

describe("carrito de la tienda con las tablas cerradas", () => {
  it("su dueño agrega, ve, cambia y quita; otro dispositivo no puede", async () => {
    const added = await POST(call("POST", "ana", { tenant_id: tenantId, product_id: productId, quantity: 2 }));
    expect(added.status).toBe(200);
    const cart = await (await GET(call("GET", "ana", undefined, `?tenant_id=${tenantId}`))).json();
    expect(cart).toMatchObject({ subtotal: 60, items_count: 2 });
    const line = { cart_id: cart.cart.id, item_id: cart.items[0].id };

    expect((await (await GET(call("GET", "otro", undefined, `?tenant_id=${tenantId}`))).json()).cart).toBeNull();
    expect((await PATCH(call("PATCH", "otro", { ...line, quantity: 5 }))).status).toBe(404);
    expect((await DELETE(call("DELETE", "otro", undefined, `?cart_id=${line.cart_id}&item_id=${line.item_id}`))).status).toBe(404);

    expect((await PATCH(call("PATCH", "ana", { ...line, quantity: 3 }))).status).toBe(200);
    expect((await (await GET(call("GET", "ana", undefined, `?tenant_id=${tenantId}`))).json()).subtotal).toBe(90);
    expect((await DELETE(call("DELETE", "ana", undefined, `?cart_id=${line.cart_id}&item_id=${line.item_id}`))).status).toBe(200);
    expect((await (await GET(call("GET", "ana", undefined, `?tenant_id=${tenantId}`))).json()).items).toEqual([]);
  });
});
