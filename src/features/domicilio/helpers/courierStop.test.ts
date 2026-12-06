import { describe, expect, it } from "vitest";

import { boughtLines, defaultEntry, doorMoney, nextSealFolio, overLimit, priceFromGrams, priceNote, stopPaid } from "@/features/domicilio/helpers/courierStop";

import type { CourierStopItem } from "@/features/domicilio/interfaces/courier";

const pechuga: CourierStopItem = {
  id: "p",
  name: "Pechuga",
  quantity: 1,
  grams: 1000,
  money: null,
  specs: [],
  note: null,
  unitPrice: 130,
  limit: 143,
  status: "pendiente",
  ifMissing: "llamar",
  proposedUnitPrice: null,
  approvedUnitPrice: null,
  pricePerKilo: 130,
};

describe("courier stop", () => {
  it("starts at the listed price", () => {
    expect(defaultEntry(pechuga)).toEqual({ bought: true, paid: "130" });
  });

  it("$136 passes inside the 10%, $148 asks first", () => {
    expect(overLimit([pechuga], { p: { bought: true, paid: "136" } })).toEqual([]);
    expect(overLimit([pechuga], { p: { bought: true, paid: "$148" } })).toEqual([pechuga]);
    expect(priceNote(pechuga, { bought: true, paid: "136" })).toBe("$6 más, dentro del 10%.");
    expect(priceNote(pechuga, { bought: true, paid: "130" })).toBe("Justo lo que debía costar.");
  });

  it("a missing line is not paid", () => {
    expect(stopPaid([pechuga], { p: { bought: false, paid: "130" } })).toBe(0);
    expect(boughtLines([pechuga], { p: { bought: false, paid: "130" } })).toEqual([{ id: "p", status: "falta", unitPrice: null }]);
  });

  it("splits the line total into the unit price", () => {
    const two = { ...pechuga, quantity: 2 };
    expect(boughtLines([two], { p: { bought: true, paid: "262" } })).toEqual([{ id: "p", status: "comprado", unitPrice: 131 }]);
  });

  it("prices what the scale says", () => {
    expect(priceFromGrams(780, 130)).toBe(101.4);
  });
});

describe("nextSealFolio", () => {
  it("el primero sin usar, rollo por rollo", () => {
    const rolls = [{ prefix: "D", first: 401, last: 403 }, { prefix: "E", first: 1, last: 50 }];
    expect(nextSealFolio(rolls, [])).toBe("D-401");
    expect(nextSealFolio(rolls, ["D-401", "D-403"])).toBe("D-402");
    expect(nextSealFolio(rolls, ["D-401", "D-402", "D-403"])).toBe("E-1");
    expect(nextSealFolio([{ prefix: "D", first: 1, last: 1 }], ["D-1"])).toBeNull();
  });
});

describe("doorMoney", () => {
  it("collects everything when nothing was prepaid", () => {
    expect(doorMoney({ total: 246, prepaid: 0 })).toEqual({ collect: 246, giveBack: 0 });
  });

  it("collects what a short transfer left", () => {
    expect(doorMoney({ total: 246, prepaid: 200 })).toEqual({ collect: 46, giveBack: 0 });
  });

  it("gives back what was not bought", () => {
    expect(doorMoney({ total: 222, prepaid: 246 })).toEqual({ collect: 0, giveBack: 24 });
  });
});
