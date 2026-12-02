import { describe, expect, it } from "vitest";

import { pageActivityPhrase } from "@/features/growth/helpers/pageActivity";

describe("pageActivityPhrase", () => {
  it("says how many times they opened it and whether they downloaded", () => {
    expect(pageActivityPhrase({ page_opens: 8, ads_downloads: 2 })).toBe("La abrió 8 veces y descargó sus anuncios");
    expect(pageActivityPhrase({ page_opens: 1, ads_downloads: 0 })).toBe("La abrió 1 vez");
    expect(pageActivityPhrase({ page_opens: 0, ads_downloads: 0 })).toBeNull();
  });
});
