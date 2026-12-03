import type { VisitHours } from "@/features/growth/interfaces/visitHours";

const WEEKDAY = [{ from: 600, to: 840 }, { from: 960, to: 1140 }];

/** Monday to Friday 10 to 2 and 4 to 7, Saturday 10 to 2, until the person sets their own. */
export const DEFAULT_VISIT_HOURS: VisitHours = {
  days: { 0: [], 1: WEEKDAY, 2: WEEKDAY, 3: WEEKDAY, 4: WEEKDAY, 5: WEEKDAY, 6: [{ from: 600, to: 840 }] },
  slotMinutes: 60,
  noticeHours: 3,
  weeks: 4,
};

/** Monday first, as the calendar shows them. */
export const VISIT_WEEK: Array<{ day: number; label: string; short: string }> = [
  { day: 1, label: "Lunes", short: "Lun" },
  { day: 2, label: "Martes", short: "Mar" },
  { day: 3, label: "Miércoles", short: "Mié" },
  { day: 4, label: "Jueves", short: "Jue" },
  { day: 5, label: "Viernes", short: "Vie" },
  { day: 6, label: "Sábado", short: "Sáb" },
  { day: 0, label: "Domingo", short: "Dom" },
];

export const VISIT_SLOT_OPTIONS = [
  { value: 30, label: "30 minutos" },
  { value: 60, label: "1 hora" },
  { value: 90, label: "Hora y media" },
  { value: 120, label: "2 horas" },
];

export const VISIT_NOTICE_OPTIONS = [
  { value: 1, label: "1 hora de anticipación" },
  { value: 3, label: "3 horas de anticipación" },
  { value: 24, label: "1 día de anticipación" },
  { value: 48, label: "2 días de anticipación" },
];

export const VISIT_WEEKS_OPTIONS = [
  { value: 2, label: "2 semanas" },
  { value: 4, label: "4 semanas" },
  { value: 6, label: "6 semanas" },
];

export const VISIT_DAY_START = 7 * 60;
export const VISIT_DAY_END = 21 * 60;
export const VISIT_RANGES_MAX = 2;

/** Nobody expects a visit on these days (MM-DD). */
export const VISIT_HOLIDAYS = new Set(["01-01", "12-25"]);

/** Minutes a page left open may still book a slot it offered. */
export const VISIT_GRACE_MINUTES = 30;
