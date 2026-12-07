import { isOpenAt, mexicoMoment, nextOpening, toMinutes } from "@/features/configuracion/helpers/businessHours";

import type { BusinessHours, TimeRange } from "@/features/configuracion/interfaces/businessHours";
import type { OpenStatus, WeekRow } from "@/features/domicilio/interfaces/neighborhood";
import type { DeliveryWindow } from "@/features/domicilio/interfaces/zone";

const DAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const WEEK = [1, 2, 3, 4, 5, 6, 0];

/** «7:00», «21:30». */
const clock = (hhmm: string) => hhmm.replace(/^0(\d)/, "$1");
const rangeText = (ranges: TimeRange[]) => ranges.map((range) => `${clock(range.open)} a ${clock(range.close)}`).join(" y ");

/** «Abierto · hasta 21:00», «Cerrado · Abre mañana a las 7:00». */
export function openStatus(hours: BusinessHours | null, accepting: boolean, now: Date): OpenStatus {
  if (!accepting) return { open: false, label: "Cerrado", detail: "Hoy no recibe pedidos" };
  if (!hours) return { open: true, label: "Abierto", detail: null };
  if (hours.mode === "always") return { open: true, label: "Abierto", detail: "las 24 horas" };

  const today = mexicoMoment(now);
  if (isOpenAt(hours, now)) {
    const range = hours.days[today.weekday]?.ranges.find((candidate) => today.minutes >= toMinutes(candidate.open) && today.minutes < toMinutes(candidate.close));
    return { open: true, label: "Abierto", detail: range ? `hasta ${clock(range.close)}` : null };
  }
  const next = nextOpening(hours, now);
  if (!next) return { open: false, label: "Cerrado", detail: null };
  const opens = mexicoMoment(next);
  const at = `${Math.floor(opens.minutes / 60)}:${String(opens.minutes % 60).padStart(2, "0")}`;
  const daysAway = Math.round((Date.parse(opens.dateStr) - Date.parse(today.dateStr)) / 86_400_000);
  const when = daysAway === 0 ? "" : daysAway === 1 ? "mañana " : `el ${DAYS[opens.weekday].toLowerCase()} `;
  return { open: false, label: "Cerrado", detail: `Abre ${when}a las ${at}` };
}

/** Monday to Sunday, today marked, as the business page shows it. */
export function weekRows(hours: BusinessHours | null, now: Date): WeekRow[] {
  if (!hours) return [];
  const today = mexicoMoment(now).weekday;
  return WEEK.map((weekday) => {
    const day = hours.days[weekday];
    const text = hours.mode === "always" ? "Abierto siempre" : !day || day.closed || day.ranges.length === 0 ? "Cerrado" : rangeText(day.ranges);
    return { label: DAYS[weekday], text, today: weekday === today };
  });
}

/** «De 5:00 a 23:00»: from the first window that opens to the last that closes. */
export function deliveryHours(windows: DeliveryWindow[]): string | null {
  if (windows.length === 0) return null;
  const start = windows.map((window) => window.start).sort()[0];
  const end = windows.map((window) => window.end).sort().at(-1)!;
  return `De ${clock(start)} a ${clock(end === "24:00" ? "23:59" : end)}`;
}

/** «15–25 min»: what the shop takes plus the walk, in steps of five. */
export function arrivalRange(prepMinutes: number): string {
  const low = Math.max(10, Math.ceil((prepMinutes + 10) / 5) * 5);
  return `${low}–${low + 10} min`;
}
