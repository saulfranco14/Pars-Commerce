import { randomUUID } from "crypto";

import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { createTestAnonClient, createTestServiceClient, sql } from "@/test/integration/setup";
import { placeRequest } from "@/features/domicilio/services/requestService";
import { createZone, zoneAt } from "@/features/domicilio/services/zoneService";
import {
  ANA,
  anasRequest,
  cashOf,
  CENTER,
  cleanupDelivery,
  db,
  fillCart,
  LUNCH,
  requestRow,
  run,
  seedDelivery,
  stock,
  stopsOf,
  type DeliverySeed,
} from "@/test/integration/domicilio/deliveryFixtures";

import type { PlaceRequestInput } from "@/features/domicilio/interfaces/request";

let seed: DeliverySeed;

beforeEach(async () => {
  await cleanupDelivery();
  seed = await seedDelivery();
});
afterAll(cleanupDelivery);

const longToken = () => `${randomUUID()}${randomUUID()}`.replaceAll("-", "");

async function place(patch: Partial<PlaceRequestInput> = {}) {
  return placeRequest(createTestServiceClient(), anasRequest(seed, patch), LUNCH);
}

async function placed(patch: Partial<PlaceRequestInput> = {}) {
  const result = await place(patch);
  if (!result.ok) throw new Error(result.error.message);
  return result.data;
}

async function openShift(courierId = seed.courierId, float = 1000) {
  return run<string>("delivery_open_shift", { p_courier_id: courierId, p_zone_id: seed.zoneId, p_window_key: "comida", p_float: float, p_actor_id: seed.operatorId });
}

/** Confirmed, assigned to Luis and ready to buy. */
async function shopping() {
  const request = await placed();
  const shiftId = await openShift();
  await run("delivery_confirm", { p_request_id: request.id, p_actor_id: seed.operatorId });
  await run("delivery_assign", { p_request_id: request.id, p_courier_id: seed.courierId, p_actor_id: seed.operatorId });
  const stops = await stopsOf(request.id);
  const at = (tenantId: string) => stops.find((stop) => stop.tenant_id === tenantId)!;
  return { request, shiftId, stops, beto: at(seed.beto.tenantId), leti: at(seed.leti.tenantId), pato: at(seed.pato.tenantId) };
}

async function buy(stop: Record<string, unknown>, price: number | null = null) {
  return run<{ paid: number; status: string }>("delivery_close_stop", {
    p_stop_id: stop.id,
    p_courier_id: seed.courierId,
    p_ticket_path: "ticket.jpg",
    p_items: [{ id: stop.item_id, status: "comprado", unit_price: price ?? Number(stop.unit_price) }],
  });
}

