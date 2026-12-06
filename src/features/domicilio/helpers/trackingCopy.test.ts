import { describe, expect, it } from "vitest";

import { boughtCount, namesList, stopLine, trackingHeadline } from "@/features/domicilio/helpers/trackingCopy";

import type { TrackedRequest, TrackedStop } from "@/features/domicilio/interfaces/tracking";

const stop = (over: Partial<TrackedStop>): TrackedStop => ({
  id: "s",
  tenantId: "t",
  name: "Don Beto",
  logoUrl: null,
  color: null,
  status: "pendiente",
  readyAt: null,
  arrivedAt: null,
  closedAt: null,
  subtotal: 92,
  seals: [],
  unsealed: false,
  items: [],
  ...over,
});

const request = (over: Partial<TrackedRequest>): TrackedRequest => ({
  number: 318,
  status: "comprando",
  mode: "domicilio",
  firstName: "Ana",
  createdAt: "2026-12-05T18:40:00Z",
  scheduledFor: null,
  deliveredAt: null,
  steps: [],
  stops: [stop({ status: "comprado" }), stop({ name: "Doña Leti" }), stop({ name: "Pato" })],
  code: null,
  goodsTotal: 246,
  fee: 0,
  total: 246,
  placedTotal: 246,
  tip: 0,
  paymentMethod: "efectivo",
  cashWith: 500,
  change: 254,
  address: null,
  courier: { name: "Luis Ortega", initials: "LO", vehicle: "moto", plates: null, phone: "+525500000000" },
  boughtTotal: 92,
  canCancel: true,
  cancellation: null,
  rated: false,
  helpPhone: "+525667047075",
  ...over,
});

describe("tracking copy", () => {
  it("counts businesses already bought", () => {
    expect(boughtCount(request({}).stops)).toEqual({ done: 1, of: 3 });
    expect(trackingHeadline(request({})).title).toBe("Comprando, 1 de 3");
  });

  it("names the courier on the way", () => {
    expect(trackingHeadline(request({ status: "en_camino" })).title).toBe("Luis va en camino");
  });

  it("a first order waits for the call", () => {
    expect(trackingHeadline(request({ status: "por_confirmar" })).title).toBe("Te llamamos en un momento");
  });

  it("describes each stop", () => {
    expect(stopLine(stop({ status: "comprado", items: [] }))).toBe("Don Beto, 0 productos");
    expect(stopLine(stop({ readyAt: "x" }))).toBe("Don Beto ya lo tiene listo");
  });

  it("joins names with «y»", () => {
    expect(namesList(["Don Beto", "Doña Leti", "Pato"])).toBe("Don Beto, Doña Leti y Pato");
    expect(namesList(["Pato"])).toBe("Pato");
  });
});
