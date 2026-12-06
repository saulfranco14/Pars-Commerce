import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { createTestServiceClient, sql } from "@/test/integration/setup";
import { getCheckout, placeCheckout } from "@/features/domicilio/services/checkoutService";
import { payStop } from "@/features/domicilio/services/courierService";
import { saveAddress } from "@/features/domicilio/services/customerService";
import { placeRequest } from "@/features/domicilio/services/requestService";
import { listSaved, repeatSaved, saveFromRequest } from "@/features/domicilio/services/savedListService";
import { getSupply } from "@/features/domicilio/services/supplyService";
import { cancelByNeighbor, getTracking } from "@/features/domicilio/services/trackingService";
import { ANA, anasRequest, CENTER, cleanupDelivery, FINGERPRINT, LUNCH, OTHER_DEVICE, requestRow, run, seedDelivery, stopsOf, type DeliverySeed } from "@/test/integration/domicilio/deliveryFixtures";

import type { PlaceRequestInput } from "@/features/domicilio/interfaces/request";

let seed: DeliverySeed;
const admin = () => createTestServiceClient();

beforeEach(async () => {
  await cleanupDelivery();
  seed = await seedDelivery();
});
afterAll(cleanupDelivery);

async function placed(patch: Partial<PlaceRequestInput> = {}) {
  const result = await placeRequest(admin(), anasRequest(seed, patch), LUNCH);
  if (!result.ok) throw new Error(result.error.message);
  return result.data;
}

async function openShift(courierId = seed.courierId) {
  return run<string>("delivery_open_shift", { p_courier_id: courierId, p_zone_id: seed.zoneId, p_window_key: "comida", p_float: 1000, p_actor_id: seed.operatorId });
}

const assign = (requestId: string, courierId = seed.courierId) => run("delivery_assign", { p_request_id: requestId, p_courier_id: courierId, p_actor_id: seed.operatorId });
const answer = (requestId: string, accepts: boolean) => run("delivery_courier_answer", { p_request_id: requestId, p_courier_id: seed.courierId, p_accepts: accepts });
const giveRoll = (courierId: string, prefix: string, first: number, last: number) =>
  run("delivery_give_seal_roll", { p_courier_id: courierId, p_prefix: prefix, p_first: first, p_last: last, p_actor_id: seed.operatorId });

async function shopping(patch: Partial<PlaceRequestInput> = {}) {
  const request = await placed(patch);
  const shiftId = await openShift();
  await run("delivery_confirm", { p_request_id: request.id, p_actor_id: seed.operatorId });
  await assign(request.id);
  const stops = await stopsOf(request.id);
  const at = (tenantId: string) => stops.find((stop) => stop.tenant_id === tenantId)!;
  return { request, shiftId, stops, beto: at(seed.beto.tenantId), leti: at(seed.leti.tenantId), pato: at(seed.pato.tenantId) };
}

async function buy(stop: Record<string, unknown>) {
  return run("delivery_close_stop", {
    p_stop_id: stop.id,
    p_courier_id: seed.courierId,
    p_ticket_path: "ticket.jpg",
    p_items: [{ id: stop.item_id, status: "comprado", unit_price: Number(stop.unit_price) }],
  });
}

async function businessPoint(tenantId: string) {
  const [row] = await sql`select lat, lng from delivery_businesses where tenant_id = ${tenantId}`;
  return { lat: Number(row.lat), lng: Number(row.lng) };
}

async function seal(stop: Record<string, unknown>, folio: string, point: { lat: number; lng: number }) {
  return run<number>("delivery_seal_stop", { p_stop_id: stop.id, p_courier_id: seed.courierId, p_folio: folio, p_photo_path: "sello.jpg", p_lat: point.lat, p_lng: point.lng });
}

