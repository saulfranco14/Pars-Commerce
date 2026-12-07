import { describe, expect, it } from "vitest";

import { boughtCount, namesList, paidNote, paymentNotice, stopLine, trackingHeadline, transferIssueMessage } from "@/features/domicilio/helpers/trackingCopy";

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
  payment: null,
  creditUsed: 0,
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

describe("payment copy", () => {
  const account = { clabe: "012180001234567891", holder: "Tlaco", bank: null };

  it("asks for the transfer before anything is bought", () => {
    const pending = request({ status: "por_confirmar", paymentMethod: "transferencia", payment: { status: "pendiente", due: 246, paid: 0, account, issue: null } });
    expect(trackingHeadline(pending).title).toBe("Manda tu transferencia");
    expect(paymentNotice(pending)).toBeNull();
  });

  it("says the receipt is being checked", () => {
    const review = request({ status: "por_confirmar", paymentMethod: "transferencia", payment: { status: "en_revision", due: 246, paid: 0, account, issue: null } });
    expect(trackingHeadline(review).title).toBe("Revisamos tu transferencia");
    expect(paymentNotice(review)?.tone).toBe("info");
  });

  it("tells each way out of a short transfer", () => {
    expect(transferIssueMessage({ reason: "La cantidad no coincide", received: 200, next: "transferir", due: 46 })).toBe("Recibimos $200. La cantidad no coincide. Manda los $46 que faltan.");
    expect(transferIssueMessage({ reason: "La cantidad no coincide", received: 200, next: "efectivo", due: 46 })).toBe("Recibimos $200. Los $46 que faltan los pagas en efectivo al recibir.");
    expect(transferIssueMessage({ reason: "No aparece en la cuenta", received: 0, next: "cancelar", due: 246 })).toBe("No aparece en la cuenta. Cancelamos el pedido.");
  });

  it("settles a prepaid request at the door", () => {
    const shrank = request({ status: "en_camino", total: 222, paymentMethod: "tarjeta", payment: { status: "pagado", due: 0, paid: 246, account: null, issue: null } });
    expect(paidNote(shrank)).toBe("Ya pagaste $246. Te devolvemos $24 en efectivo al recibir.");
    expect(paidNote(request({ creditUsed: 15 }))).toBe("Usaste $15 de tu saldo a favor en el envío.");
    expect(paidNote(request({ paymentMethod: "tarjeta", payment: { status: "pagado", due: 0, paid: 246, account: null, issue: null } }))).toBeNull();
  });
});
