import { describe, expect, it } from "vitest";

import { openingColors } from "@/lib/opening/openingColors";
import { shopSign } from "@/lib/opening/shopSign";

describe("shopSign", () => {
  it("keeps a short name big on one line", () => {
    expect(shopSign("Taquería Lupita")).toEqual({ lines: ["Taquería Lupita"], size: 30 });
  });

  it("splits a long name where both lines are closest in width", () => {
    const sign = shopSign("Materiales para construcción El Güero");
    expect(sign.lines).toHaveLength(2);
    expect(sign.lines.join(" ")).toBe("Materiales para construcción El Güero");
    expect(sign.size).toBeGreaterThanOrEqual(13);
  });

  it("clips what could never fit and never ends up empty", () => {
    const long = shopSign("X".repeat(80));
    expect(long.lines).toHaveLength(1);
    expect(long.lines[0].endsWith("…")).toBe(true);
    expect(shopSign("   ").lines).toEqual(["Tu negocio"]);
  });
});

describe("openingColors", () => {
  it("uses the store's color with readable text", () => {
    expect(openingColors("#0b6b50")).toEqual({ color: "#0b6b50", ink: "#ffffff" });
    expect(openingColors("#FFE066").ink).toBe("#111111");
  });

  it("falls back to the brand blue when there is none, it is the default or it is not a color", () => {
    for (const value of [null, "", "#3483fa", "red;background:url(x)"]) expect(openingColors(value).color).toBe("#1f4fb8");
  });
});