describe("sellos", () => {
  it("sin rollo no hay turno; cada folio una vez, cerca del negocio y sólo del suyo", async () => {
    await sql`update delivery_zones set seals_required = true where id = ${seed.zoneId}`;
    await expect(openShift()).rejects.toThrow("DELIVERY_FEW_SEALS");

    await giveRoll(seed.courierId, "a", 1, 12);
    await expect(giveRoll(seed.otherCourierId, "A", 10, 20)).rejects.toThrow("DELIVERY_SEALS_OVERLAP");
    await giveRoll(seed.otherCourierId, "B", 1, 10);

    const { beto, leti } = await shopping();
    const atBeto = await businessPoint(seed.beto.tenantId);
    await expect(seal(beto, "A-1", { lat: atBeto.lat + 0.01, lng: atBeto.lng })).rejects.toThrow("DELIVERY_SEAL_FAR");
    expect(await seal(beto, "a-1", atBeto)).toBe(11);
    const atLeti = await businessPoint(seed.leti.tenantId);
    await expect(seal(leti, "A-1", atLeti)).rejects.toThrow("DELIVERY_SEAL_USED");
    await expect(seal(leti, "B-1", atLeti)).rejects.toThrow("DELIVERY_SEAL_NOT_YOURS");
    await expect(run("delivery_stop_unsealed", { p_stop_id: leti.id, p_courier_id: seed.courierId, p_photo_path: "bolsa.jpg" })).rejects.toThrow("DELIVERY_SEALS_LEFT");

    // Paying for a bag nobody sealed is refused before anything is stored.
    const unsealed = await payStop(admin(), seed.courierId, { stopId: leti.id, items: [{ id: leti.item_id, status: "comprado", unitPrice: 130 }], ticket: null });
    expect(unsealed).toMatchObject({ ok: false, error: { code: "conflict" } });

    const [{ folio }] = await sql`select folio from delivery_stop_seals where stop_id = ${beto.id}`;
    expect(folio).toBe("A-1");
  });

  it("sin sellos la bolsa va engrapada con foto", async () => {
    await sql`update delivery_zones set seals_required = true where id = ${seed.zoneId}`;
    await giveRoll(seed.courierId, "C", 1, 10);
    const { beto } = await shopping();
    await sql`
      insert into delivery_stop_seals (folio, roll_id, stop_id, photo_path, lat, lng)
      select 'C-' || n, r.id, ${beto.id}, 'x.jpg', 0, 0 from delivery_seal_rolls r, generate_series(1, 10) n where r.courier_id = ${seed.courierId}`;
    await run("delivery_stop_unsealed", { p_stop_id: beto.id, p_courier_id: seed.courierId, p_photo_path: "bolsa.jpg" });
    const [stop] = await sql`select unsealed_photo_path from delivery_stops where id = ${beto.id}`;
    expect(stop.unsealed_photo_path).toBe("bolsa.jpg");
  });
});

describe("la liga del negocio", () => {
  it("no ve nada hasta confirmar; Listo, llegó, pagado y «No recibí» queda registrado", async () => {
    const request = await placed();
    const [pending] = await sql`select supply_token from delivery_stops where request_id = ${request.id} and tenant_id = ${seed.leti.tenantId}`;
    expect(await getSupply(admin(), pending.supply_token)).toMatchObject({ ok: false, error: { code: "not_found" } });

    await openShift();
    await run("delivery_confirm", { p_request_id: request.id, p_actor_id: seed.operatorId });
    await assign(request.id);
    const token = pending.supply_token as string;
    const view = await getSupply(admin(), token);
    expect(view).toMatchObject({ ok: true, data: { status: "pendiente", forName: "Ana", total: 130, courier: { name: "ITest Luis" } } });
    // The business never learns where the neighbor lives or their phone.
    expect(JSON.stringify(view)).not.toContain("Agrarismo 12");
    expect(JSON.stringify(view)).not.toContain(ANA);

    await run("delivery_supply_ready", { p_supply_token: token });
    const leti = (await stopsOf(request.id)).find((stop) => stop.tenant_id === seed.leti.tenantId)!;
    expect(leti).toMatchObject({ status: "aceptado" });
    expect(leti.ready_at).not.toBeNull();

    await run("delivery_stop_arrived", { p_stop_id: leti.id, p_courier_id: seed.courierId });
    await expect(run("delivery_supply_paid", { p_supply_token: token, p_received: true })).rejects.toThrow("DELIVERY_WRONG_STATE");
    await buy(leti);
    await run("delivery_supply_paid", { p_supply_token: token, p_received: false });
    const [complaint] = await sql`select count(*)::int as n from delivery_events where request_id = ${request.id} and type = 'negocio_no_recibio'`;
    expect(complaint.n).toBe(1);
    await run("delivery_supply_paid", { p_supply_token: token, p_received: true });
    const after = await getSupply(admin(), token);
    expect(after.ok && after.data.businessPaidAt).toBeTruthy();
    expect(after.ok && after.data.paidAmount).toBe(130);
  });
});

