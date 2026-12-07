import { describe, expect, it } from "vitest";

import { loadKg, rankCouriers, requestMinutes } from "@/features/domicilio/helpers/dispatch";
import { currentWindow, isDeliverableAt, maxListStopsAt, upcomingWindows, vehiclesAt } from "@/features/domicilio/helpers/openWindows";
import { changeToCarry, deliveryFee, needsApproval, priceLimit } from "@/features/domicilio/helpers/pricing";
import { gramsForMoney, gramsLabel, linePrice, lineSummary, specsProblem } from "@/features/domicilio/helpers/productSale";
import { orderStops } from "@/features/domicilio/helpers/stopOrder";
import { isGiroIndexable, isZoneIndexable, zoneReadiness } from "@/features/domicilio/helpers/zoneReadiness";
import { DEFAULT_TRIP_LIMITS, REQUIRED_MIX } from "@/features/domicilio/constants/delivery";
import { cellOf, cellPolygon, zoneCellsAround } from "@/lib/geo/hex";

import type { CourierCandidate } from "@/features/domicilio/interfaces/request";
import type { DeliveryWindow } from "@/features/domicilio/interfaces/zone";

const XOCHITENCO = { lat: 19.4299, lng: -98.965 };
const TACOS_LUPITA = { lat: 19.40416, lng: -99.00129 };
const WINDOWS: DeliveryWindow[] = [
  { key: "temprano", start: "05:00", end: "08:00", vehicles: ["bici", "moto", "auto"] },
  { key: "dia", start: "08:00", end: "20:00", vehicles: ["pie", "bici", "moto", "auto"] },
  { key: "noche", start: "20:00", end: "23:00", vehicles: ["bici", "moto", "auto"] },
];
/** Mexico City is UTC-6 all year. */
const mexico = (time: string) => new Date(`2026-12-05T${time}:00-06:00`);

describe("hexágonos", () => {
  it("una zona son 7 hexágonos con el del centro primero", () => {
    const cells = zoneCellsAround(XOCHITENCO);
    expect(cells).toHaveLength(7);
    expect(cells[0]).toBe(cellOf(XOCHITENCO));
    expect(cellPolygon(cells[0])).toHaveLength(6);
  });

  it("Xochitenco y la zona de Tacos Lupita no comparten ninguno", () => {
    const other = new Set(zoneCellsAround(TACOS_LUPITA));
    expect(zoneCellsAround(XOCHITENCO).some((cell) => other.has(cell))).toBe(false);
  });
});

describe("precios", () => {
  it("el envío depende de cuántos negocios y es gratis si el vecino pasa", () => {
    const zone = { fees: [29, 37, 45] as [number, number, number] };
    expect(deliveryFee(zone, 3, "domicilio")).toBe(45);
    expect(deliveryFee(zone, 3, "recoger")).toBe(0);
    expect(deliveryFee({ fees: [0, 0, 0] }, 2, "domicilio")).toBe(0);
    expect(deliveryFee(zone, 6, "domicilio")).toBe(45);
  });

  it("permite hasta 10% más y pregunta de ahí en adelante", () => {
    expect(priceLimit(130)).toBe(143);
    expect(needsApproval(130, 136)).toBe(false);
    expect(needsApproval(130, 143)).toBe(false);
    expect(needsApproval(130, 148)).toBe(true);
    expect(needsApproval(130, 148, 148)).toBe(false);
  });

  it("calcula el cambio que hay que llevar", () => {
    expect(changeToCarry(246, 500)).toBe(254);
    expect(changeToCarry(246, 246)).toBeNull();
    expect(changeToCarry(246, null)).toBeNull();
  });
});

