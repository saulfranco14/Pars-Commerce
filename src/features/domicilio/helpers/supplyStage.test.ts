import { describe, expect, it } from "vitest";

import { supplyStage } from "@/features/domicilio/helpers/supplyStage";

import type { SupplyView } from "@/features/domicilio/interfaces/supply";

const view = (over: Partial<SupplyView>): SupplyView => ({
  business: { name: "Doña Leti", logoUrl: null, color: null },
  number: 318,
  forName: "Ana",
  status: "pendiente",
  requestStatus: "comprando",
  pickup: false,
  items: [],
  total: 130,
  paidAmount: null,
  answeredAt: null,
  readyAt: null,
  arrivedAt: null,
  closedAt: null,
  businessPaidAt: null,
  seals: [],
  courier: null,
  helpPhone: "+525667047075",
  ...over,
});

describe("supplyStage", () => {
  it("walks the business through the request", () => {
    expect(supplyStage(view({}))).toBe("preguntar");
    expect(supplyStage(view({ status: "aceptado", answeredAt: "x" }))).toBe("preparar");
    expect(supplyStage(view({ status: "aceptado", readyAt: "x" }))).toBe("listo");
    expect(supplyStage(view({ status: "aceptado", readyAt: "x", arrivedAt: "y" }))).toBe("llego");
    expect(supplyStage(view({ status: "comprado", closedAt: "z" }))).toBe("cobrado");
    expect(supplyStage(view({ status: "comprado", businessPaidAt: "w" }))).toBe("pagado");
  });

  it("a cancelled request wins over everything", () => {
    expect(supplyStage(view({ status: "aceptado", requestStatus: "cancelado" }))).toBe("cancelado");
    expect(supplyStage(view({ status: "sin_producto" }))).toBe("sin_producto");
  });
});
