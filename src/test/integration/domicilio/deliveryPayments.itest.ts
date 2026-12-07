import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { createTestServiceClient, sql } from "@/test/integration/setup";
import { getCheckout, placeCheckout } from "@/features/domicilio/services/checkoutService";
import { saveAddress } from "@/features/domicilio/services/customerService";
import { getCutsBoard, reviewShift } from "@/features/domicilio/services/cutsService";
import { actOnPayment, creditBalance, getPaymentsBoard, giveCredit, submitTransfer } from "@/features/domicilio/services/paymentService";
import { placeRequest } from "@/features/domicilio/services/requestService";
import { cancelByNeighbor, getTracking } from "@/features/domicilio/services/trackingService";
import { saveZoneSettings } from "@/features/domicilio/services/zoneSettingsService";
import { addZone } from "@/features/domicilio/services/zoneService";
import { deliveryDb } from "@/features/domicilio/services/deliveryDb";
import { ANA, anasRequest, CENTER, cashOf, cleanupDelivery, FINGERPRINT, LUNCH, requestRow, run, seedDelivery, stopsOf, type DeliverySeed } from "@/test/integration/domicilio/deliveryFixtures";

import type { PlaceRequestInput } from "@/features/domicilio/interfaces/request";
import type { ZoneSettingsInput } from "@/features/domicilio/interfaces/payments";

const PHONE = `+52${ANA}`;
const CLABE = "012180001234567891";
// The smallest valid PNG: one transparent pixel.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");

let seed: DeliverySeed;
const admin = () => createTestServiceClient();

beforeEach(async () => {
  await cleanupDelivery();
  seed = await seedDelivery();
  await sql`update delivery_zones set transfer_enabled = true, transfer_clabe = ${CLABE}, transfer_holder = 'Tlaco Pruebas', card_enabled = true where id = ${seed.zoneId}`;
});
afterAll(cleanupDelivery);

const trust = () => sql`insert into delivery_phones (phone_e164, trust) values (${PHONE}, 'confiable') on conflict (phone_e164) do update set trust = 'confiable'`;

async function placed(patch: Partial<PlaceRequestInput>) {
  const result = await placeRequest(admin(), anasRequest(seed, { cashWith: null, ...patch }), LUNCH);
  if (!result.ok) throw new Error(result.error.message);
  return result.data;
}

const submit = (token: string) => run("delivery_submit_transfer", { p_public_token: token, p_proof_path: "comprobante.png" });
const paymentOf = async (requestId: string) => (await sql`select * from delivery_payments where request_id = ${requestId} order by created_at desc limit 1`)[0];
const review = (paymentId: string, received: number, reason: string | null = null, next: string | null = null) =>
  actOnPayment(admin(), seed.operatorId, paymentId, { action: "revisar", received, reason, next: next as never });

async function deliver(requestId: string, missing: string[] = []) {
  const shiftId = await run<string>("delivery_open_shift", { p_courier_id: seed.courierId, p_zone_id: seed.zoneId, p_window_key: "comida", p_float: 1000, p_actor_id: seed.operatorId });
  const { status } = await requestRow(requestId);
  if (status === "por_confirmar") await run("delivery_confirm", { p_request_id: requestId, p_actor_id: seed.operatorId });
  await run("delivery_assign", { p_request_id: requestId, p_courier_id: seed.courierId, p_actor_id: seed.operatorId });
  for (const stop of await stopsOf(requestId)) {
    const gone = missing.includes(stop.tenant_id as string);
    await run("delivery_close_stop", {
      p_stop_id: stop.id,
      p_courier_id: seed.courierId,
      p_ticket_path: gone ? null : "ticket.jpg",
      p_items: [{ id: stop.item_id, status: gone ? "falta" : "comprado", unit_price: gone ? null : Number(stop.unit_price) }],
    });
  }
  const { delivery_code: code } = await requestRow(requestId);
  const done = await run<{ collect: number; give_back: number }>("delivery_complete", { p_request_id: requestId, p_courier_id: seed.courierId, p_code: code, p_tip: null });
  return { shiftId, done };
}