describe("orden de las paradas", () => {
  const door = { lat: 19.43, lng: -98.96 };
  const near = { tenantId: "tortillas", lat: 19.4301, lng: -98.9601, servedHot: true };
  const middle = { tenantId: "pollo", lat: 19.431, lng: -98.963, servedHot: false };
  const far = { tenantId: "abarrotes", lat: 19.433, lng: -98.967, servedHot: false };

  it("va de lo lejano a la puerta", () => {
    expect(orderStops([near, middle, far], door).map((stop) => stop.tenantId)).toEqual(["abarrotes", "pollo", "tortillas"]);
  });

  it("deja lo caliente al final aunque alargue el viaje", () => {
    const hotFar = { ...far, servedHot: true };
    const coldNear = { ...near, servedHot: false };
    expect(orderStops([hotFar, middle, coldNear], door).at(-1)?.tenantId).toBe("abarrotes");
  });
});

describe("horarios", () => {
  it("abre de 5:00 a 23:00 en hora de México", () => {
    expect(currentWindow(WINDOWS, mexico("04:59"))).toBeNull();
    expect(currentWindow(WINDOWS, mexico("05:00"))?.key).toBe("temprano");
    expect(currentWindow(WINDOWS, mexico("12:30"))?.key).toBe("dia");
    expect(currentWindow(WINDOWS, mexico("22:59"))?.key).toBe("noche");
    expect(currentWindow(WINDOWS, mexico("23:00"))).toBeNull();
  });

  it("a pie sólo de 8:00 a 20:00", () => {
    expect(vehiclesAt(WINDOWS, mexico("06:30"))).toEqual(["bici", "moto", "auto"]);
    expect(vehiclesAt(WINDOWS, mexico("08:00"))).toEqual(["pie", "bici", "moto", "auto"]);
    expect(vehiclesAt(WINDOWS, mexico("20:00"))).toEqual(["bici", "moto", "auto"]);
    expect(vehiclesAt(WINDOWS, mexico("23:30"))).toEqual([]);
  });

  it("un horario puede ser sólo de ciertos días", () => {
    const weekdays: DeliveryWindow[] = [{ key: "semana", start: "05:00", end: "23:00", days: [1, 2, 3, 4, 5] }];
    expect(currentWindow(weekdays, mexico("10:00"))).toBeNull();
    expect(upcomingWindows(weekdays, mexico("10:00"), 1)[0].startsAt.toISOString()).toBe("2026-12-07T11:00:00.000Z");
  });

  it("una lista tiene hasta 6 negocios, y a la hora en que sólo se va a pie, 4", () => {
    const onFoot: DeliveryWindow[] = [{ key: "pie", start: "08:00", end: "20:00", vehicles: ["pie"] }];
    expect(maxListStopsAt(WINDOWS, DEFAULT_TRIP_LIMITS, 6, mexico("21:00"))).toBe(6);
    expect(maxListStopsAt(onFoot, DEFAULT_TRIP_LIMITS, 6, mexico("12:00"))).toBe(4);
    expect(maxListStopsAt(WINDOWS, DEFAULT_TRIP_LIMITS, 6, mexico("23:30"))).toBe(0);
  });

  it("propone los siguientes, aunque sean de mañana", () => {
    const next = upcomingWindows(WINDOWS, mexico("23:30"));
    expect(next.map((item) => item.window.key)).toEqual(["temprano", "dia"]);
    expect(next[0].startsAt.toISOString()).toBe("2026-12-06T11:00:00.000Z");
  });

  it("sólo acepta programar dentro de un horario futuro", () => {
    expect(isDeliverableAt(WINDOWS, mexico("19:00"), mexico("16:00"))).toBe(true);
    expect(isDeliverableAt(WINDOWS, mexico("23:30"), mexico("16:00"))).toBe(false);
    expect(isDeliverableAt(WINDOWS, mexico("13:00"), mexico("16:00"))).toBe(false);
  });
});

