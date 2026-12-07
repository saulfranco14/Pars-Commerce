import { randomBytes, randomUUID } from "crypto";
import sharp from "sharp";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { createTestServiceClient, sql } from "@/test/integration/setup";
import { signPermission } from "@/features/domicilio/services/businessPermissionService";
import { saveBusinessProduct } from "@/features/domicilio/services/businessProductService";
import { getBusiness, listBusinesses, saveBusinessHow, setBusinessStatus, startBusiness } from "@/features/domicilio/services/businessService";
import { hoursFromVisit } from "@/features/domicilio/helpers/visitHours";
import { CENTER, cleanupDelivery, db, seedDelivery, type DeliverySeed } from "@/test/integration/domicilio/deliveryFixtures";

const NAME = "itest-domicilio Pollería Mari";
let seed: DeliverySeed;

async function cleanupVisit() {
  const paths = await sql`select permission_path from delivery_businesses where permission_path is not null and tenant_id in (select id from tenants where slug like 'itest-domicilio%')`;
  if (paths.length) await createTestServiceClient().storage.from("delivery-private").remove(paths.map((row) => row.permission_path as string));
  await sql`delete from delivery_business_requests where business_name like 'itest-domicilio%'`;
  await sql`delete from platform_admins where user_id in (select id from auth.users where email like 'itest-domicilio%')`;
  await cleanupDelivery();
}

beforeEach(async () => {
  await cleanupVisit();
  seed = await seedDelivery();
  await sql`insert into platform_admins (user_id) values (${seed.operatorId})`;
});
afterAll(cleanupVisit);

const visit = (patch: Record<string, unknown> = {}) => ({
  name: NAME,
  giro: "polleria",
  contactName: "María",
  contactPhone: "",
  addressText: "Av. Agrarismo 31",
  reference: "Junto a la farmacia",
  lat: CENTER.lat + 0.0012,
  lng: CENTER.lng,
  provisioningKey: randomUUID(),
  ...patch,
});

async function signature(): Promise<string> {
  const png = await sharp(randomBytes(120 * 40 * 3), { raw: { width: 120, height: 40, channels: 3 } }).png().toBuffer();
  return `data:image/png;base64,${png.toString("base64")}`;
}

async function started() {
  const result = await startBusiness(db(), seed.operatorId, visit());
  if (!result.ok) throw new Error(result.error.message);
  return result.data.tenantId;
}

describe("alta en la visita", () => {
  it("nace en borrador, escondido, con el catálogo de pollería listo para pedir por gramos", async () => {
    const [request] = await sql`
      insert into delivery_business_requests (business_name, giro, place_text) values ('itest-domicilio pollos mary', 'polleria', 'Agrarismo') returning id`;
    const input = visit({ requestId: request.id });
    const first = await startBusiness(db(), seed.operatorId, input);
    if (!first.ok) throw new Error(first.error.message);
    const again = await startBusiness(db(), seed.operatorId, input);
    expect(again).toMatchObject({ ok: true, data: { tenantId: first.data.tenantId } });

    const tenantId = first.data.tenantId;
    const [business] = await sql`select status, zone_id, giro, served_hot from delivery_businesses where tenant_id = ${tenantId}`;
    expect(business).toMatchObject({ status: "borrador", zone_id: seed.zoneId, giro: "polleria", served_hot: false });
    const [tenant] = await sql`select public_store_enabled, accepting_orders, business_type from tenants where id = ${tenantId}`;
    expect(tenant).toMatchObject({ public_store_enabled: false, accepting_orders: false, business_type: "polleria" });
    const [custody] = await sql`select status from tenant_memberships where tenant_id = ${tenantId} and user_id = ${seed.operatorId}`;
    expect(custody.status).toBe("active");
    const [pechuga] = await sql`
      select p.track_stock, d.sold_by, d.gram_options, d.specs from products p join delivery_product_details d on d.product_id = p.id
      where p.tenant_id = ${tenantId} and p.name = 'Pechuga'`;
    expect(pechuga).toMatchObject({ track_stock: false, sold_by: "kilo", gram_options: [250, 500, 750, 1000, 1500, 2000] });
    expect(pechuga.specs.map((group: { label: string }) => group.label)).toEqual(["Corte", "Piel"]);
    const [asked] = await sql`select tenant_id, status from delivery_business_requests where id = ${request.id}`;
    expect(asked).toMatchObject({ tenant_id: tenantId, status: "agendado" });
  });

  it("fuera de las zonas no se registra", async () => {
    expect(await startBusiness(db(), seed.operatorId, visit({ lat: 20.6, lng: -100.4 }))).toMatchObject({ ok: false, error: { message: "Ese punto está fuera de las zonas de reparto." } });
  });
});

