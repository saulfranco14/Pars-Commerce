import { describe, expect, it } from "vitest";

import { lineDetail, priceListLine, priceTag } from "@/features/domicilio/helpers/listLine";
import { listOwner } from "@/features/domicilio/helpers/listOwner";
import { businessJsonLd } from "@/features/domicilio/helpers/neighborJsonLd";
import { arrivalRange, deliveryHours, openStatus, weekRows } from "@/features/domicilio/helpers/openStatus";
import { realPhoto } from "@/features/domicilio/helpers/photo";
import { choicesPhrase, defaultSale } from "@/features/domicilio/helpers/productSale";
import { formatPesos } from "@/features/qr/helpers/format";

import type { BusinessHours } from "@/features/configuracion/interfaces/businessHours";
import type { NeighborBusiness, ZoneRef } from "@/features/domicilio/interfaces/neighborhood";

const day = (open: string, close: string) => ({ closed: false, ranges: [{ open, close }] });
const closed = { closed: true, ranges: [] };
// Sunday 8 to 15, Monday and Tuesday closed, Wednesday to Saturday 7 to 21.
const leti: BusinessHours = { mode: "weekly", days: [day("08:00", "15:00"), closed, closed, day("07:00", "21:00"), day("07:00", "21:00"), day("07:00", "21:00"), day("07:00", "21:00")] };
const at = (iso: string) => new Date(`${iso}-06:00`);

describe("abierto o cerrado", () => {
  it("el sábado a mediodía dice hasta qué hora; en la noche, cuándo abre", () => {
    expect(openStatus(leti, true, at("2026-12-05T12:40:00"))).toEqual({ open: true, label: "Abierto", detail: "hasta 21:00" });
    expect(openStatus(leti, true, at("2026-12-05T22:00:00"))).toEqual({ open: false, label: "Cerrado", detail: "Abre mañana a las 8:00" });
    expect(openStatus(leti, true, at("2026-12-06T16:00:00"))).toEqual({ open: false, label: "Cerrado", detail: "Abre el miércoles a las 7:00" });
    expect(openStatus(leti, true, at("2026-12-09T06:00:00"))).toEqual({ open: false, label: "Cerrado", detail: "Abre a las 7:00" });
  });

  it("en pausa no recibe aunque sea su horario; la semana empieza en lunes y marca hoy", () => {
    expect(openStatus(leti, false, at("2026-12-05T12:40:00"))).toMatchObject({ open: false, detail: "Hoy no recibe pedidos" });
    const rows = weekRows(leti, at("2026-12-05T12:40:00"));
    expect(rows.map((row) => row.label)).toEqual(["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"]);
    expect(rows.find((row) => row.today)).toEqual({ label: "Sábado", text: "7:00 a 21:00", today: true });
    expect(rows[0].text).toBe("Cerrado");
  });

  it("horario de reparto de la zona y cuánto tarda en llegar", () => {
    expect(deliveryHours([{ key: "temprano", start: "05:00", end: "08:00" }, { key: "noche", start: "20:00", end: "23:00" }])).toBe("De 5:00 a 23:00");
    expect(arrivalRange(10)).toBe("20–30 min");
    expect(arrivalRange(3)).toBe("15–25 min");
  });
});

describe("cómo se lee un precio", () => {
  it("pesos sin centavos de más", () => {
    expect([formatPesos(130), formatPesos(97.5), formatPesos(1234)]).toEqual(["$130", "$97.50", "$1,234"]);
    expect(priceTag(130, { sold_by: "kilo" })).toBe("$130 el kilo");
    expect(priceTag(48, { sold_by: "pieza" })).toBe("$48");
  });

  it("la línea dice cuánto y cómo, en el orden del negocio aunque se toque al revés", () => {
    const pechuga = defaultSale({ name: "Pechuga", unit: "kg" });
    const priced = priceListLine(pechuga, 130, { grams: 750, specs: [{ label: "Piel", choice: "Sin piel" }, { label: "Corte", choice: "Aplanada" }] });
    expect(priced.ok && lineDetail(priced.line)).toBe("¾ kg · aplanada · sin piel");
    expect(lineDetail({ grams: 835, money: 20, specs: [{ label: "Cómo la quieres", choice: "Recién salida" }] })).toBe("$20 · unos 835 g · recién salida");
    expect(choicesPhrase(pechuga)).toBe("Entera, aplanada, en fajitas, en cubos o molida");
  });
});

describe("lo demás", () => {
  it("la lista vive aparte del carrito de /sitio y sólo acepta ids de dispositivo", () => {
    expect(listOwner("3f2b8c1e-aaaa-4bbb-8ccc-123456789abc")).toBe("mandado:3f2b8c1e-aaaa-4bbb-8ccc-123456789abc");
    expect(listOwner("corto")).toBeNull();
    expect(listOwner("mandado:x' or 1=1")).toBeNull();
  });

  it("el gris del catálogo no cuenta como foto", () => {
    expect(realPhoto("/catalog/starter-product.svg")).toBeNull();
    expect(realPhoto("/catalog/starter/abarrotes/pan.webp")).toBe("/catalog/starter/abarrotes/pan.webp");
  });

  it("los datos para Google llevan dirección, punto y horario, sin calificaciones", () => {
    const business = { name: "Pollería Doña Leti", giro: "polleria", addressText: "Av. Agrarismo 40", lat: 19.43, lng: -98.96, coverUrl: "/catalog/starter/pollo.webp", logoUrl: null } as NeighborBusiness;
    const zone = { name: "Xochitenco", municipio: "Chimalhuacán" } as ZoneRef;
    const data = businessJsonLd(business, zone, leti, "https://tlaco.app/sitio/leti/inicio", "https://tlaco.app");
    expect(data).toMatchObject({ "@type": "Store", image: "https://tlaco.app/catalog/starter/pollo.webp", address: { addressLocality: "Xochitenco, Chimalhuacán" } });
    expect(data.openingHoursSpecification).toHaveLength(5);
    expect(JSON.stringify(data)).not.toContain("aggregateRating");
  });
});
