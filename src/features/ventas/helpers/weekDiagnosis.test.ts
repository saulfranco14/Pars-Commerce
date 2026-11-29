import { describe, expect, it } from "vitest";

import { acceptNarrative, allowedNumbers } from "@/features/ventas/helpers/reportNarrative";
import { buildSalesNumbers, stockOutDates } from "@/features/ventas/helpers/salesNumbers";
import { buildGuide, dailyMinimum, diagnose, fallbackNarrative, proposeTask, reviewTask } from "@/features/ventas/helpers/weekDiagnosis";
import { oneInEvery, parseOpinions } from "@/features/zona/helpers/zoneOpinions";
import { distanceM, offsetM } from "@/lib/geo/distance";

import type { PaidOrderRow, SalesInput } from "@/features/ventas/helpers/salesNumbers";
import type { ZoneSnapshot } from "@/features/zona/interfaces/zone";

const CONTEXT = { giroLabel: "Desayunos", place: "Chimalhuacán, Estado de México" };
// Monday's report for the week of Monday 23 to Sunday 29 November 2026.
const END = "2026-11-29";

function orders(date: string, count: number, total: number, hour = 10, prefix = date): PaidOrderRow[] {
  return Array.from({ length: count }, (_, index) => ({ id: `${prefix}-${hour}-${index}`, total: total / count, date, hour }));
}

function sampleInput(overrides: Partial<SalesInput> = {}): SalesInput {
  const previous = ["2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20", "2026-11-21", "2026-11-22"].flatMap((date) => [...orders(date, 6, 900, 7), ...orders(date, 4, 400, 12)]);
  const current = ["2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28", "2026-11-29"].flatMap((date) => [...orders(date, 3, 600, 7), ...orders(date, 5, 650, 12)]);
  const juice = (list: PaidOrderRow[], per: number) => list.filter((order) => order.hour === 7).slice(0, per).map((order) => ({ orderId: order.id, productId: "jugo", quantity: 1 }));
  return {
    orders: [...previous, ...current],
    items: [...juice(previous, 18), ...juice(current, 7)],
    productNames: { jugo: "Jugo verde" },
    zeroStock: [{ productId: "jugo", date: "2026-11-26" }],
    unpaid: { count: 3, total: 410 },
    end: END,
    openDay: null,
    context: CONTEXT,
    ...overrides,
  };
}

const ZONE: ZoneSnapshot = {
  municipio: "Chimalhuacán", summary: null, points: [], mapsCompared: true, benchmark: null, opinions: null, giroCounted: true,
  newPlaces: [{ name: "Jugos y Licuados Lupe", distanceM: 280, rating: 4.6, reviews: 12, hours: "7:00–14:00" }],
};

describe("buildSalesNumbers", () => {
  const sales = buildSalesNumbers(sampleInput());

  it("compares money, sales and ticket against the week before", () => {
    expect(sales.total).toBe(8750);
    expect(sales.previousTotal).toBe(9100);
    expect(sales.change).toBe(-4);
    expect(sales.orders).toBe(56);
    expect(sales.previousOrders).toBe(70);
    expect(sales.ticket).toBe(156);
    expect(sales.previousTicket).toBe(130);
  });

  it("finds the two hours that lost the most sales", () => {
    expect(sales.hourDrop).toEqual({ fromHour: 6, toHour: 8, orders: 21, previousOrders: 42 });
    expect(sales.bestHours).toEqual({ fromHour: 11, toHour: 13 });
  });

  it("names the product that ran out and when", () => {
    expect(sales.soldOut).toEqual([{ productId: "jugo", name: "Jugo verde", date: "2026-11-26", units: 7, previousUnits: 18 }]);
    expect(sales.recordedDays).toBe(7);
  });
});

describe("stockOutDates", () => {
  it("rebuilds the stock backwards and keeps the first day it hit zero", () => {
    const movements = [
      { productId: "a", delta: -5, date: "2026-11-24", at: "2026-11-24T15:00:00Z" },
      { productId: "a", delta: 10, date: "2026-11-25", at: "2026-11-25T15:00:00Z" },
      { productId: "a", delta: -10, date: "2026-11-27", at: "2026-11-27T15:00:00Z" },
    ];
    // 5 → 0 on the 24th, 10 on the 25th, 0 again on the 27th: today it has 0.
    expect(stockOutDates({ a: 0 }, movements, "2026-11-23", END)).toEqual([{ productId: "a", date: "2026-11-24" }]);
    expect(stockOutDates({ a: 3 }, movements, "2026-11-23", END)).toEqual([]);
  });
});