describe("el pedido de Ana", () => {
  it("tres negocios, un viaje y un corte de $1,000", async () => {
    const { request, shiftId, stops } = await shopping();
    expect(request.number).toBeGreaterThan(100);
    expect(stops.at(-1)?.tenant_id).toBe(seed.pato.tenantId);

    for (const stop of stops) await buy(stop);
    expect(await cashOf(shiftId)).toBe(754);
    const onTheWay = await requestRow(request.id);
    expect(onTheWay).toMatchObject({ status: "en_camino", total: "246.00", delivery_fee: "0.00" });

    const complete = (code: string) =>
      run<{ ok: boolean }>("delivery_complete", { p_request_id: request.id, p_courier_id: seed.courierId, p_code: code, p_tip: 15 });
    expect(await complete(onTheWay.delivery_code === "0000" ? "1111" : "0000")).toEqual({ ok: false, attempts_left: 4 });
    expect(await complete(onTheWay.delivery_code)).toMatchObject({ ok: true, collect: 246 });

    // The tip belongs to the courier: it is not part of what gets handed in.
    const cut = await run("delivery_close_shift", { p_shift_id: shiftId, p_handed_in: 1000, p_reason: null, p_actor_id: seed.operatorId });
    expect(cut).toEqual({ expected: 1000, handed_in: 1000, difference: 0 });

    const orders = await sql`
      select o.status, o.total, o.delivery_fee, o.customer_phone, o.customer_name, p.amount, p.funds_owner
      from orders o join delivery_stops s on s.order_id = o.id join payments p on p.order_id = o.id where s.request_id = ${request.id} order by o.total`;
    expect(orders.map((order) => [order.status, Number(order.total), Number(order.amount), order.funds_owner])).toEqual([
      ["paid", 24, 24, "tenant"],
      ["paid", 92, 92, "tenant"],
      ["paid", 130, 130, "tenant"],
    ]);
    // Each business sells its own products: no shipping fee, no phone, only the first name.
    for (const order of orders) expect(order).toMatchObject({ delivery_fee: "0.00", customer_phone: null, customer_name: `Ana · Pedido ${request.number}` });
    expect([await stock(seed.beto.productId), await stock(seed.leti.productId), await stock(seed.pato.productId)]).toEqual([9, 9, 9]);
    const [phone] = await sql`select trust, delivered_count from delivery_phones where phone_e164 = ${`+52${ANA}`}`;
    expect(phone).toMatchObject({ trust: "confiable", delivered_count: 1 });
  });

  it("a quien ya recibió un pedido se le confirma solo", async () => {
    await sql`insert into delivery_phones (phone_e164, trust) values (${`+52${ANA}`}, 'confiable')`;
    expect((await placed()).status).toBe("confirmado");
  });

  it("los negocios no ven nada hasta que se confirma", async () => {
    const request = await placed();
    expect(request.status).toBe("por_confirmar");
    expect((await stopsOf(request.id)).every((stop) => stop.order_id === null)).toBe(true);
    await run("delivery_confirm", { p_request_id: request.id, p_actor_id: seed.operatorId });
    const orders = await sql`select o.status, s.status as stop from orders o join delivery_stops s on s.order_id = o.id where s.request_id = ${request.id} order by o.total`;
    // Pato has no phone, Don Beto gets it on his board and Doña Leti on her link.
    expect(orders.map((order) => [order.status, order.stop])).toEqual([
      ["assigned", "aceptado"],
      ["pending_acceptance", "pendiente"],
      ["assigned", "pendiente"],
    ]);
  });
});

describe("pedir", () => {
  it("todo o nada: si un negocio cerró no se crea nada y la lista sigue", async () => {
    await sql`update delivery_businesses set status = 'pausado' where tenant_id = ${seed.pato.tenantId}`;
    expect(await place()).toMatchObject({ ok: false, error: { code: "conflict" } });
    const [requests] = await sql`select count(*)::int as count from delivery_requests where zone_id = ${seed.zoneId}`;
    const [items] = await sql`select count(*)::int as count from public_cart_items where cart_id in (${seed.beto.cartId}, ${seed.leti.cartId}, ${seed.pato.cartId})`;
    expect([requests.count, items.count]).toEqual([0, 3]);
  });

  it("reintentar con la misma llave no duplica", async () => {
    const payload = () => ({
      idempotency_key: "itest-misma-llave",
      public_token: longToken(),
      delivery_code: "4821",
      zone_id: seed.zoneId,
      mode: "recoger",
      contact_name: "Ana",
      contact_phone: `+52${ANA}`,
      payment_method: "efectivo",
      stops: [{ tenant_id: seed.beto.tenantId, cart_id: seed.beto.cartId, supply_token: longToken() }],
    });
    await Promise.allSettled([run("delivery_place_request", { p: payload() }), run("delivery_place_request", { p: payload() })]);
    const again = await run<{ repeated: boolean }>("delivery_place_request", { p: payload() });
    expect(again.repeated).toBe(true);
    const [row] = await sql`select count(*)::int as count from delivery_requests where idempotency_key = 'itest-misma-llave'`;
    expect(row.count).toBe(1);
  });

  it("un teléfono lleva un pedido a la vez y el primero tiene tope", async () => {
    await placed();
    const carts = [{ tenantId: seed.beto.tenantId, cartId: seed.beto.cartId }];
    await fillCart(seed.beto, 92);
    expect(await place({ carts })).toMatchObject({ ok: false, error: { message: expect.stringContaining("Ya tienes un pedido") } });
    await sql`delete from public_cart_items where cart_id = ${seed.beto.cartId}`;
    await fillCart(seed.beto, 92, 5);
    expect(await place({ carts, contactPhone: "5512349999" })).toMatchObject({ ok: false, error: { message: "Por ahora puedes pedir hasta $400." } });
  });

  it("no toca la lista de otro dispositivo ni acepta precios viejos", async () => {
    expect(await place({ fingerprint: "otro-dispositivo" })).toMatchObject({ ok: false, error: { code: "not_found" } });
    await sql`update products set price = 140 where id = ${seed.leti.productId}`;
    expect(await place()).toMatchObject({ ok: false, error: { message: expect.stringContaining("precios cambiaron") } });
  });

  it("fuera de zona, fuera de horario y con una forma de pago apagada dice que no", async () => {
    const far = { text: "Otra colonia 1", reference: "Lejos", lat: 19.5, lng: -99.1, recipientName: "Ana", recipientPhone: ANA };
    expect(await place({ address: far })).toMatchObject({ ok: false, error: { message: "Aún no llegamos a esa dirección." } });
    expect(await place({ paymentMethod: "transferencia", cashWith: null })).toMatchObject({ ok: false, error: { message: "Esa forma de pago no está disponible." } });
    await sql`update delivery_zones set windows = default where id = ${seed.zoneId}`;
    const late = await placeRequest(createTestServiceClient(), anasRequest(seed), new Date("2026-12-05T23:00:00-06:00"));
    expect(late).toMatchObject({ ok: false, error: { message: expect.stringContaining("Ya cerramos") } });
  });
});

