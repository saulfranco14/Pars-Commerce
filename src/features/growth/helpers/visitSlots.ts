import {
  DEFAULT_VISIT_HOURS,
  VISIT_DAY_END,
  VISIT_DAY_START,
  VISIT_GRACE_MINUTES,
  VISIT_HOLIDAYS,
  VISIT_NOTICE_OPTIONS,
  VISIT_RANGES_MAX,
  VISIT_SLOT_OPTIONS,
  VISIT_WEEKS_OPTIONS,
} from "@/features/growth/constants/visitHours";
import { mexicoDayKey } from "@/features/growth/helpers/leadPipeline";

import type { VisitDay, VisitHours, VisitRange, VisitSlot } from "@/features/growth/interfaces/visitHours";

const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;
const ZONE = { timeZone: "America/Mexico_City" } as const;

/** «5:00», as people say it; the part of the day goes apart. */
export function clockLabel(minutes: number): string {
  const hour = Math.floor(minutes / 60) % 12 || 12;
  return `${hour}:${String(minutes % 60).padStart(2, "0")}`;
}

/** «10:00 a. m.» */
export function clockLong(minutes: number): string {
  return `${clockLabel(minutes)} ${minutes < 720 ? "a. m." : "p. m."}`;
}

function parseRanges(raw: unknown): VisitRange[] | null {
  if (!Array.isArray(raw) || raw.length > VISIT_RANGES_MAX) return null;
  const ranges: VisitRange[] = [];
  for (const item of raw) {
    const { from, to } = (item ?? {}) as Partial<VisitRange>;
    if (!Number.isInteger(from) || !Number.isInteger(to)) return null;
    const range = { from: from as number, to: to as number };
    if (range.from % 30 || range.to % 30 || range.from < VISIT_DAY_START || range.to > VISIT_DAY_END || range.from >= range.to) return null;
    ranges.push(range);
  }
  ranges.sort((a, b) => a.from - b.from);
  return ranges.some((range, index) => index > 0 && range.from < ranges[index - 1].to) ? null : ranges;
}

const oneOf = (options: Array<{ value: number }>, value: unknown) => options.some((option) => option.value === value);

/** Null when the shape is not usable; the editor then says what to fix. */
export function parseVisitHours(raw: unknown): VisitHours | null {
  if (!raw || typeof raw !== "object") return null;
  const source = raw as Record<string, unknown>;
  const rawDays = (source.days ?? {}) as Record<string, unknown>;
  const days: Record<number, VisitRange[]> = {};
  for (let day = 0; day < 7; day += 1) {
    const ranges = parseRanges(rawDays[day] ?? []);
    if (!ranges) return null;
    days[day] = ranges;
  }
  if (!oneOf(VISIT_SLOT_OPTIONS, source.slotMinutes) || !oneOf(VISIT_NOTICE_OPTIONS, source.noticeHours) || !oneOf(VISIT_WEEKS_OPTIONS, source.weeks)) return null;
  return { days, slotMinutes: source.slotMinutes as number, noticeHours: source.noticeHours as number, weeks: source.weeks as number };
}

export function visitHoursOrDefault(raw: unknown): VisitHours {
  return parseVisitHours(raw) ?? DEFAULT_VISIT_HOURS;
}

function daySlots(hours: VisitHours, date: string, taken: number[], notBefore: number): VisitSlot[] {
  if (VISIT_HOLIDAYS.has(date.slice(5))) return [];
  // Mexico City has kept UTC-6 all year since 2022.
  const midnight = new Date(`${date}T00:00:00-06:00`).getTime();
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  const length = hours.slotMinutes * MINUTE_MS;
  const slots: VisitSlot[] = [];
  for (const range of hours.days[weekday] ?? []) {
    for (let minute = range.from; minute + hours.slotMinutes <= range.to; minute += hours.slotMinutes) {
      const at = midnight + minute * MINUTE_MS;
      if (at < notBefore || taken.some((busy) => Math.abs(busy - at) < length)) continue;
      slots.push({ at: new Date(at).toISOString(), label: clockLabel(minute), part: minute < 780 ? "manana" : "tarde" });
    }
  }
  return slots;
}

/** Whole weeks from this Monday, each day with the hours still free. `taken` are the visits already booked. */
export function visitCalendar(hours: VisitHours, taken: string[], now: Date, graceMinutes = 0): VisitDay[] {
  const today = Date.parse(`${mexicoDayKey(now)}T00:00:00Z`);
  const monday = today - ((new Date(today).getUTCDay() + 6) % 7) * DAY_MS;
  const busy = taken.map((at) => new Date(at).getTime());
  const notBefore = now.getTime() + hours.noticeHours * 3_600_000 - graceMinutes * MINUTE_MS;
  return Array.from({ length: hours.weeks * 7 }, (_, index) => {
    const instant = new Date(monday + index * DAY_MS);
    const date = instant.toISOString().slice(0, 10);
    return {
      date,
      day: instant.getUTCDate(),
      month: new Intl.DateTimeFormat("es-MX", { month: "long", timeZone: "UTC" }).format(instant),
      slots: instant.getTime() < today ? [] : daySlots(hours, date, busy, notBefore),
    };
  });
}

/** Whether a slot sent back by the page is one it could have offered. */
export function isOfferedSlot(hours: VisitHours, taken: string[], now: Date, at: unknown): at is string {
  if (typeof at !== "string" || Number.isNaN(Date.parse(at))) return false;
  const iso = new Date(at).toISOString();
  return visitCalendar(hours, taken, now, VISIT_GRACE_MINUTES).some((day) => day.slots.some((slot) => slot.at === iso));
}

/** «viernes 4 de diciembre», «viernes», «5:00», «de la tarde» for one visit. */
export function visitWords(iso: string): { weekday: string; date: string; clock: string; part: string; short: string } {
  const at = new Date(iso);
  const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-MX", { ...ZONE, ...options }).format(at);
  const weekday = part({ weekday: "long" });
  const [hour, minute] = new Intl.DateTimeFormat("en-GB", { ...ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(at).split(":").map(Number);
  const minutes = hour * 60 + minute;
  const day = part({ day: "numeric" });
  return {
    weekday,
    date: `${day} de ${part({ month: "long" })}`,
    clock: clockLabel(minutes),
    part: hour < 12 ? "de la mañana" : hour < 19 ? "de la tarde" : "de la noche",
    short: `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${day}, ${clockLong(minutes)}`,
  };
}