describe("dailyMinimum", () => {
  it("matches the viability fixture: 13,000 fixed, 40% margin, 26 days → 1,250 a day", () => {
    const sales = buildSalesNumbers(sampleInput());
    const minimum = dailyMinimum({ monthlyFixed: 13_000, costRatio: 0.6, openDays: 26 }, sales);
    expect(minimum.dailyMinimum).toBe(1250);
    expect(minimum.averageDaily).toBe(1250);
    expect(minimum.gap).toBe(0);
  });
});

describe("diagnose", () => {
  const sales = buildSalesNumbers(sampleInput());
  const causes = diagnose({ sales, zone: ZONE, productPrices: { jugo: 90 } });

  it("puts what the business controls first: stock, then unpaid orders", () => {
    expect(causes.slice(0, 2).map((cause) => cause.id)).toEqual(["agotado:jugo", "sin-pagar"]);
    expect(causes[0].text).toContain("jueves");
    expect(causes[0].amount).toBe(990);
  });

  it("only says «coincide» about the new place nearby", () => {
    const hour = causes.find((cause) => cause.id === "horario");
    expect(hour?.level).toBe("coincide");
    expect(hour?.text).toContain("Jugos y Licuados Lupe");
  });

  it("sends the task to the product that ran out and reviews it next week", () => {
    const task = proposeTask({ sales, tenantSlug: "lupita" });
    expect(task?.action?.href).toBe("/dashboard/lupita/productos");
    expect(task?.metric).toEqual({ kind: "product_units", productId: "jugo", name: "Jugo verde", target: 18 });
    const next = buildSalesNumbers(sampleInput({ zeroStock: [], items: sampleInput().orders.filter((order) => order.date >= "2026-11-23" && order.hour === 7).slice(0, 19).map((order) => ({ orderId: order.id, productId: "jugo", quantity: 1 })) }));
    const review = reviewTask(task, next);
    expect(review?.met).toBe(true);
    expect(review?.result).toContain("no prueba");
  });

  it("writes a verdict and four guide screens without the model", () => {
    const task = proposeTask({ sales, tenantSlug: "lupita" });
    expect(fallbackNarrative(sales, causes, ZONE).verdict).toBe("Bajó 4%: se le acabó Jugo verde y 3 pedidos sin pagar.");
    expect(buildGuide({ sales, causes, task, zone: ZONE, outside: null }).map((step) => step.key)).toEqual(["como", "afuera", "porque", "tarea"]);
  });

  it("asks to register sales when there are none", () => {
    const empty = buildSalesNumbers(sampleInput({ orders: [], items: [], zeroStock: [], unpaid: { count: 0, total: 0 } }));
    expect(diagnose({ sales: empty, zone: null, productPrices: {} })).toEqual([]);
    expect(proposeTask({ sales: empty, tenantSlug: "x" })?.id).toBe("registrar");
  });
});

describe("acceptNarrative", () => {
  const sales = buildSalesNumbers(sampleInput());
  const causes = diagnose({ sales, zone: ZONE, productPrices: { jugo: 90 } });
  const allowed = allowedNumbers({ sales, causes, zone: ZONE });

  it("keeps text whose numbers all come from the facts", () => {
    expect(acceptNarrative('{"verdict":"Bajó 4%: se acabó el jugo verde","sub":"Además 3 pedidos sin pagar por $410."}', allowed)).toEqual({ verdict: "Bajó 4%: se acabó el jugo verde", sub: "Además 3 pedidos sin pagar por $410." });
  });

  it("drops invented numbers and causal claims about the outside", () => {
    expect(acceptNarrative('{"verdict":"Bajó 15% por la lluvia","sub":"x"}', allowed)).toBeNull();
    expect(acceptNarrative('{"verdict":"Bajó 4% debido a la juguería","sub":"x"}', allowed)).toBeNull();
    expect(acceptNarrative("sin json", allowed)).toBeNull();
  });
});

describe("zone helpers", () => {
  it("measures distances and offsets like the SQL", () => {
    expect(Math.round(distanceM({ lat: 19.4205, lng: -98.9505 }, { lat: 19.4205 + 500 / 111_195, lng: -98.9505 }))).toBe(500);
    expect(offsetM({ lat: 19.42, lng: -98.95 }, { lat: 19.42, lng: -98.949 }).dx).toBeGreaterThan(100);
  });

  it("parses opinions and the «1 de cada N»", () => {
    expect(parseOpinions('```json\n{"items":["Sporting Las Flores se llena los domingos."]}\n```')).toEqual(["Sporting Las Flores se llena los domingos."]);
    expect(parseOpinions("nada")).toEqual([]);
    expect(oneInEvery(9800, 48)).toBe(204);
    expect(oneInEvery(0, 10)).toBeNull();
  });
});
