import { describe, expect, it } from "vitest";

import { bottomNavItems } from "@/components/layout/bottomNavItems";

const labels = (open: string[], path = "/dashboard", slug: string | null = "lupita") =>
  bottomNavItems(slug, path, (section) => open.includes(section)).map((item) => item.label);

describe("bottomNavItems", () => {
  it("leaves «Mi trabajo» out for who runs the business", () => {
    expect(labels(["inicio", "operacion", "productos", "ordenes", "prestamos"])).toEqual(["Inicio", "Productos", "Órdenes"]);
  });

  it("keeps «Mi trabajo» for who only prepares, delivers or charges", () => {
    expect(labels(["operacion"])).toEqual(["Mi trabajo"]);
    expect(labels(["operacion", "ordenes"])).toEqual(["Mi trabajo", "Órdenes"]);
  });

  it("marks the home on both of its addresses, and only the open section elsewhere", () => {
    const active = (path: string) =>
      bottomNavItems("lupita", path, () => true).filter((item) => item.active).map((item) => item.section);
    expect(active("/dashboard")).toEqual(["inicio"]);
    expect(active("/dashboard/lupita")).toEqual(["inicio"]);
    expect(active("/dashboard/lupita/productos/123")).toEqual(["productos"]);
    expect(active("/dashboard/lupita/operacion/caja")).toEqual([]);
  });

  it("shows only the home without a business", () => {
    expect(labels(["inicio", "productos", "ordenes"], "/dashboard", null)).toEqual(["Inicio"]);
  });
});
