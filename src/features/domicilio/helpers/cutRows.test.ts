import { describe, expect, it } from "vitest";

import { cutState, needsReview, sealState, signedPesos } from "@/features/domicilio/helpers/cutRows";

import type { CutRow } from "@/features/domicilio/interfaces/payments";

const cut = (over: Partial<CutRow>): CutRow => ({
  id: "c",
  courierName: "Luis",
  zoneName: "Xochitenco",
  windowKey: "dia",
  openedAt: "2026-12-04T18:00:00Z",
  closedAt: "2026-12-04T22:00:00Z",
  float: 1000,
  paidBusinesses: 246,
  collected: 246,
  returned: 0,
  expected: 1000,
  handedIn: 1000,
  difference: 0,
  reason: null,
  reviewedAt: null,
  reviewNote: null,
  ...over,
});

describe("cut rows", () => {
  it("reads a shift that adds up", () => {
    expect(cutState(cut({}))).toEqual({ label: "Cuadra", tone: "success" });
    expect(needsReview(cut({}))).toBe(false);
  });

  it("flags what is missing until it is reviewed", () => {
    const short = cut({ handedIn: 980, difference: -20, reason: "Di mal un cambio" });
    expect(cutState(short)).toEqual({ label: "Falta $20", tone: "danger" });
    expect(needsReview(short)).toBe(true);
    expect(cutState({ ...short, reviewedAt: "2026-12-05T10:00:00Z" }).label).toBe("Revisado");
  });

  it("writes the sign before the peso", () => {
    expect(signedPesos(-20)).toBe("−$20");
    expect(signedPesos(15)).toBe("$15");
  });

  it("keeps an open shift apart", () => {
    expect(cutState(cut({ closedAt: null, handedIn: null, difference: null })).label).toBe("En turno");
  });

  it("asks for a roll before seals run out", () => {
    expect(sealState({ courierName: "Luis", rolls: "D-401 a D-450", used: 45, left: 5 }).label).toBe("Darle otro rollo");
    expect(sealState({ courierName: "Luis", rolls: "D-401 a D-450", used: 3, left: 47 }).label).toBe("Bien");
  });
});
