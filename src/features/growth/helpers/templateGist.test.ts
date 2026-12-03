import { describe, expect, it } from "vitest";

import { templateGist } from "@/features/growth/helpers/templateGist";

describe("templateGist", () => {
  it("cuenta el mensaje sin saludo, link ni firma, y sin variables a la vista", () => {
    expect(templateGist("{saludo}. Ando por {colonia} esta semana. Son 15 minutos y no cuesta:\n{link}\n\nSi no le interesa, me dice.\n\n{firma}")).toBe(
      "Ando por su colonia esta semana. Son 15 minutos y no cuesta. Si no le interesa, me dice.",
    );
    expect(templateGist("{saludo}. Elija el día:\n{link}\n\n{firma}")).toBe("Elija el día.");
  });
});
