import { describe, expect, it } from "vitest";

import { flyerCode, parseFlyerCode } from "@/features/growth/helpers/flyer";

describe("flyerCode", () => {
  it("usa los primeros 8 hex del id, sin guiones", () => {
    expect(flyerCode("AC0218A8-715d-45eb-b8a9-1e0cbb4a7f86")).toBe("ac0218a8");
  });

  it("solo acepta 8 hex", () => {
    expect(parseFlyerCode(" AC0218A8 ")).toBe("ac0218a8");
    expect(parseFlyerCode("saul")).toBeNull();
    expect(parseFlyerCode(undefined)).toBeNull();
  });
});