describe("en el mostrador", () => {
  it("5% más pasa y 12% se rechaza hasta que la vecina dice que sí", async () => {
    const { request, leti } = await shopping();
    const propose = (price: number) => run<boolean>("delivery_propose_price", { p_item_id: leti.item_id, p_courier_id: seed.courierId, p_unit_price: price });
    await expect(buy(leti, 146)).rejects.toThrow("DELIVERY_PRICE_OVER_LIMIT");
    expect(await propose(136)).toBe(false);
    expect(await propose(146)).toBe(true);
    await run("delivery_answer_price", { p_public_token: request.publicToken, p_item_id: leti.item_id, p_accepts: true });
    expect((await buy(leti, 146)).paid).toBe(146);
    expect(Number((await requestRow(request.id)).total)).toBe(262);
    const [order] = await sql`select total, paid_total from orders where id = ${leti.order_id}`;
    expect([Number(order.total), Number(order.paid_total)]).toEqual([146, 146]);
  });

  it("lo que falta se quita del total, de la venta y del inventario", async () => {
    const { request, shiftId, beto, leti, pato } = await shopping();
    await buy(beto);
    await buy(leti);
    await run("delivery_close_stop", { p_stop_id: pato.id, p_courier_id: seed.courierId, p_items: [{ id: pato.item_id, status: "falta" }] });
    expect(await requestRow(request.id)).toMatchObject({ status: "en_camino", total: "222.00" });
    const [order] = await sql`select status from orders where id = ${pato.order_id}`;
    expect(order.status).toBe("cancelled");
    expect(await stock(seed.pato.productId)).toBe(10);
    expect(await cashOf(shiftId)).toBe(778);
  });

  it("un conteo viejo de inventario no detiene una compra ya hecha", async () => {
    const { beto } = await shopping();
    await sql`update product_inventory set quantity = 0 where product_id = ${seed.beto.productId}`;
    await buy(beto);
    expect(await stock(seed.beto.productId)).toBe(0);
  });

  it("pagar dos veces la misma parada es imposible", async () => {
    const { shiftId, beto } = await shopping();
    const results = await Promise.allSettled([buy(beto), buy(beto)]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(await cashOf(shiftId)).toBe(908);
  });

  it("el negocio contesta desde su liga, y si no tiene se sigue con los demás", async () => {
    const { request, leti } = await shopping();
    const answer = (has: boolean) => run("delivery_supply_answer", { p_supply_token: leti.supply_token, p_has: has });
    expect(await answer(false)).toBe("sin_producto");
    expect(await requestRow(request.id)).toMatchObject({ status: "comprando", total: "116.00" });
    await expect(answer(true)).rejects.toThrow("DELIVERY_WRONG_STATE");
  });

  it("si Don Beto rechaza desde su tablero, la parada se cierra sola", async () => {
    const { request, beto } = await shopping();
    await sql`update orders set status = 'cancelled' where id = ${beto.order_id}`;
    const updated = await stopsOf(request.id);
    expect(updated.find((stop) => stop.id === beto.id)).toMatchObject({ status: "sin_producto", item_status: "falta" });
    expect(Number((await requestRow(request.id)).total)).toBe(154);
  });
});

describe("quién entrega", () => {
  it("dos asignaciones a la vez: gana una", async () => {
    const request = await placed();
    await run("delivery_confirm", { p_request_id: request.id, p_actor_id: seed.operatorId });
    await openShift(seed.courierId);
    await openShift(seed.otherCourierId);
    const results = await Promise.allSettled(
      [seed.courierId, seed.otherCourierId].map((courier) => run("delivery_assign", { p_request_id: request.id, p_courier_id: courier })),
    );
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
  });

  it("sin turno, sin fondo, sin alta o sin contrato no puede llevarlo", async () => {
    const request = await placed();
    await run("delivery_confirm", { p_request_id: request.id, p_actor_id: seed.operatorId });
    const assign = () => run("delivery_assign", { p_request_id: request.id, p_courier_id: seed.courierId, p_actor_id: seed.operatorId });
    await expect(assign()).rejects.toThrow("DELIVERY_NO_SHIFT");
    await openShift(seed.courierId, 200);
    await expect(assign()).rejects.toThrow("DELIVERY_FUND_SHORT");
    await expect(openShift(seed.otherCourierId, 5000)).rejects.toThrow("DELIVERY_FLOAT_LIMIT");
    await expect(openShift(seed.operatorId)).rejects.toThrow("DELIVERY_COURIER_INACTIVE");
    await expect(sql`update delivery_couriers set relation = 'externo' where user_id = ${seed.otherCourierId}`).rejects.toThrow("delivery_couriers_contract");
  });

  it("no cierra el turno con un pedido en la calle ni con dinero que no cuadra sin explicación", async () => {
    const { request, shiftId } = await shopping();
    const close = (handed: number, reason: string | null) =>
      run("delivery_close_shift", { p_shift_id: shiftId, p_handed_in: handed, p_reason: reason, p_actor_id: seed.operatorId });
    await expect(close(1000, null)).rejects.toThrow("DELIVERY_SHIFT_BUSY");
    await run("delivery_cancel", { p_request_id: request.id, p_actor_kind: "tlaco", p_actor_id: seed.operatorId, p_reason: "Prueba" });
    await expect(close(960, null)).rejects.toThrow("DELIVERY_REASON_REQUIRED");
    expect(await close(960, "Di mal un cambio")).toMatchObject({ expected: 1000, difference: -40 });
  });

  it("el código se bloquea al quinto intento", async () => {
    const { request, stops } = await shopping();
    for (const stop of stops) await buy(stop);
    const { delivery_code: code } = await requestRow(request.id);
    const tryCode = (value: string) => run<{ ok: boolean }>("delivery_complete", { p_request_id: request.id, p_courier_id: seed.courierId, p_code: value });
    const wrong = code === "0000" ? "1111" : "0000";
    for (let attempt = 0; attempt < 5; attempt += 1) expect((await tryCode(wrong)).ok).toBe(false);
    await expect(tryCode(code)).rejects.toThrow("DELIVERY_CODE_LOCKED");
    await run("delivery_retry", { p_request_id: request.id, p_actor_id: seed.operatorId });
    expect((await tryCode(code)).ok).toBe(true);
  });
});

describe("cancelar", () => {
  const cancel = (id: string, args: Record<string, unknown> = {}) =>
    run<{ status: string; pays: number }>("delivery_cancel", { p_request_id: id, p_actor_kind: "vecino", p_actor_id: null, p_reason: "Ya no lo necesito", ...args });

  it("antes de comprar no cuesta nada", async () => {
    const { request } = await shopping();
    expect(await cancel(request.id)).toMatchObject({ status: "cancelado", pays: 0 });
    const orders = await sql`select o.status from orders o join delivery_stops s on s.order_id = o.id where s.request_id = ${request.id}`;
    expect(orders.map((order) => order.status)).toEqual(["cancelled", "cancelled", "cancelled"]);
  });

  it("con algo comprado, la vecina sólo paga eso y se lo llevan", async () => {
    const { request, beto } = await shopping();
    await buy(beto);
    await expect(cancel(request.id)).rejects.toThrow("DELIVERY_ALREADY_BOUGHT");
    await expect(cancel(request.id, { p_goods_action: "regresar" })).rejects.toThrow("DELIVERY_ALREADY_BOUGHT");
    expect(await cancel(request.id, { p_goods_action: "llevar" })).toMatchObject({ status: "en_camino", pays: 92 });
    await expect(cancel(request.id)).rejects.toThrow("DELIVERY_TOO_LATE");
  });

  it("si el negocio acepta la devolución, el dinero y el producto regresan", async () => {
    const { request, shiftId, beto } = await shopping();
    await buy(beto);
    expect(await cashOf(shiftId)).toBe(908);
    await cancel(request.id, { p_actor_kind: "tlaco", p_actor_id: seed.operatorId, p_goods_action: "regresar" });
    expect(await cashOf(shiftId)).toBe(1000);
    expect(await stock(seed.beto.productId)).toBe(10);
    const [ledger] = await sql`select count(*)::int as count from payment_ledger where order_id = ${beto.order_id}`;
    expect(ledger.count).toBe(0);
  });

  it("lo que absorbe Tlaco queda escrito", async () => {
    const { request, beto } = await shopping();
    await buy(beto);
    await cancel(request.id, { p_actor_kind: "tlaco", p_actor_id: seed.operatorId, p_goods_action: "absorber" });
    const [row] = await sql`select stage, absorbed_amount from delivery_cancellations where request_id = ${request.id}`;
    expect([row.stage, Number(row.absorbed_amount)]).toEqual(["comprando", 92]);
  });
});

describe("yo paso", () => {
  it("cada negocio cobra en su mostrador y el pedido termina solo", async () => {
    const request = await placed({ mode: "recoger", address: null, cashWith: null });
    await run("delivery_confirm", { p_request_id: request.id, p_actor_id: seed.operatorId });
    for (const stop of await stopsOf(request.id)) await sql`update orders set status = 'paid', paid_total = total, paid_at = now() where id = ${stop.order_id}`;
    expect(await requestRow(request.id)).toMatchObject({ status: "entregado", total: "246.00" });
  });
});

describe("lo que nadie más puede ver ni cambiar", () => {
  it("un negocio sin permiso firmado no se puede publicar", async () => {
    await expect(sql`update delivery_businesses set permission_signed_at = null where tenant_id = ${seed.pato.tenantId}`).rejects.toThrow("delivery_businesses_permission");
  });

  it("un visitante anónimo no lee carritos, pedidos ni direcciones", async () => {
    const anon = createTestAnonClient();
    await placed();
    for (const table of ["public_carts", "public_cart_items", "delivery_requests", "delivery_customers", "delivery_addresses", "delivery_businesses"]) {
      const { data, error } = await anon.from(table).select("*").limit(1);
      expect(Boolean(error) || (data ?? []).length === 0, table).toBe(true);
    }
    expect((await anon.rpc("delivery_cash_in_hand", { p_shift_id: randomUUID() })).error).toBeTruthy();
  });

  it("el libro de efectivo no se edita", async () => {
    const shiftId = await openShift();
    await expect(sql`update delivery_cash_entries set amount = 1 where shift_id = ${shiftId}`).rejects.toThrow("DELIVERY_APPEND_ONLY");
    await expect(sql`delete from delivery_cash_entries where shift_id = ${shiftId}`).rejects.toThrow("DELIVERY_APPEND_ONLY");
  });

  it("un hexágono es de una sola zona y el punto dice cuál", async () => {
    expect((await zoneAt(db(), CENTER))?.id).toBe(seed.zoneId);
    expect(await zoneAt(db(), { lat: 19.5, lng: -99.1 })).toBeNull();
    expect(await createZone(db(), { name: "ITest Domicilio Dos", municipio: "Chimalhuacán", ...CENTER })).toMatchObject({ ok: false, error: { code: "conflict" } });
  });
});
