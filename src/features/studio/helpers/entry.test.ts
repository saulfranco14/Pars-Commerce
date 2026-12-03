import { describe, expect, it } from "vitest";

import { landsInStudio } from "@/features/studio/helpers/entry";

describe("landsInStudio", () => {
  it("sends to Studio only who signed up for it", () => {
    expect(landsInStudio({ registration_intent: { entry_product: "studio", entry_origin: "studio" } })).toBe(true);
    expect(landsInStudio({ registration_intent: { entry_product: "studio", entry_origin: "prospecto" } })).toBe(false);
    expect(landsInStudio({ registration_intent: {} })).toBe(false);
    expect(landsInStudio(null)).toBe(false);
  });
});
