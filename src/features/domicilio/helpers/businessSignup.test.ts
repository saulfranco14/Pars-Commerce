import { describe, expect, it } from "vitest";

import { daysPhrase, hoursPhrase, rangePhrase } from "@/features/domicilio/helpers/hoursPhrase";
import { defaultSale, saleProblem } from "@/features/domicilio/helpers/productSale";
import { publishMissing } from "@/features/domicilio/helpers/publishChecklist";
import { hoursFromVisit, hoursProblem, visitFromHours, visitHoursProblem } from "@/features/domicilio/helpers/visitHours";

describe("cómo se vende cada producto", () => {
  it("la pechuga llega por kilo, de ¼ a 2 kg, con corte y piel", () => {
    const sale = defaultSale({ name: "Pechuga", unit: "kg" });
    expect(sale).toMatchObject({ sold_by: "kilo", gram_options: [250, 500, 750, 1000, 1500, 2000], by_money: false, weight_g: null, allow_note: true });
    expect(sale.specs.map((group) => group.label)).toEqual(["Corte", "Piel"]);
  });

  it("la tortilla también se pide por dinero; el garrafón es una pieza de 20 kg", () => {
    expect(defaultSale({ name: "Tortilla de maíz", unit: "kg" })).toMatchObject({ sold_by: "kilo", gram_options: [500, 1000, 1500, 2000], by_money: true });
    expect(defaultSale({ name: "Garrafón de 20 litros, relleno", unit: "unit" })).toMatchObject({ sold_by: "pieza", gram_options: [], weight_g: 20000 });
  });

  it("cambiar las opciones de un producto no cambia las del catálogo", () => {
    defaultSale({ name: "Pechuga", unit: "kg" }).specs[0].choices.push("Otra");
    expect(defaultSale({ name: "Pechuga", unit: "kg" }).specs[0].choices).not.toContain("Otra");
  });

  it("sólo lo de kilo lleva gramos, y cada pregunta lleva dos opciones distintas", () => {
    const kilo = defaultSale({ name: "Pechuga", unit: "kg" });
    expect(saleProblem(kilo)).toBeNull();
    expect(saleProblem({ ...kilo, gram_options: [] })).toBe("Elige al menos una cantidad.");
    expect(saleProblem({ ...kilo, gram_options: [30] })).toBe("Las cantidades van de 50 g a 20 kg.");
    expect(saleProblem({ ...kilo, sold_by: "pieza" })).toBe("Sólo lo que se vende por kilo se pide en gramos o por dinero.");
    expect(saleProblem({ ...kilo, specs: [{ label: "Corte", choices: ["Entera"], multiple: false }] })).toBe("«Corte» necesita de 2 a 12 opciones.");
    expect(saleProblem({ ...kilo, specs: [{ label: "Corte", choices: ["Entera", "Entera"], multiple: false }] })).toBe("«Corte» tiene una opción repetida.");
    expect(saleProblem({ ...kilo, specs: [...kilo.specs, kilo.specs[0]] })).toBe("«Corte» está repetida.");
  });
});

describe("horario de la visita", () => {
  it("martes a domingo de 6 a 11 pm se guarda por día y se vuelve a leer igual", () => {
    const visit = { days: [2, 3, 4, 5, 6, 0], opens: "18:00", closes: "23:00" };
    const hours = hoursFromVisit(visit);
    expect(hours.days[1]).toEqual({ closed: true, ranges: [] });
    expect(hours.days[0]).toEqual({ closed: false, ranges: [{ open: "18:00", close: "23:00" }] });
    expect(visitFromHours(hours)).toEqual({ days: [0, 2, 3, 4, 5, 6], opens: "18:00", closes: "23:00" });
    expect(hoursProblem(hours)).toBeNull();
  });

  it("sin días, con horas mal escritas o iguales no pasa", () => {
    expect(visitHoursProblem({ days: [], opens: "08:00", closes: "20:00" })).toBe("Elige los días que abre.");
    expect(visitHoursProblem({ days: [1], opens: "8", closes: "20:00" })).toBe("Escribe la hora como 08:00.");
    expect(visitHoursProblem({ days: [1], opens: "08:00", closes: "08:00" })).toBe("La hora de cierre debe ser distinta a la de apertura.");
    expect(hoursProblem({ mode: "weekly", days: [] })).toBe("Elige los días que abre.");
    expect(hoursProblem(hoursFromVisit({ days: [1], opens: "25:00", closes: "20:00" }))).toBe("Escribe la hora como 08:00.");
  });

  it("la lona dice el horario en una línea", () => {
    expect(hoursPhrase(hoursFromVisit({ days: [2, 3, 4, 5, 6, 0], opens: "18:00", closes: "23:00" }))).toBe("Martes a domingo, 6 a 11 pm");
    expect(hoursPhrase(hoursFromVisit({ days: [0, 1, 2, 3, 4, 5, 6], opens: "08:00", closes: "20:30" }))).toBe("Todos los días, 8 am a 8:30 pm");
    expect(daysPhrase([1, 3, 5])).toBe("Lunes, miércoles y viernes");
    expect(daysPhrase([6, 0])).toBe("Sábado y domingo");
    expect(rangePhrase("12:00", "15:00")).toBe("12 a 3 pm");
    expect(hoursPhrase(null)).toBeNull();
  });

  it("si cada día abre distinto, la lona no inventa un horario", () => {
    const hours = hoursFromVisit({ days: [1, 2], opens: "08:00", closes: "20:00" });
    hours.days[2] = { closed: false, ranges: [{ open: "09:00", close: "14:00" }] };
    expect(hoursPhrase(hours)).toBeNull();
  });
});

describe("para publicar", () => {
  it("falta horario, productos y permiso, en ese orden", () => {
    expect(publishMissing({ hours: null, productCount: 0, permissionSigned: false }).map((item) => item.step)).toEqual(["como", "productos", "permiso"]);
    expect(publishMissing({ hours: hoursFromVisit({ days: [1], opens: "08:00", closes: "20:00" }), productCount: 4, permissionSigned: true })).toEqual([]);
  });
});
