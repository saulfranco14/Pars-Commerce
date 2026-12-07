import { describe, expect, it } from "vitest";

import { cashPresetsFor, cashWithOf, changeOf, tipOf } from "@/features/domicilio/helpers/checkoutMath";

describe("checkout math", () => {
  it("pays $246 with $500 and gets $254 back", () => {
    const cashWith = cashWithOf({ paymentMethod: "efectivo", cashChoice: "500", cashOther: "" }, 246);
    expect(cashWith).toBe(500);
    expect(changeOf(cashWith, 246)).toBe(254);
  });

  it("exact cash, a bill too small, or another method carry no change", () => {
    expect(cashWithOf({ paymentMethod: "efectivo", cashChoice: "exacto", cashOther: "" }, 246)).toBeNull();
    expect(cashWithOf({ paymentMethod: "efectivo", cashChoice: "otro", cashOther: "$200" }, 246)).toBeNull();
    expect(cashWithOf({ paymentMethod: "transferencia", cashChoice: "500", cashOther: "" }, 246)).toBeNull();
    expect(changeOf(null, 246)).toBe(0);
  });

  it("reads a typed amount", () => {
    expect(cashWithOf({ paymentMethod: "efectivo", cashChoice: "otro", cashOther: "$1,000" }, 246)).toBe(1000);
  });

  it("a typed tip wins over the chip", () => {
    expect(tipOf({ tip: 15, tipOther: "" })).toBe(15);
    expect(tipOf({ tip: 15, tipOther: "25" })).toBe(25);
  });

  it("offers only bills that cover the total", () => {
    expect(cashPresetsFor([300, 500], 246)).toEqual([300, 500]);
    expect(cashPresetsFor([300, 500], 310)).toEqual([500]);
  });
});
