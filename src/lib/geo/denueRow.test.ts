import { describe, expect, it } from "vitest";

import { agebKey, attractorKindForCenter, attractorKindForScian, censusNumber, centerId, editionStamp, workersFromBand } from "@/lib/geo/denueRow";
import { placeTypesForGiro, scianForGiro } from "@/lib/geo/giroScian";

describe("denue rows", () => {
  it("estimates workers from the size band, with 3 for an unknown band", () => {
    expect(workersFromBand("0 a 5 personas")).toBe(3);
    expect(workersFromBand("251 y más personas")).toBe(300);
    expect(workersFromBand("")).toBe(3);
  });

  it("tells schools, health, churches and sports apart and ignores the rest", () => {
    expect(attractorKindForScian("611122")).toBe("escuela");
    expect(attractorKindForScian("622111")).toBe("salud");
    expect(attractorKindForScian("621115")).toBe("salud");
    expect(attractorKindForScian("621111")).toBeNull();
    expect(attractorKindForScian("813210")).toBe("iglesia");
    expect(attractorKindForScian("713941")).toBe("deporte");
    expect(attractorKindForScian("722514")).toBeNull();
  });

  it("reads markets and plazas from the shopping-center type", () => {
    expect(attractorKindForCenter("MERCADO PUBLICO")).toBe("mercado");
    expect(attractorKindForCenter("TIANGUIS, BAZAR O PULGA")).toBe("mercado");
    expect(attractorKindForCenter("CENTRO Y PLAZA COMERCIAL")).toBe("plaza");
    expect(attractorKindForCenter("")).toBeNull();
  });

  it("cuts the AGEB key out of a DENUE CVEGEO", () => {
    expect(agebKey("0901700011204001")).toBe("0901700011204");
    expect(agebKey("150310001015A012")).toBe("150310001015A");
    expect(agebKey("")).toBeNull();
  });

  it("gives the same market the same negative id whatever the case", () => {
    expect(centerId(15031, "Mercado Central")).toBe(centerId(15031, "MERCADO CENTRAL "));
    expect(centerId(15031, "Mercado Central")).toBeLessThan(0);
    expect(centerId(15031, "Mercado Central")).not.toBe(centerId(15058, "Mercado Central"));
  });

  it("counts hidden census cells as zero", () => {
    expect(censusNumber("1234")).toBe(1234);
    expect(censusNumber("*")).toBe(0);
    expect(censusNumber("N/D")).toBe(0);
    expect(censusNumber(undefined)).toBe(0);
  });

  it("stamps the DENUE edition", () => {
    expect(editionStamp("DENUE 11_2026")).toBe(202611);
    expect(editionStamp("11/2026")).toBe(202611);
    expect(() => editionStamp("2026")).toThrow();
  });
});

describe("giro mapping", () => {
  it("maps tenant types and prospecting giros to the same classes", () => {
    expect(scianForGiro("deposito_cerveza")).toEqual(scianForGiro("deposito-cerveza"));
    expect(scianForGiro("lavado_autos")).toEqual([811192]);
    expect(scianForGiro("ecommerce")).toEqual([]);
    expect(scianForGiro(null)).toEqual([]);
    expect(placeTypesForGiro("cafeteria")).toContain("ice_cream_shop");
  });
});
