import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { sql } from "@/test/integration/setup";
import { askForBusiness } from "@/features/domicilio/services/missingBusinessService";
import { getStorePage, getZonePage, neighborSitemapPaths, searchZone } from "@/features/domicilio/services/neighborhoodService";
import { CENTER, cleanupDelivery, createShop, db, seedDelivery, type DeliverySeed } from "@/test/integration/domicilio/deliveryFixtures";

let seed: DeliverySeed;
let zone: { municipio_slug: string; slug: string };
const HOURS = { business_hours: { mode: "always", days: [] } };

async function cleanupPages() {
  await sql`delete from delivery_business_requests where business_name like 'itest-domicilio%'`;
  await cleanupDelivery();
}

beforeEach(async () => {
  await cleanupPages();
  seed = await seedDelivery();
  for (const [shop, slug] of [[seed.beto, "beto"], [seed.leti, "leti"], [seed.pato, "pato"]] as const) {
    await sql`update tenants set site_slug = ${`itest-domicilio-${slug}`}, settings = ${sql.json(HOURS)} where id = ${shop.tenantId}`;
  }
  await sql`update products set name = 'Pechuga de pollo', image_url = '/catalog/starter/pollo.webp' where id = ${seed.leti.productId}`;
  [zone] = await sql`select municipio_slug, slug from delivery_zones where id = ${seed.zoneId}`;
});
afterAll(cleanupPages);

describe("lo que ve el vecino", () => {
  it("sólo negocios publicados y visibles, cada uno con su giro y su portada", async () => {
    const borrador = await createShop(seed.zoneId, "mari", { name: "Pollos Mari", giro: "polleria", level: "acompanado", price: 90, offset: 0.003 });
    await sql`update delivery_businesses set status = 'borrador' where tenant_id = ${borrador.tenantId}`;
    await sql`update tenants set site_slug = 'itest-domicilio-mari' where id = ${borrador.tenantId}`;
    await sql`update tenants set public_store_enabled = false where id = ${seed.beto.tenantId}`;

    const page = await getZonePage(zone.municipio_slug, zone.slug);
    expect(page?.businesses.map((business) => business.name).sort()).toEqual(["Doña Leti", "Pato"]);
    const leti = page?.businesses.find((business) => business.name === "Doña Leti");
    expect(leti).toMatchObject({ giroLabel: "Pollo", coverUrl: "/catalog/starter/pollo.webp", status: { open: true } });
    expect(page?.popular.map((product) => product.name)).toEqual(["Pechuga de pollo"]);
    expect(page?.giros.map((giro) => giro.slug)).toEqual(["pollerias", "tortillerias"]);

    expect(await getStorePage("itest-domicilio-mari")).toBeNull();
    const store = await getStorePage("itest-domicilio-leti");
    expect(store).toMatchObject({ zone: { id: seed.zoneId }, products: [{ name: "Pechuga de pollo", sale: { sold_by: "pieza" } }] });
    expect(store?.week.every((row) => row.text === "Abierto siempre")).toBe(true);
  });

  it("busca sin acentos ni plurales, dentro de la zona", async () => {
    const found = await searchZone(seed.zoneId, "POLLOS");
    expect(found.products.map((product) => product.name)).toEqual(["Pechuga de pollo"]);
    expect((await searchZone(seed.zoneId, "dona leti")).businesses.map((business) => business.name)).toEqual(["Doña Leti"]);
    expect(await searchZone(seed.zoneId, "x")).toEqual({ products: [], businesses: [] });
  });

  it("la colonia entra al sitemap con 5 negocios, no antes", async () => {
    const path = `/a-domicilio/${zone.municipio_slug}/${zone.slug}`;
    expect(await neighborSitemapPaths()).not.toContain(path);
    for (const key of ["uno", "dos"]) {
      const shop = await createShop(seed.zoneId, key, { name: `Tienda ${key}`, giro: "tienda", level: "tlaco", price: 10, offset: 0.001 });
      await sql`update tenants set site_slug = ${`itest-domicilio-${key}`} where id = ${shop.tenantId}`;
    }
    const paths = await neighborSitemapPaths();
    expect(paths).toContain(path);
    expect(paths).toContain(`${path}/abarrotes`);
    expect(paths).not.toContain(`${path}/pollerias`);
  });
});

describe("¿Falta tu negocio?", () => {
  it("guarda nombre, giro, lugar y el punto sólo si es de México", async () => {
    expect(await askForBusiness(db(), { name: "itest-domicilio Pollería Mari", giro: "polleria", placeText: "En Agrarismo, junto a la farmacia", phone: "55 1234 5678", lat: CENTER.lat, lng: CENTER.lng })).toEqual({ ok: true, data: null });
    expect(await askForBusiness(db(), { name: "itest-domicilio Tortillas Chuy", giro: "tortilleria", placeText: "Por el mercado", phone: "", lat: 40, lng: 3 })).toEqual({ ok: true, data: null });
    expect(await askForBusiness(db(), { name: "itest-domicilio X", giro: "joyeria", placeText: "Centro", phone: "", lat: null, lng: null })).toMatchObject({ ok: false, error: { message: "Elige qué vende." } });

    const rows = await sql`select business_name, giro, phone_e164, cell is not null as has_cell, status from delivery_business_requests where business_name like 'itest-domicilio%' order by business_name`;
    expect(rows).toEqual([
      { business_name: "itest-domicilio Pollería Mari", giro: "polleria", phone_e164: "+525512345678", has_cell: true, status: "nuevo" },
      { business_name: "itest-domicilio Tortillas Chuy", giro: "tortilleria", phone_e164: null, has_cell: false, status: "nuevo" },
    ]);
  });
});
