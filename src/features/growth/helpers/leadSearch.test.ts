import { describe, expect, it } from "vitest";

import { dayWord, distanceLabel, highlight, metersBetween, searchAction, searchState, searchWords } from "@/features/growth/helpers/leadSearch";

const NOW = new Date("2026-12-02T18:00:00Z");

describe("searchWords", () => {
  it("separa palabras, sin acentos y sin lo que sobra en una dirección", () => {
    expect(searchWords("Taquería Lupita, Av. Amanecer, Neza")).toEqual(["taqueria", "lupita", "amanecer", "neza"]);
    expect(searchWords("calle 12")).toEqual(["12"]);
  });

  it("un teléfono con espacios es un solo número", () => {
    expect(searchWords("55 1234 5678")).toEqual(["5512345678"]);
    expect(searchWords("+52 (55) 1234-5678")).toEqual(["5512345678"]);
  });

  it("si solo hay palabras de relleno las usa", () => {
    expect(searchWords("la")).toEqual(["la"]);
    expect(searchWords("  %_ ")).toEqual([]);
  });
});

describe("highlight", () => {
  it("marca lo que coincidió aunque lleve acento", () => {
    expect(highlight("Taquería Lupita", ["taqueria"])).toEqual([{ text: "Taquería", match: true }, { text: " Lupita", match: false }]);
    expect(highlight("Ñandú 12", ["nandu", "12"])).toEqual([{ text: "Ñandú", match: true }, { text: " ", match: false }, { text: "12", match: true }]);
  });

  it("sin coincidencias deja el texto igual", () => {
    expect(highlight("Neza", ["lupita"])).toEqual([{ text: "Neza", match: false }]);
  });
});

describe("distancias", () => {
  it("metros cuando está cerca y kilómetros cuando no", () => {
    expect(distanceLabel(42)).toBe("40 m");
    expect(distanceLabel(3)).toBe("10 m");
    expect(distanceLabel(1234)).toBe("1.2 km");
    expect(distanceLabel(null)).toBeNull();
    expect(metersBetween({ lat: 19.4, lng: -99 }, { lat: 19.409, lng: -99 })).toBeCloseTo(1001, -1);
  });
});

describe("en qué va cada negocio", () => {
  const hit = { stage: "nuevo", last_whatsapp_at: null, appointment_at: null } as const;

  it("lo dice en pocas palabras", () => {
    expect(searchState(hit, NOW)).toBe("Sin contactar");
    expect(searchState({ ...hit, stage: "contactado", last_whatsapp_at: "2026-11-24T18:00:00Z" }, NOW)).toBe("Le escribiste el 24 nov");
    expect(searchState({ ...hit, stage: "sin_respuesta", last_whatsapp_at: "2026-12-01T18:00:00Z" }, NOW)).toBe("Le escribiste ayer y no contestó");
    expect(dayWord("2026-12-02T07:00:00Z", NOW)).toBe("hoy");
  });

  it("cada fila trae su siguiente movimiento", () => {
    const phone = { phone_e164: "+525512345678", phone_status: "enviado" } as const;
    expect(searchAction({ ...phone, stage: "conversando" })).toMatchObject({ kind: "open", label: "Contestar", main: true });
    expect(searchAction({ ...phone, stage: "contactado" })).toMatchObject({ kind: "call", label: "Llamar" });
    expect(searchAction({ ...phone, stage: "nuevo", phone_status: "desconocido" })).toMatchObject({ kind: "open", label: "Escribir" });
    expect(searchAction({ ...phone, stage: "nuevo", phone_e164: null })).toMatchObject({ label: "Abrir" });
    expect(searchAction({ ...phone, stage: "contactado", phone_status: "equivocado" })).toMatchObject({ label: "Abrir" });
  });
});
