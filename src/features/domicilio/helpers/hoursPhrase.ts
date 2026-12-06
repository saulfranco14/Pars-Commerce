import type { BusinessHours } from "@/features/configuracion/interfaces/businessHours";

const DAY_NAMES = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const WEEK = [1, 2, 3, 4, 5, 6, 0];

function clock(hhmm: string): { text: string; pm: boolean } {
  const [hours, minutes] = hhmm.split(":").map(Number);
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return { text: minutes ? `${h12}:${String(minutes).padStart(2, "0")}` : String(h12), pm: hours >= 12 };
}

/** «6 a 11 pm», «8 am a 8 pm». */
export function rangePhrase(open: string, close: string): string {
  const from = clock(open);
  const to = clock(close);
  return from.pm === to.pm ? `${from.text} a ${to.text} ${to.pm ? "pm" : "am"}` : `${from.text} ${from.pm ? "pm" : "am"} a ${to.text} ${to.pm ? "pm" : "am"}`;
}

/** «Todos los días», «Martes a domingo», «Lunes, miércoles y viernes». */
export function daysPhrase(days: number[]): string {
  const open = WEEK.filter((day) => days.includes(day));
  if (open.length === 7) return "Todos los días";
  const first = WEEK.indexOf(open[0]);
  const consecutive = open.every((day, index) => WEEK.indexOf(day) === first + index);
  const names = open.map((day) => DAY_NAMES[day]);
  const text = consecutive && open.length >= 3 ? `${names[0]} a ${names[names.length - 1]}` : names.length > 1 ? `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}` : names[0];
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** One line for a banner: «Martes a domingo, 6 a 11 pm». Null when the days have different hours. */
export function hoursPhrase(hours: BusinessHours | null): string | null {
  if (!hours) return null;
  if (hours.mode === "always") return "Abierto siempre";
  const open = hours.days.flatMap((day, weekday) => (day.closed || day.ranges.length === 0 ? [] : [{ weekday, ranges: day.ranges }]));
  if (open.length === 0) return null;
  const key = (ranges: { open: string; close: string }[]) => ranges.map((range) => `${range.open}-${range.close}`).join(",");
  if (open.some((day) => key(day.ranges) !== key(open[0].ranges)) || open[0].ranges.length !== 1) return null;
  return `${daysPhrase(open.map((day) => day.weekday))}, ${rangePhrase(open[0].ranges[0].open, open[0].ranges[0].close)}`;
}