describe("transferencia", () => {
  it("nada se compra hasta revisar el comprobante; aprobada, un teléfono confiable pasa directo", async () => {
    await trust();
    const request = await placed({ paymentMethod: "transferencia" });
    expect(await requestRow(request.id)).toMatchObject({ status: "por_confirmar", payment_status: "pendiente" });
    await expect(run("delivery_confirm", { p_request_id: request.id, p_actor_id: seed.operatorId })).rejects.toThrow("DELIVERY_NOT_PAID");

    const tracked = await getTracking(admin(), request.publicToken);
    expect(tracked).toMatchObject({ ok: true, data: { payment: { status: "pendiente", due: 246, paid: 0, account: { clabe: CLABE, holder: "Tlaco Pruebas" }, issue: null } } });

    expect(await submitTransfer(admin(), request.publicToken, null)).toMatchObject({ ok: false, error: { code: "validation" } });
    const proof = new File([PNG], "comprobante.png", { type: "image/png" });
    expect(await submitTransfer(admin(), request.publicToken, proof)).toEqual({ ok: true, data: null });
    expect(await submitTransfer(admin(), request.publicToken, proof)).toMatchObject({ ok: false, error: { code: "conflict" } });

    const board = await getPaymentsBoard(admin());
    if (!board.ok) throw new Error(board.error.message);
    const row = board.data.reviewing.find((item) => item.requestId === request.id)!;
    expect(row).toMatchObject({ number: request.number, amount: 246, goodsTotal: 246, fee: 0 });
    expect(row.proofUrl).toContain("comprobante");

    expect(await review(row.id, 246)).toEqual({ ok: true, data: null });
    expect(await requestRow(request.id)).toMatchObject({ status: "confirmado", payment_status: "pagado" });
    expect(await review(row.id, 246)).toMatchObject({ ok: false });
  });

  it("si falta, manda la diferencia; un teléfono nuevo todavía se confirma por llamada", async () => {
    const request = await placed({ paymentMethod: "transferencia" });
    await submit(request.publicToken);
    const first = await paymentOf(request.id);
    expect(await review(first.id, 200)).toMatchObject({ ok: false, error: { code: "validation" } });
    expect(await review(first.id, 200, "La cantidad no coincide", "transferir")).toEqual({ ok: true, data: null });

    const tracked = await getTracking(admin(), request.publicToken);
    expect(tracked).toMatchObject({ ok: true, data: { payment: { status: "pendiente", due: 46, paid: 200, issue: { reason: "La cantidad no coincide", received: 200, next: "transferir" } } } });

    await submit(request.publicToken);
    const second = await paymentOf(request.id);
    expect(Number(second.amount)).toBe(46);
    await review(second.id, 46);
    expect(await requestRow(request.id)).toMatchObject({ status: "por_confirmar", payment_status: "pagado" });
    await run("delivery_confirm", { p_request_id: request.id, p_actor_id: seed.operatorId });
  });

  it("si paga lo que falta en efectivo, el repartidor lo cobra en la puerta", async () => {
    const request = await placed({ paymentMethod: "transferencia" });
    await submit(request.publicToken);
    const payment = await paymentOf(request.id);
    expect(await review(payment.id, 0, "No aparece en la cuenta", "efectivo")).toMatchObject({ ok: false, error: { code: "validation" } });
    await review(payment.id, 200, "La cantidad no coincide", "efectivo");
    expect(await requestRow(request.id)).toMatchObject({ payment_status: "pagado" });

    const { shiftId, done } = await deliver(request.id);
    expect(Number(done.collect)).toBe(46);
    expect(Number(done.give_back)).toBe(0);
    expect(await cashOf(shiftId)).toBe(1000 - 246 + 46);
  });

  it("cancelar y devolver: lo que sí llegó queda por devolver hasta marcarlo", async () => {
    const request = await placed({ paymentMethod: "transferencia" });
    await submit(request.publicToken);
    const payment = await paymentOf(request.id);
    await review(payment.id, 100, "La cantidad no coincide", "cancelar");
    expect(await requestRow(request.id)).toMatchObject({ status: "cancelado" });
    expect(await getTracking(admin(), request.publicToken)).toMatchObject({ ok: true, data: { payment: { issue: { next: "cancelar", received: 100 } } } });

    const board = await getPaymentsBoard(admin());
    const refund = board.ok ? board.data.toReturn.find((item) => item.number === request.number) : undefined;
    expect(refund).toMatchObject({ amount: 100, method: "transferencia" });
    expect(await actOnPayment(admin(), seed.operatorId, refund!.id, { action: "devuelto" })).toEqual({ ok: true, data: null });
    expect(await actOnPayment(admin(), seed.operatorId, refund!.id, { action: "devuelto" })).toMatchObject({ ok: false });
  });
});