describe("el repartidor", () => {
  it("tres rechazos seguidos lo pausan; al volver recibe otra vez", async () => {
    await openShift();
    const request = await placed();
    await run("delivery_confirm", { p_request_id: request.id, p_actor_id: seed.operatorId });
    for (let time = 0; time < 3; time += 1) {
      await assign(request.id);
      expect(await answer(request.id, false)).toBe("confirmado");
    }
    const [courier] = await sql`select rejections_in_row, paused_at from delivery_couriers where user_id = ${seed.courierId}`;
    expect(courier.rejections_in_row).toBe(3);
    expect(courier.paused_at).not.toBeNull();
    await expect(assign(request.id)).rejects.toThrow("DELIVERY_COURIER_PAUSED");

    await run("delivery_courier_resume", { p_courier_id: seed.courierId });
    await assign(request.id);
    expect(await answer(request.id, true)).toBe("comprando");
    await expect(answer(request.id, false)).rejects.toThrow("DELIVERY_ALREADY_BOUGHT");
  });

  it("la propina se dice después del código y sólo con el turno abierto", async () => {
    const { request, shiftId, stops } = await shopping();
    await expect(run("delivery_set_tip", { p_request_id: request.id, p_courier_id: seed.courierId, p_tip: 20 })).rejects.toThrow("DELIVERY_WRONG_STATE");
    for (const stop of stops) await buy(stop);
    const { delivery_code: code } = await requestRow(request.id);
    await run("delivery_complete", { p_request_id: request.id, p_courier_id: seed.courierId, p_code: code, p_tip: null });
    await run("delivery_set_tip", { p_request_id: request.id, p_courier_id: seed.courierId, p_tip: 20 });
    expect((await requestRow(request.id)).tip_amount).toBe("20.00");

    await run("delivery_close_shift", { p_shift_id: shiftId, p_handed_in: 1000, p_reason: null, p_actor_id: seed.operatorId });
    await expect(run("delivery_set_tip", { p_request_id: request.id, p_courier_id: seed.courierId, p_tip: 30 })).rejects.toThrow("DELIVERY_WRONG_STATE");
  });
});