describe("peso y cómo lo quiere", () => {
  const corte = { label: "Corte", choices: ["Entera", "Aplanada"], multiple: false };
  const extras = { label: "Extras", choices: ["Sin hueso", "Limpia"], multiple: true };

  it("escribe los gramos como en el mostrador", () => {
    expect([250, 500, 750, 1000, 1500, 1200, 2000].map(gramsLabel)).toEqual(["250 g", "½ kg", "¾ kg", "1 kg", "1½ kg", "1.2 kg", "2 kg"]);
  });

  it("cobra los gramos pedidos y convierte pesos a gramos", () => {
    expect(linePrice({ sold_by: "kilo" }, 130, 750)).toBe(97.5);
    expect(linePrice({ sold_by: "kilo" }, 130, null)).toBeNull();
    expect(linePrice({ sold_by: "kilo" }, 130, 30)).toBeNull();
    expect(linePrice({ sold_by: "pieza" }, 44, null)).toBe(44);
    expect(linePrice({ sold_by: "pieza" }, 44, 500)).toBeNull();
    expect(gramsForMoney(24, 20)).toBe(835);
    expect(gramsForMoney(24, 10)).toBe(415);
  });

  it("pide una respuesta por grupo y sólo opciones del negocio", () => {
    expect(specsProblem([corte], [{ label: "Corte", choice: "Aplanada" }])).toBeNull();
    expect(specsProblem([corte], [])).toMatch(/Corte/);
    expect(specsProblem([corte], [{ label: "Corte", choice: "Frita" }])).toMatch(/válida/);
    expect(specsProblem([corte, extras], [{ label: "Corte", choice: "Entera" }])).toBeNull();
    expect(specsProblem([corte], [{ label: "Corte", choice: "Entera" }, { label: "Color", choice: "Rojo" }])).toMatch(/ya no está/);
  });

  it("resume la línea para el repartidor", () => {
    expect(lineSummary("Pechuga", 750, [{ label: "Corte", choice: "Aplanada" }, { label: "Piel", choice: "Sin piel" }])).toBe("Pechuga · ¾ kg · Aplanada, Sin piel");
    expect(lineSummary("Aceite", null, [])).toBe("Aceite");
  });
});

describe("zona lista", () => {
  const full = REQUIRED_MIX.flatMap(({ giro, need }) => Array.from({ length: need }, () => giro));

  it("abre con los 25 negocios de la mezcla", () => {
    expect(full).toHaveLength(25);
    expect(zoneReadiness(full)).toMatchObject({ ready: true, missing: 0, total: 25 });
  });

  it("diez abarrotes no tapan la falta de una purificadora", () => {
    const giros = [...full.filter((giro) => giro !== "purificadora"), ...Array.from({ length: 10 }, () => "tienda")];
    expect(zoneReadiness(giros)).toMatchObject({ ready: false, missing: 1 });
  });

  it("con su propio mínimo cuenta negocios de cualquier giro", () => {
    expect(zoneReadiness(["tienda", "tienda", "polleria"], 5)).toMatchObject({ ready: false, missing: 2 });
    expect(zoneReadiness(["tienda", "tienda", "polleria", "comida", "comida"], 5)).toMatchObject({ ready: true, missing: 0 });
  });

  it("no manda a Google páginas casi vacías", () => {
    expect([isZoneIndexable(4), isZoneIndexable(5), isGiroIndexable(2), isGiroIndexable(3)]).toEqual([false, true, false, true]);
  });
});