describe("permiso", () => {
  it("sin horario no se firma; con la firma queda publicado y recibe pedidos", async () => {
    const tenantId = await started();
    expect(await signPermission(db(), seed.operatorId, tenantId, { signedBy: "María", signature: await signature() })).toMatchObject({ ok: false, error: { message: "Antes de firmar falta: horario." } });

    expect(await saveBusinessHow(db(), tenantId, { level: "acompanado", payMethod: "efectivo", prepMinutes: 10, servedHot: false, hours: hoursFromVisit({ days: [1, 2, 3, 4, 5, 6], opens: "07:00", closes: "16:00" }) })).toEqual({ ok: true, data: null });
    expect(await signPermission(db(), seed.operatorId, tenantId, { signedBy: "María", signature: "data:image/png;base64,AAAA" })).toMatchObject({ ok: false, error: { message: "Pide que firme en el recuadro." } });

    const signed = await signPermission(db(), seed.operatorId, tenantId, { signedBy: "María Hernández", signature: await signature() });
    expect(signed).toMatchObject({ ok: true, data: { status: "publicado", permission_signed_by: "María Hernández", missing: [] } });
    const [tenant] = await sql`select public_store_enabled, accepting_orders, catalog_review_status, settings->'business_hours'->>'mode' as hours from tenants where id = ${tenantId}`;
    expect(tenant).toMatchObject({ public_store_enabled: true, accepting_orders: true, catalog_review_status: "approved", hours: "weekly" });
    const [row] = await sql`select permission_path from delivery_businesses where tenant_id = ${tenantId}`;
    const { data } = await createTestServiceClient().storage.from("delivery-private").download(row.permission_path);
    expect(data?.size).toBeGreaterThan(100);

    const list = await listBusinesses(db());
    const zone = list.ok ? list.data.find((item) => item.zoneId === seed.zoneId) : null;
    expect(zone?.readiness.mix.find((item) => item.giro === "polleria")?.have).toBe(2);
  });

  it("pausar le quita pedidos; la baja lo esconde", async () => {
    const tenantId = await started();
    expect(await setBusinessStatus(db(), tenantId, "pausado")).toMatchObject({ ok: false, error: { message: "Primero firma su permiso." } });
    await saveBusinessHow(db(), tenantId, { level: "celular", payMethod: "transferencia", prepMinutes: 5, servedHot: false, hours: hoursFromVisit({ days: [0], opens: "08:00", closes: "14:00" }) });
    await signPermission(db(), seed.operatorId, tenantId, { signedBy: "María", signature: await signature() });

    await setBusinessStatus(db(), tenantId, "pausado");
    expect((await sql`select accepting_orders, public_store_enabled from tenants where id = ${tenantId}`)[0]).toMatchObject({ accepting_orders: false, public_store_enabled: true });
    await setBusinessStatus(db(), tenantId, "baja");
    expect((await sql`select public_store_enabled from tenants where id = ${tenantId}`)[0]).toMatchObject({ public_store_enabled: false });
    const detail = await getBusiness(db(), tenantId);
    expect(detail).toMatchObject({ ok: true, data: { status: "baja", level: "celular", pay_method: "transferencia" } });
  });
});

describe("productos", () => {
  it("uno por kilo con preguntas se guarda; uno por pieza no acepta gramos", async () => {
    const tenantId = await started();
    const sale = { sold_by: "kilo" as const, gram_options: [1000, 500, 500], by_money: true, weight_g: null, specs: [{ label: " Corte ", choices: ["Entero", "En piezas"], multiple: false }], allow_note: true };
    const created = await saveBusinessProduct(db(), tenantId, null, { name: "Muslo sin piel", price: 88, isPublic: true, sale });
    if (!created.ok) throw new Error(created.error.message);
    expect(created.data.sale).toMatchObject({ gram_options: [500, 1000], specs: [{ label: "Corte" }] });
    const [product] = await sql`select unit, track_stock, slug from products where id = ${created.data.id}`;
    expect(product).toMatchObject({ unit: "kg", track_stock: false, slug: "muslo-sin-piel" });

    const piece = await saveBusinessProduct(db(), tenantId, created.data.id, { name: "Muslo sin piel", price: 88, isPublic: true, sale: { ...sale, sold_by: "pieza" } });
    expect(piece).toMatchObject({ ok: false, error: { message: "Sólo lo que se vende por kilo se pide en gramos o por dinero." } });
    const twin = await saveBusinessProduct(db(), tenantId, null, { name: "Muslo sin piel", price: 90, isPublic: true, sale });
    expect(twin.ok && (await sql`select slug from products where id = ${twin.data.id}`)[0].slug).toBe("muslo-sin-piel-2");
  });
});
