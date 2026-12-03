import { describe, expect, it } from "vitest";

import { parseObjection, visitDayLong } from "@/features/growth/helpers/paraVisit";

describe("visitDayLong", () => {
  it("spells a day out", () => {
    expect(visitDayLong("2026-10-30")).toBe("viernes 30 de octubre");
  });
});

describe("parseObjection", () => {
  it("keeps only known reasons", () => {
    expect(parseObjection({ reason: "costo" })).toBe("costo");
    expect(parseObjection({ reason: "toString" })).toBeNull();
    expect(parseObjection(null)).toBeNull();
  });
});
