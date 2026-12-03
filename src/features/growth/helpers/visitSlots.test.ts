import { describe, expect, it } from "vitest";

import { DEFAULT_VISIT_HOURS } from "@/features/growth/constants/visitHours";
import { clockLong, isOfferedSlot, parseVisitHours, visitCalendar, visitHoursOrDefault, visitWords } from "@/features/growth/helpers/visitSlots";

// Wednesday 2 December 2026, 10:30 in Mexico City.
const NOW = new Date("2026-12-02T16:30:00Z");
const day = (date: string, taken: string[] = []) => visitCalendar(DEFAULT_VISIT_HOURS, taken, NOW).find((item) => item.date === date);

describe("visitCalendar", () => {
  it("muestra 4 semanas completas desde este lunes", () => {
    const days = visitCalendar(DEFAULT_VISIT_HOURS, [], NOW);
    expect(days).toHaveLength(28);
    expect(days[0]).toMatchObject({ date: "2026-11-30", day: 30, month: "noviembre", slots: [] });
    expect(days[27].date).toBe("2026-12-27");
  });

  it("respeta la anticipación: hoy solo quedan las de 3 horas en adelante", () => {
    expect(day("2026-12-02")?.slots.map((slot) => slot.label)).toEqual(["4:00", "5:00", "6:00"]);
  });

  it("entre semana da mañana y tarde, el sábado solo mañana y el domingo nada", () => {
    expect(day("2026-12-04")?.slots.map((slot) => slot.label)).toEqual(["10:00", "11:00", "12:00", "1:00", "4:00", "5:00", "6:00"]);
    expect(day("2026-12-05")?.slots).toHaveLength(4);
    expect(day("2026-12-06")?.slots).toEqual([]);
  });

  it("no ofrece Navidad", () => {
    expect(day("2026-12-25")?.slots).toEqual([]);
  });

  it("una hora ya ocupada no se vuelve a ofrecer, ni las que se le enciman", () => {
    // A visit at 5:00, and another the team set by hand at 10:30.
    expect(day("2026-12-04", ["2026-12-04T23:00:00Z", "2026-12-04T16:30:00Z"])?.slots.map((slot) => slot.label)).toEqual(["12:00", "1:00", "4:00", "6:00"]);
  });
});

describe("isOfferedSlot", () => {
  it("acepta solo lo que el calendario ofreció", () => {
    expect(isOfferedSlot(DEFAULT_VISIT_HOURS, [], NOW, "2026-12-04T23:00:00.000Z")).toBe(true);
    expect(isOfferedSlot(DEFAULT_VISIT_HOURS, ["2026-12-04T23:00:00Z"], NOW, "2026-12-04T23:00:00.000Z")).toBe(false);
    expect(isOfferedSlot(DEFAULT_VISIT_HOURS, [], NOW, "2026-12-04T23:10:00.000Z")).toBe(false);
    expect(isOfferedSlot(DEFAULT_VISIT_HOURS, [], NOW, "2027-06-04T23:00:00.000Z")).toBe(false);
    expect(isOfferedSlot(DEFAULT_VISIT_HOURS, [], NOW, { at: 1 })).toBe(false);
  });

  it("perdona media hora a quien dejó la página abierta", () => {
    expect(isOfferedSlot(DEFAULT_VISIT_HOURS, [], new Date("2026-12-02T19:20:00Z"), "2026-12-02T22:00:00.000Z")).toBe(true);
    expect(isOfferedSlot(DEFAULT_VISIT_HOURS, [], new Date("2026-12-02T19:40:00Z"), "2026-12-02T22:00:00.000Z")).toBe(false);
  });
});

describe("parseVisitHours", () => {
  it("acepta lo que guarda la pantalla", () => {
    expect(parseVisitHours(JSON.parse(JSON.stringify(DEFAULT_VISIT_HOURS)))).toEqual(DEFAULT_VISIT_HOURS);
  });

  it("rechaza horarios al revés, encimados o fuera del día", () => {
    const withMonday = (ranges: unknown) => ({ ...DEFAULT_VISIT_HOURS, days: { ...DEFAULT_VISIT_HOURS.days, 1: ranges } });
    expect(parseVisitHours(withMonday([{ from: 840, to: 600 }]))).toBeNull();
    expect(parseVisitHours(withMonday([{ from: 600, to: 840 }, { from: 780, to: 900 }]))).toBeNull();
    expect(parseVisitHours(withMonday([{ from: 60, to: 240 }]))).toBeNull();
    expect(parseVisitHours({ ...DEFAULT_VISIT_HOURS, slotMinutes: 7 })).toBeNull();
    expect(visitHoursOrDefault("x")).toBe(DEFAULT_VISIT_HOURS);
  });
});

describe("cómo se dice la hora", () => {
  it("como la dice la gente", () => {
    expect(visitWords("2026-12-04T23:00:00Z")).toEqual({ weekday: "viernes", date: "4 de diciembre", clock: "5:00", part: "de la tarde", short: "Viernes 4, 5:00 p. m." });
    expect(clockLong(720)).toBe("12:00 p. m.");
    expect(clockLong(630)).toBe("10:30 a. m.");
  });
});
