import type { BusinessHours } from "@/features/configuracion/interfaces/businessHours";
import type { BusinessHowValues } from "@/features/domicilio/interfaces/business";

type VisitHours = Pick<BusinessHowValues, "days" | "opens" | "closes">;

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

export const DEFAULT_VISIT_HOURS: VisitHours = { days: [1, 2, 3, 4, 5, 6], opens: "08:00", closes: "20:00" };

/** In the visit the owner says one schedule for the days they open; split hours are edited later in Configuración. */
export function hoursFromVisit({ days, opens, closes }: VisitHours): BusinessHours {
  return {
    mode: "weekly",
    days: Array.from({ length: 7 }, (_, weekday) =>
      days.includes(weekday) ? { closed: false, ranges: [{ open: opens, close: closes }] } : { closed: true, ranges: [] },
    ),
  };
}

export function visitFromHours(hours: BusinessHours | null): VisitHours {
  if (!hours) return DEFAULT_VISIT_HOURS;
  if (hours.mode === "always") return { days: [0, 1, 2, 3, 4, 5, 6], opens: "00:00", closes: "23:59" };
  const days = hours.days.flatMap((day, weekday) => (day.closed || day.ranges.length === 0 ? [] : [weekday]));
  const first = days.length ? hours.days[days[0]].ranges[0] : null;
  return first ? { days, opens: first.open, closes: first.close } : DEFAULT_VISIT_HOURS;
}

export function visitHoursProblem({ days, opens, closes }: VisitHours): string | null {
  if (days.length === 0 || days.some((day) => !Number.isInteger(day) || day < 0 || day > 6)) return "Elige los días que abre.";
  if (!HHMM.test(opens) || !HHMM.test(closes)) return "Escribe la hora como 08:00.";
  // Equal times only make sense as open all day, which the visit form never offers.
  if (opens === closes) return "La hora de cierre debe ser distinta a la de apertura.";
  return null;
}

/** Hours as the server stores them: seven days, at least one open, every range valid. */
export function hoursProblem(hours: BusinessHours | null | undefined): string | null {
  if (!hours || hours.mode !== "weekly" || !Array.isArray(hours.days) || hours.days.length !== 7) return "Elige los días que abre.";
  if (!hours.days.some((day) => !day.closed && day.ranges.length > 0)) return "Elige los días que abre.";
  for (const day of hours.days) {
    if (day.closed) continue;
    if (day.ranges.length === 0) return "Elige los días que abre.";
    for (const range of day.ranges) {
      if (!HHMM.test(range.open) || !HHMM.test(range.close)) return "Escribe la hora como 08:00.";
      if (range.open === range.close) return "La hora de cierre debe ser distinta a la de apertura.";
    }
  }
  return null;
}
