import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { createTestServiceClient, sql } from "@/test/integration/setup";
import { listOwner } from "@/features/domicilio/helpers/listOwner";
import { addToList, getList, removeFromList, setListQuantity } from "@/features/domicilio/services/listService";
import { placeRequest } from "@/features/domicilio/services/requestService";
import { LUNCH, anasRequest, cleanupDelivery, seedDelivery, type DeliverySeed } from "@/test/integration/domicilio/deliveryFixtures";

const ANA = listOwner("itest-domicilio-ana")!;
const OTHER = listOwner("itest-domicilio-otra")!;
const admin = () => createTestServiceClient();
const corte = [{ label: "Corte", choice: "Aplanada" }, { label: "Piel", choice: "Sin piel" }];

let seed: DeliverySeed;
let pechuga: string;
let tortilla: string;

async function kiloProduct(tenantId: string, name: string, price: number, details: string) {
  const [product] = await sql`
    insert into products (tenant_id, name, slug, price, unit, is_public, track_stock, type)
    values (${tenantId}, ${name}, ${name.toLowerCase().replace(/\s+/g, "-")}, ${price}, 'kg', true, false, 'product') returning id`;
  await sql.unsafe(`insert into delivery_product_details (product_id, tenant_id, sold_by, gram_options, by_money, specs) values ('${product.id}', '${tenantId}', 'kilo', ${details})`);
  return product.id as string;
}

beforeEach(async () => {
  await cleanupDelivery();
  seed = await seedDelivery();
  pechuga = await kiloProduct(seed.leti.tenantId, "Pechuga", 130, `'{250,500,750,1000}', false, '[{"label":"Corte","choices":["Entera","Aplanada"],"multiple":false},{"label":"Piel","choices":["Con piel","Sin piel"],"multiple":false}]'`);
  tortilla = await kiloProduct(seed.pato.tenantId, "Tortilla", 24, `'{500,1000}', true, '[]'`);
});
afterAll(cleanupDelivery);

describe("la lista del vecino", () => {
  it("¾ kg de pechuga y $20 de tortilla: cada negocio con su subtotal, lo mismo otra vez sólo suma", async () => {
    await addToList(admin(), ANA, { tenantId: seed.leti.tenantId, productId: pechuga, grams: 750, specs: corte, note: "Bien delgada" });
    await addToList(admin(), ANA, { tenantId: seed.leti.tenantId, productId: pechuga, grams: 750, specs: [...corte].reverse(), note: "Bien delgada" });
    await addToList(admin(), ANA, { tenantId: seed.leti.tenantId, productId: pechuga, grams: 500, specs: [{ label: "Corte", choice: "Entera" }, corte[1]] });
    const list = await addToList(admin(), ANA, { tenantId: seed.pato.tenantId, productId: tortilla, money: 20 });
    if (!list.ok) throw new Error(list.error.message);

    expect(list.data.businesses.map((business) => [business.name, business.subtotal])).toEqual([["Doña Leti", 260], ["Pato", 20]]);
    expect(list.data.businesses[0].lines.map((line) => [line.grams, line.quantity, line.total])).toEqual([[750, 2, 195], [500, 1, 65]]);
    expect(list.data.businesses[1].lines[0]).toMatchObject({ money: 20, grams: 835, total: 20 });
    expect(list.data.total).toBe(280);
    // The same device's /sitio cart is another one.
    expect((await sql`select count(*)::int as n from public_carts where fingerprint_id = ${ANA}`)[0].n).toBe(2);
  });

  it("nadie más toca la lista; quitar y cambiar cantidad sólo con la suya", async () => {
    const added = await addToList(admin(), ANA, { tenantId: seed.leti.tenantId, productId: pechuga, grams: 1000, specs: corte });
    if (!added.ok) throw new Error(added.error.message);
    const itemId = added.data.businesses[0].lines[0].id;

    expect(await setListQuantity(admin(), OTHER, itemId, 5)).toMatchObject({ ok: false, error: { code: "not_found" } });
    await removeFromList(admin(), OTHER, itemId);
    expect((await getList(admin(), ANA)).ok && (await getList(admin(), ANA))).toMatchObject({ data: { count: 1 } });

    expect(await setListQuantity(admin(), ANA, itemId, 3)).toMatchObject({ ok: true, data: { total: 390 } });
    expect(await removeFromList(admin(), ANA, itemId)).toMatchObject({ ok: true, data: { businesses: [], total: 0 } });
  });

  it("un negocio en pausa o sin permiso no entra a la lista", async () => {
    await sql`update delivery_businesses set status = 'pausado' where tenant_id = ${seed.leti.tenantId}`;
    expect(await addToList(admin(), ANA, { tenantId: seed.leti.tenantId, productId: pechuga, grams: 500, specs: corte })).toMatchObject({ ok: false, error: { message: "Este negocio no está recibiendo pedidos." } });
    expect(await addToList(admin(), ANA, { tenantId: seed.pato.tenantId, productId: tortilla, money: 9000 })).toMatchObject({ ok: false, error: { message: "Escribe cuánto quieres gastar." } });
  });

  it("al pedir, los $20 de tortilla llegan al repartidor como $20 y unos 835 g", async () => {
    await addToList(admin(), ANA, { tenantId: seed.pato.tenantId, productId: tortilla, money: 20 });
    const list = await getList(admin(), ANA);
    if (!list.ok) throw new Error(list.error.message);
    const carts = list.data.businesses.map(({ tenantId, cartId }) => ({ tenantId, cartId }));
    const placed = await placeRequest(admin(), anasRequest(seed, { fingerprint: ANA, carts }), LUNCH);
    if (!placed.ok) throw new Error(placed.error.message);
    const [item] = await sql`
      select i.grams, i.money, i.unit_price, r.goods_total from delivery_stop_items i
      join delivery_stops s on s.id = i.stop_id join delivery_requests r on r.id = s.request_id where r.id = ${placed.data.id}`;
    expect(item).toMatchObject({ grams: 835 });
    expect([Number(item.money), Number(item.unit_price), Number(item.goods_total)]).toEqual([20, 20, 20]);
  });
});