describe("tarjeta", () => {
  it("el mismo pago de Mercado Pago cuenta una vez; lo que no hubo se devuelve en la puerta", async () => {
    await trust();
    const request = await placed({ paymentMethod: "tarjeta" });
    await run("delivery_card_paid", { p_request_id: request.id, p_external_id: "itest-mp-1", p_amount: 246 });
    await run("delivery_card_paid", { p_request_id: request.id, p_external_id: "itest-mp-1", p_amount: 246 });
    const [{ n }] = await sql`select count(*)::int as n from delivery_payments where request_id = ${request.id}`;
    expect(n).toBe(1);
    expect(await requestRow(request.id)).toMatchObject({ status: "confirmado", payment_status: "pagado" });

    const { shiftId, done } = await deliver(request.id, [seed.leti.tenantId]);
    expect(Number(done.collect)).toBe(0);
    expect(Number(done.give_back)).toBe(130);
    expect(await cashOf(shiftId)).toBe(1000 - 92 - 24 - 130);

    const cuts = await getCutsBoard(admin());
    const shift = cuts.ok ? cuts.data.shifts.find((row) => row.id === shiftId) : undefined;
    expect(shift).toMatchObject({ float: 1000, paidBusinesses: 116, collected: 0, returned: 130, expected: 754, closedAt: null });
  });
});

describe("saldo a favor", () => {
  const home = { kind: "casa" as const, label: "Casa", street: "Av. Agrarismo", number: "12", colonia: "Xochitenco", reference: "Portón verde", recipientName: "Ana", recipientPhone: ANA, isDefault: true, ...CENTER };

  it("sólo paga el envío y vuelve si el pedido se cancela", async () => {
    await sql`update delivery_zones set fees = '{20,25,30}', credit_enabled = true where id = ${seed.zoneId}`;
    expect(await giveCredit(admin(), seed.operatorId, { phone: ANA, amount: 600, reason: "Llegó tarde" })).toMatchObject({ ok: false, error: { code: "validation" } });
    expect(await giveCredit(admin(), seed.operatorId, { phone: ANA, amount: 20, reason: "Llegó tarde" })).toEqual({ ok: true, data: { balance: 20 } });

    const address = await saveAddress(admin(), FINGERPRINT, home);
    if (!address.ok) throw new Error(address.error.message);
    // Credit goes to someone who already ordered, so this device already knows its phone.
    await sql`update delivery_customers set phone_e164 = ${PHONE} where id = (select customer_id from delivery_addresses where id = ${address.data.id})`;
    const context = await getCheckout(admin(), FINGERPRINT, LUNCH);
    expect(context).toMatchObject({ ok: true, data: { zone: { fee: 30, credit: 20 } } });
    const order = await placeCheckout(admin(), FINGERPRINT, {
      idempotencyKey: "itest-domicilio-saldo",
      mode: "domicilio",
      addressId: address.data.id,
      scheduledFor: null,
      contactName: "Ana Morales",
      contactPhone: ANA,
      recipientName: null,
      recipientPhone: null,
      paymentMethod: "efectivo",
      cashWith: null,
      tipAmount: 0,
      ifMissing: "quitar",
    }, LUNCH);
    if (!order.ok) throw new Error(order.error.message);
    const [row] = await sql`select id, delivery_fee, credit_used, total from delivery_requests where public_token = ${order.data.token}`;
    expect(row).toMatchObject({ delivery_fee: "10.00", credit_used: "20.00", total: "256.00" });
    expect(await creditBalance(admin(), PHONE)).toBe(0);
    expect(Number(await run("delivery_apply_credit", { p_request_id: row.id }))).toBe(0);
    expect(await getTracking(admin(), order.data.token)).toMatchObject({ ok: true, data: { creditUsed: 20, fee: 10, total: 256 } });

    await cancelByNeighbor(admin(), order.data.token, { reason: "Ya no lo necesito", note: null, keepBought: false });
    expect(await creditBalance(admin(), PHONE)).toBe(20);
  });
});

