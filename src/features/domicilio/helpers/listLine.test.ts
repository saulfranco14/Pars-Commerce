import { describe, expect, it } from "vitest";

import { priceListLine, sameLine } from "@/features/domicilio/helpers/listLine";
import { defaultSale } from "@/features/domicilio/helpers/productSale";

const pechuga = defaultSale({ name: "Pechuga", unit: "kg" });
const tortilla = defaultSale({ name: "Tortilla de maíz", unit: "kg" });
const garrafon = defaultSale({ name: "Garrafón de 20 litros, relleno", unit: "unit" });
const corte = [{ label: "Corte", choice: "Aplanada" }, { label: "Piel", choice: "Sin piel" }];

describe("una línea de la lista", () => {
  it("¾ kg de pechuga aplanada y sin piel cuesta $97.50 y guarda la nota", () => {
    expect(priceListLine(pechuga, 130, { grams: 750, specs: corte, note: "  Bien delgada " })).toEqual({
      ok: true,
      line: { grams: 750, money: null, unitPrice: 97.5, specs: corte, note: "Bien delgada" },
    });
  });

  it("$20 de tortilla cuesta exactamente $20 y son unos 835 g", () => {
    expect(priceListLine(tortilla, 24, { money: 20, specs: [{ label: "Cómo la quieres", choice: "Recién salida" }] })).toMatchObject({ ok: true, line: { money: 20, unitPrice: 20, grams: 835 } });
    expect(priceListLine(pechuga, 130, { money: 50, specs: corte })).toEqual({ ok: false, message: "Este producto no se vende por dinero." });
  });

  it("sin cantidad, sin corte o con una opción inventada no pasa", () => {
    expect(priceListLine(pechuga, 130, { specs: corte })).toEqual({ ok: false, message: "Elige cuánto quieres." });
    expect(priceListLine(pechuga, 130, { grams: 500, specs: [{ label: "Piel", choice: "Sin piel" }] })).toEqual({ ok: false, message: "Elige cómo quieres «Corte»." });
    expect(priceListLine(pechuga, 130, { grams: 500, specs: [...corte.slice(1), { label: "Corte", choice: "Frita" }] })).toEqual({ ok: false, message: "Elige una opción válida en «Corte»." });
  });

  it("lo que va por pieza no acepta gramos y cuesta su precio", () => {
    expect(priceListLine(garrafon, 35, {})).toMatchObject({ ok: true, line: { grams: null, unitPrice: 35 } });
    expect(priceListLine(garrafon, 35, { grams: 500 })).toEqual({ ok: false, message: "Este producto se pide por pieza." });
  });

  it("la misma pechuga con otro corte es otra línea; igual, sólo suma", () => {
    const a = { grams: 500, money: null, specs: corte, note: null };
    expect(sameLine(a, { ...a, specs: [...corte].reverse() })).toBe(true);
    expect(sameLine(a, { ...a, specs: [{ label: "Corte", choice: "Entera" }, corte[1]] })).toBe(false);
    expect(sameLine(a, { ...a, grams: 750 })).toBe(false);
  });
});