describe("pedir y seguir el pedido", () => {
  const home = {
    kind: "casa" as const,
    label: "Casa",
    street: "Av. Agrarismo",
    number: "12",
    colonia: "Xochitenco",
    reference: "Portón verde",
    recipientName: "Ana",
    recipientPhone: ANA,
    isDefault: true,
    ...CENTER,
  };
  const checkout = (addressId: string) => ({
    idempotencyKey: `itest-domicilio-${addressId}`,
    mode: "domicilio" as const,
    addressId,
    scheduledFor: null,
    contactName: "Ana Morales",
    contactPhone: ANA,
    recipientName: null,
    recipientPhone: null,
    paymentMethod: "efectivo" as const,
    cashWith: 500,
    tipAmount: 0,
    ifMissing: "quitar" as const,
  });

  it("la lista de este teléfono se pide con su dirección guardada y se sigue con su liga", async () => {
    const context = await getCheckout(admin(), FINGERPRINT, LUNCH);
    expect(context).toMatchObject({ ok: true, data: { blocker: null, zone: { id: seed.zoneId, fee: 0 }, addresses: [], activeToken: null } });
    expect(context.ok && context.data.list.total).toBe(246);

    expect(await placeCheckout(admin(), FINGERPRINT, { ...checkout("sin-direccion"), addressId: null }, LUNCH)).toMatchObject({ ok: false, error: { code: "validation" } });
    const address = await saveAddress(admin(), FINGERPRINT, home);
    if (!address.ok) throw new Error(address.error.message);
    const order = await placeCheckout(admin(), FINGERPRINT, checkout(address.data.id), LUNCH);
    if (!order.ok) throw new Error(order.error.message);

    const again = await getCheckout(admin(), FINGERPRINT, LUNCH);
    expect(again.ok && again.data.activeToken).toBe(order.data.token);
    const tracked = await getTracking(admin(), order.data.token);
    expect(tracked).toMatchObject({ ok: true, data: { status: "por_confirmar", total: 246, change: 254, code: null, canCancel: true } });
    expect(tracked.ok && tracked.data.stops.map((stop) => stop.name)).toEqual(["Don Beto", "Doña Leti", "Pato"]);

    const cancelled = await cancelByNeighbor(admin(), order.data.token, { reason: "Ya no lo necesito", note: null, keepBought: false });
    expect(cancelled).toMatchObject({ ok: true, data: { status: "cancelado", called: false } });
    expect(await getTracking(admin(), order.data.token)).toMatchObject({ ok: true, data: { status: "cancelado", canCancel: false } });
  });

  it("el código aparece sólo en camino; lo que llegó se guarda y se repite", async () => {
    const address = await saveAddress(admin(), FINGERPRINT, home);
    if (!address.ok) throw new Error(address.error.message);
    const order = await placeCheckout(admin(), FINGERPRINT, checkout(address.data.id), LUNCH);
    if (!order.ok) throw new Error(order.error.message);
    const [{ id }] = await sql`select id from delivery_requests where public_token = ${order.data.token}`;

    await openShift();
    await run("delivery_confirm", { p_request_id: id, p_actor_id: seed.operatorId });
    await assign(id);
    expect(await saveFromRequest(admin(), FINGERPRINT, order.data.token)).toMatchObject({ ok: false, error: { code: "not_found" } });
    for (const stop of await stopsOf(id)) await buy(stop);

    const onTheWay = await getTracking(admin(), order.data.token);
    const { delivery_code: code } = await requestRow(id);
    expect(onTheWay).toMatchObject({ ok: true, data: { status: "en_camino", code, courier: { name: "ITest Luis" } } });
    await run("delivery_complete", { p_request_id: id, p_courier_id: seed.courierId, p_code: code, p_tip: 15 });
    expect(await getTracking(admin(), order.data.token)).toMatchObject({ ok: true, data: { status: "entregado", code: null, tip: 15 } });

    // Another device cannot keep someone else's request.
    expect(await saveFromRequest(admin(), OTHER_DEVICE, order.data.token)).toMatchObject({ ok: false, error: { code: "not_found" } });
    const saved = await saveFromRequest(admin(), FINGERPRINT, order.data.token);
    if (!saved.ok) throw new Error(saved.error.message);
    const [list] = await listSaved(admin(), FINGERPRINT);
    expect(list).toMatchObject({ id: saved.data.id, products: 3, available: 3, total: 246, changes: [] });

    await sql`update products set price = 140 where id = ${seed.leti.productId}`;
    const [changed] = await listSaved(admin(), FINGERPRINT);
    expect(changed.changes).toEqual(["Producto leti subió de $130 a $140."]);
    expect(await repeatSaved(admin(), FINGERPRINT, saved.data.id)).toEqual({ ok: true, data: { added: 3, skipped: 0 } });
    const [{ n }] = await sql`select count(*)::int as n from public_cart_items i join public_carts c on c.id = i.cart_id where c.fingerprint_id = ${FINGERPRINT}`;
    expect(n).toBe(3);
  });
});
