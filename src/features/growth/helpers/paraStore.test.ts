import { describe, expect, it } from "vitest";

import { STARTER_CATALOGS } from "@/features/catalog/catalogDefinitions";
import { GIRO_COPY } from "@/features/growth/constants/giroCopy";
import { GIRO_STORE, STORE_COLOR_VALUES, storeColorsFor } from "@/features/growth/constants/paraStore";
import { buildParaStore, orderFrom, sanitizeStorePrefs, storePlace } from "@/features/growth/helpers/paraStore";
import { signLines } from "@/features/growth/helpers/storeSignFile";

import type { LeadAdsSource } from "@/features/growth/interfaces/prospectAds";

const lead = { address: "AVENIDA AMANECER RANCHERO", colonia: "BENITO JUAREZ", municipio: "Nezahualcóyotl" };
const source: LeadAdsSource = { businessName: "TAQUERIA LUPITA", giro: "taqueria", colonia: lead.colonia, municipio: lead.municipio, edits: {}, backgrounds: { giro: "https://x/local.jpg", producto: "https://x/taco.jpg" } };

describe("GIRO_STORE", () => {
  it("cada giro vende cosas que sí están en su catálogo y tiene un color ofrecido", () => {
    for (const giro of Object.keys(GIRO_COPY)) {
      const spec = GIRO_STORE[giro];
      const catalog = STARTER_CATALOGS.find((entry) => entry.key === giro);
      const names = new Set([...(catalog?.products ?? []), ...(catalog?.services ?? [])].map((item) => item.name));
      expect(spec, giro).toBeDefined();
      for (const name of [...spec.items, ...(spec.starItem ? [spec.starItem] : [])]) expect(names, `${giro}: ${name}`).toContain(name);
      expect(storeColorsFor(giro).map((color) => color.value)).toContain(spec.color);
      expect(STORE_COLOR_VALUES).toContain(spec.color);
    }
  });
});

describe("buildParaStore", () => {
  it("arma la tienda con su nombre, su calle y los productos de su giro", () => {
    const store = buildParaStore(source, lead, {});
    expect(store).toMatchObject({ name: "Taqueria Lupita", place: "Avenida Amanecer Ranchero, Benito Juarez", color: "#b93815", star: { name: "Taco al pastor", price: 15 }, starIsExample: true, services: false });
    expect(store.items.map((item) => item.name)).toEqual(["Taco de bistec", "Gringa", "Quesadilla"]);
  });

  it("respeta su color y el precio que puso en su anuncio", () => {
    const store = buildParaStore({ ...source, edits: { prod: { text: "Taco de suadero", price: "20" } } }, lead, { color: "#0b6b50" });
    expect(store).toMatchObject({ color: "#0b6b50", star: { name: "Taco de suadero", price: 20 }, starIsExample: false });
  });

  it("sin foto va con su color y no inventa productos", () => {
    expect(buildParaStore(source, lead, { photos: false })).toMatchObject({ heroUrl: null, photoUrl: null, items: [] });
  });

  it("los servicios se agendan", () => {
    expect(buildParaStore({ ...source, giro: "veterinaria" }, lead, {})).toMatchObject({ services: true, star: { name: "Consulta general" } });
  });
});

describe("storePlace", () => {
  it("se salta el relleno del DENUE", () => {
    expect(storePlace({ address: "CALLE NINGUNO 8", colonia: "VIDRIEROS", municipio: "Chimalhuacán" })).toBe("Vidrieros, Chimalhuacán");
    expect(storePlace({ address: null, colonia: null, municipio: "Nezahualcóyotl" })).toBe("Neza");
  });
});

describe("sanitizeStorePrefs", () => {
  it("solo deja los colores ofrecidos", () => {
    expect(sanitizeStorePrefs({ color: "#0b6b50", photos: false, x: 1 })).toEqual({ color: "#0b6b50", photos: false });
    expect(sanitizeStorePrefs({ color: "red;background:url(x)" })).toEqual({});
    expect(sanitizeStorePrefs(null)).toEqual({});
  });
});

describe("orderFrom", () => {
  it("suma solo lo que pidió", () => {
    expect(orderFrom([{ name: "Taco", price: 15 }, { name: "Gringa", price: 55 }, { name: "Agua", price: 25 }], [3, 0, 1])).toEqual({
      lines: [{ name: "Taco", quantity: 3, total: 45 }, { name: "Agua", quantity: 1, total: 25 }],
      total: 70,
    });
  });
});

describe("signLines", () => {
  it("parte el nombre en renglones que caben", () => {
    expect(signLines((text) => text.length * 10, "Abarrotes y Cremería Don Beto", 180)).toEqual(["Abarrotes y", "Cremería Don Beto"]);
  });
});