describe("a quién le toca", () => {
  const leti = { lat: 19.4305, lng: -98.9655, level: "celular" as const };
  const beto = { lat: 19.4312, lng: -98.9662, level: "tlaco" as const };
  const pato = { lat: 19.4318, lng: -98.966, level: "acompanado" as const };
  const door = { lat: 19.4325, lng: -98.9668 };
  const request = { stops: [beto, leti, pato], door, cell: "88499532b7fffff", kg: 4.5, cashNeeded: 246 };
  const free = { stops: 0, kg: 0, cash: 0, minutesLeft: 0 };
  const allWeek = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, start: "05:00", end: "23:00" }));
  const base: CourierCandidate = { id: "a", vehicle: "bici", lat: 19.43, lng: -98.965, cells: [], hours: allWeek, activeRequests: 0, maxActive: 3, cashInHand: 1000, load: free };
  const ctx = (time: string) => ({ windows: WINDOWS, limits: DEFAULT_TRIP_LIMITS, at: mexico(time) });

  it("a las 21:10 no se le da a quien va a pie", () => {
    const ranking = rankCouriers([{ ...base, id: "luis", vehicle: "pie" }, { ...base, id: "marta" }], request, ctx("21:10"));
    expect(ranking.suggested.map((item) => item.id)).toEqual(["marta"]);
    expect(ranking.rejected).toEqual([{ id: "luis", reason: "hora" }]);
  });

  it("respeta el horario que cada quien eligió", () => {
    const evenings = [{ weekday: 6, start: "18:00", end: "23:00" }];
    expect(rankCouriers([{ ...base, hours: evenings }], request, ctx("12:00")).rejected[0].reason).toBe("su_horario");
    expect(rankCouriers([{ ...base, hours: evenings }], request, ctx("19:00")).suggested).toHaveLength(1);
  });

  it("a pie caben 4 negocios, en carro hasta 15 juntando listas", () => {
    const five = { ...request, stops: [beto, leti, pato, beto, leti] };
    expect(rankCouriers([{ ...base, vehicle: "pie" }], five, ctx("12:00")).rejected[0].reason).toBe("negocios");
    const car = { ...base, vehicle: "auto" as const, load: { stops: 9, kg: 20, cash: 300, minutesLeft: 25 } };
    expect(rankCouriers([car], { ...request, stops: [beto, leti, pato] }, ctx("12:00")).suggested).toHaveLength(1);
    expect(rankCouriers([{ ...car, load: { ...car.load, stops: 13 } }], request, ctx("12:00")).rejected[0].reason).toBe("negocios");
  });

  it("el peso y el fondo también cuentan", () => {
    expect(rankCouriers([{ ...base, vehicle: "pie" }], { ...request, kg: 20 }, ctx("12:00")).rejected[0].reason).toBe("peso");
    expect(rankCouriers([{ ...base, cashInHand: 200 }], request, ctx("12:00")).rejected[0].reason).toBe("fondo");
  });

  it("primero quien llega antes; conocer la colonia pesa 5 minutos", () => {
    const near = { ...base, id: "cerca" };
    const knows = { ...base, id: "conoce", lat: 19.4285, cells: [request.cell] };
    const busy = { ...base, id: "ocupado", load: { stops: 2, kg: 3, cash: 100, minutesLeft: 20 } };
    const ranking = rankCouriers([busy, near, knows], request, ctx("12:00"));
    expect(ranking.suggested.map((item) => item.id)).toEqual(["conoce", "cerca", "ocupado"]);
    expect(ranking.suggested[1].knowsArea).toBe(false);
  });

  it("nadie espera más del máximo de su vehículo", () => {
    const late = { ...base, load: { stops: 1, kg: 1, cash: 0, minutesLeft: 40 } };
    expect(rankCouriers([late], request, ctx("12:00")).rejected[0].reason).toBe("tiempo");
  });

  it("calcula el tiempo con camino, negocios y puerta", () => {
    const minutes = requestMinutes(request, "bici", base);
    expect(minutes).toBeGreaterThan(4 + 5 + 8 + 4);
    expect(minutes).toBeLessThan(30);
    expect(requestMinutes(request, "auto", base)).toBeGreaterThan(minutes);
  });

  it("suma los kilos de la lista", () => {
    expect(loadKg([{ quantity: 1, grams: 750, weightG: null }, { quantity: 2, grams: null, weightG: 900 }, { quantity: 1, grams: null, weightG: null }])).toBe(2.9);
  });
});
