import { describe, expect, it } from "vitest";

import { isAppleMobile } from "@/features/growth/helpers/adFiles";

describe("isAppleMobile", () => {
  it("reconoce iPhone y iPad, también el iPad que dice ser Mac", () => {
    expect(isAppleMobile("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)", 5)).toBe(true);
    expect(isAppleMobile("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)", 5)).toBe(true);
    expect(isAppleMobile("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5)).toBe(true);
  });

  it("deja fuera Android y la Mac de escritorio", () => {
    expect(isAppleMobile("Mozilla/5.0 (Linux; Android 14; SM-A146M)", 5)).toBe(false);
    expect(isAppleMobile("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0)).toBe(false);
  });
});
