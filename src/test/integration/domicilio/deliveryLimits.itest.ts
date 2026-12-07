import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { createTestServiceClient, sql } from "@/test/integration/setup";
import { placeRequest } from "@/features/domicilio/services/requestService";
import {
  anasRequest,
  cleanupDelivery,
  createShop,
  LUNCH,
  run,
  seedDelivery,
  type DeliverySeed,
  type Shop,
} from "@/test/integration/domicilio/deliveryFixtures";

let seed: DeliverySeed;
let mary: Shop;
let sol: Shop;

beforeEach(async () => {
  await cleanupDelivery();
  seed = await seedDelivery();
  mary = await createShop(seed.zoneId, "mary", { name: "Frutería Mary", giro: "fruteria", level: "acompanado", price: 30, offset: 0.0025 });
  sol = await createShop(seed.zoneId, "sol", { name: "Pan El Sol", giro: "panaderia", level: "acompanado", price: 20, offset: 0.003 });
});
afterAll(cleanupDelivery);

const fiveShops = () => [seed.beto, seed.leti, seed.pato, mary, sol].map(({ tenantId, cartId }) => ({ tenantId, cartId }));

async function placeFive() {
  const result = await placeRequest(createTestServiceClient(), anasRequest(seed, { carts: fiveShops() }), LUNCH);
  if (!result.ok) throw new Error(result.error.message);
  await run("delivery_confirm", { p_request_id: result.data.id, p_actor_id: seed.operatorId });
  return result.data;
}

const openShift = (courierId: string) =>
  run<string>("delivery_open_shift", { p_courier_id: courierId, p_zone_id: seed.zoneId, p_window_key: "todo", p_float: 1000, p_actor_id: seed.operatorId });

describe("cuántos negocios", () => {
  it("una lista lleva hasta lo que diga la zona, y el envío de 4 o más cuesta como el de 3", async () => {
    await sql`update delivery_zones set fees = '{10,20,30}' where id = ${seed.zoneId}`;
    const request = await placeFive();
    const [row] = await sql`select delivery_fee, (select max(position) from delivery_stops where request_id = ${request.id}) as last from delivery_requests where id = ${request.id}`;
    expect(Number(row.delivery_fee)).toBe(30);
    expect(row.last).toBe(5);
  });

  it("con un límite de 4 en la zona, la de 5 no pasa", async () => {
    await sql`update delivery_zones set max_list_stops = 4 where id = ${seed.zoneId}`;
    const result = await placeRequest(createTestServiceClient(), anasRequest(seed, { carts: fiveShops() }), LUNCH);
    expect(result).toMatchObject({ ok: false, error: { message: expect.stringContaining("hasta 4 negocios") } });
  });

  it("a pie se llena con 4 negocios; en carro cabe", async () => {
    const request = await placeFive();
    await openShift(seed.otherCourierId);
    await openShift(seed.courierId);
    await expect(run("delivery_assign", { p_request_id: request.id, p_courier_id: seed.otherCourierId, p_actor_id: seed.operatorId })).rejects.toThrow("DELIVERY_TRIP_FULL");
    await run("delivery_assign", { p_request_id: request.id, p_courier_id: seed.courierId, p_actor_id: seed.operatorId });
  });
});

describe("horarios por vehículo", () => {
  it("a pie de 8:00 a 20:00; temprano y de noche, bici, moto o carro", async () => {
    const allowed = async (vehicle: string, at: string) => {
      const [row] = await sql`select delivery_vehicle_allowed(windows, ${vehicle}, ${at}::timestamptz) as ok from delivery_zones where id = ${seed.zoneId}`;
      return row.ok as boolean;
    };
    await sql`update delivery_zones set windows = default where id = ${seed.zoneId}`;
    expect(await allowed("pie", "2026-12-05T21:10:00-06:00")).toBe(false);
    expect(await allowed("bici", "2026-12-05T21:10:00-06:00")).toBe(true);
    expect(await allowed("pie", "2026-12-05T12:00:00-06:00")).toBe(true);
    expect(await allowed("auto", "2026-12-05T05:00:00-06:00")).toBe(true);
    expect(await allowed("auto", "2026-12-05T23:00:00-06:00")).toBe(false);
    await sql`update delivery_zones set windows = '[{"key":"semana","start":"05:00","end":"23:00","days":[1,2,3,4,5]}]'::jsonb where id = ${seed.zoneId}`;
    expect(await allowed("auto", "2026-12-05T12:00:00-06:00")).toBe(false);
    expect(await allowed("auto", "2026-12-07T12:00:00-06:00")).toBe(true);
  });

  it("quien va a pie no abre turno a una hora sólo de vehículos", async () => {
    await sql`update delivery_zones set windows = '[{"key":"noche","start":"00:00","end":"24:00","vehicles":["bici","moto","auto"]}]'::jsonb where id = ${seed.zoneId}`;
    await expect(openShift(seed.otherCourierId)).rejects.toThrow("DELIVERY_VEHICLE_HOURS");
    await openShift(seed.courierId);
  });
});

describe("gramos y cómo lo quiere", () => {
  it("¾ kg de pechuga aplanada, sin piel y con nota llega igual al repartidor y se cobra por gramos", async () => {
    await sql`delete from public_cart_items where cart_id = ${seed.leti.cartId}`;
    await sql`
      insert into public_cart_items (cart_id, product_id, quantity, price_snapshot, list_unit_price, grams, specs, note)
      values (${seed.leti.cartId}, ${seed.leti.productId}, 1, 97.5, 97.5, 750,
        '[{"label":"Corte","choice":"Aplanada"},{"label":"Piel","choice":"Sin piel"}]'::jsonb, 'Bien delgada')`;
    const result = await placeRequest(createTestServiceClient(), anasRequest(seed), LUNCH);
    if (!result.ok) throw new Error(result.error.message);
    const [item] = await sql`
      select i.grams, i.specs, i.note, i.unit_price, r.goods_total from delivery_stop_items i
      join delivery_stops s on s.id = i.stop_id join delivery_requests r on r.id = s.request_id
      where r.id = ${result.data.id} and s.tenant_id = ${seed.leti.tenantId}`;
    expect(item).toMatchObject({ grams: 750, note: "Bien delgada", specs: [{ label: "Corte", choice: "Aplanada" }, { label: "Piel", choice: "Sin piel" }] });
    expect(Number(item.unit_price)).toBe(97.5);
    expect(Number(item.goods_total)).toBe(92 + 97.5 + 24);
  });

  it("un producto por pieza no acepta gramos para elegir", async () => {
    await expect(sql`
      insert into delivery_product_details (product_id, tenant_id, sold_by, gram_options) values (${seed.beto.productId}, ${seed.beto.tenantId}, 'pieza', '{500}')`).rejects.toThrow();
    await sql`
      insert into delivery_product_details (product_id, tenant_id, sold_by, gram_options, by_money, specs)
      values (${seed.leti.productId}, ${seed.leti.tenantId}, 'kilo', '{500,750,1000}', true, '[{"label":"Corte","choices":["Entera","Aplanada"],"multiple":false}]')`;
  });
});