describe("cortes y ajustes", () => {
  it("un corte que no cuadra queda por revisar hasta que alguien lo revisa", async () => {
    const shiftId = await run<string>("delivery_open_shift", { p_courier_id: seed.courierId, p_zone_id: seed.zoneId, p_window_key: "comida", p_float: 1000, p_actor_id: seed.operatorId });
    await run("delivery_close_shift", { p_shift_id: shiftId, p_handed_in: 980, p_reason: "Di mal un cambio · Pedido 318", p_actor_id: seed.courierId });
    const board = await getCutsBoard(admin());
    if (!board.ok) throw new Error(board.error.message);
    expect(board.data.shifts.find((row) => row.id === shiftId)).toMatchObject({ expected: 1000, handedIn: 980, difference: -20, reason: "Di mal un cambio · Pedido 318", reviewedAt: null });

    expect(await reviewShift(admin(), seed.operatorId, shiftId, "Lo hablamos")).toEqual({ ok: true, data: null });
    expect(await reviewShift(admin(), seed.operatorId, shiftId, null)).toMatchObject({ ok: false });
    const [row] = await sql`select review_note from delivery_shifts where id = ${shiftId}`;
    expect(row.review_note).toBe("Lo hablamos");
  });

  it("la transferencia necesita cuenta y una zona sin negocios no abre", async () => {
    const values: ZoneSettingsInput = {
      open: true,
      externalCouriers: false,
      cash: true,
      transfer: true,
      card: false,
      credit: false,
      seals: false,
      minBusinesses: null,
      clabe: "",
      holder: "",
      bank: "",
      fees: [0, 0, 0],
      minPurchase: 0,
      maxFloat: 1000,
      firstOrderCap: 400,
      orderCap: 700,
    };
    expect(await saveZoneSettings(admin(), seed.zoneId, values)).toMatchObject({ ok: false, error: { code: "validation" } });
    const saved = await saveZoneSettings(admin(), seed.zoneId, { ...values, clabe: CLABE, holder: "Tlaco Pruebas", fees: [10, 15, 20] });
    expect(saved).toMatchObject({ ok: true, data: { open: true, transfer: true, clabe: CLABE, fees: [10, 15, 20] } });

    await sql`update delivery_zones set status = 'armando' where id = ${seed.zoneId}`;
    expect(await saveZoneSettings(admin(), seed.zoneId, { ...values, clabe: CLABE, holder: "Tlaco Pruebas" })).toMatchObject({ ok: false, error: { code: "conflict" } });
    expect(await saveZoneSettings(admin(), seed.zoneId, { ...values, open: false, transfer: false })).toMatchObject({ ok: true, data: { status: "armando", open: false } });
    // Launch rule: lowering the minimum and opening is one save.
    expect(await saveZoneSettings(admin(), seed.zoneId, { ...values, transfer: false, minBusinesses: 1 })).toMatchObject({ ok: true, data: { status: "abierta", minBusinesses: 1, missing: 0 } });
  });

  it("crear zona pide el centro y no pisa otra zona", async () => {
    expect(await addZone(deliveryDb(admin()), { name: "ITest Sin Centro", municipio: "Chimalhuacán" })).toMatchObject({ ok: false, error: { code: "validation" } });
    expect(await addZone(deliveryDb(admin()), { name: "ITest Encima", municipio: "Chimalhuacán", ...CENTER })).toMatchObject({ ok: false, error: { code: "conflict" } });
  });
});
