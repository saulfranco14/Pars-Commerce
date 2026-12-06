import { mexicoMoment } from "@/features/configuracion/helpers/businessHours";
import { toMinutes, upcomingWindows, windowsAt } from "@/features/domicilio/helpers/openWindows";

import type { DeliverySlot } from "@/features/domicilio/interfaces/checkout";
import type { DeliveryWindow } from "@/features/domicilio/interfaces/zone";

const SLOT_MINUTES = 30;
const MAX_SLOTS = 12;
const clock = new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", hour: "numeric", minute: "2-digit", hour12: true });

/** «1:15 pm», Mexico City time. */
export function clockLabel(at: Date | string): string {
  return clock.format(new Date(at)).replace(/\s?a\.?\s?m\.?/i, " am").replace(/\s?p\.?\s?m\.?/i, " pm").replace(/\s+/g, " ").trim();
}

function dayLabel(at: Date, now: Date): string {
  const days = Math.round((Date.parse(`${mexicoMoment(at).dateStr}T00:00:00Z`) - Date.parse(`${mexicoMoment(now).dateStr}T00:00:00Z`)) / 86_400_000);
  if (days === 0) return "Hoy";
  if (days === 1) return "Mañana";
  return new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", weekday: "long" }).format(at).replace(/^./, (letter) => letter.toUpperCase());
}

/** «Hoy, 6:30 pm». */
export function slotLabel(at: Date, now: Date): string {
  return `${dayLabel(at, now)}, ${clockLabel(at)}`;
}

/** Every half hour inside the next windows, starting after the current moment. */
export function deliverySlots(windows: DeliveryWindow[], now: Date): DeliverySlot[] {
  const slots: DeliverySlot[] = [];
  const firstUseful = now.getTime() + SLOT_MINUTES * 60_000;
  const current = windowsAt(windows, now)[0];
  const ranges = upcomingWindows(windows, now, 4).map(({ startsAt, endsAt }) => ({ startsAt, endsAt }));
  if (current) {
    const moment = mexicoMoment(now);
    const endsAt = new Date(now.getTime() + (toMinutes(current.end) - moment.minutes) * 60_000);
    ranges.unshift({ startsAt: now, endsAt });
  }
  for (const range of ranges) {
    const step = SLOT_MINUTES * 60_000;
    let at = Math.ceil(Math.max(range.startsAt.getTime(), firstUseful) / step) * step;
    for (; at < range.endsAt.getTime() && slots.length < MAX_SLOTS; at += step) {
      if (!slots.some((slot) => slot.at === new Date(at).toISOString())) slots.push({ at: new Date(at).toISOString(), label: slotLabel(new Date(at), now) });
    }
  }
  return slots;
}

/** «Hoy, entre 1:15 y 1:30 pm» for a request that leaves now and takes about `minutes`. */
export function arrivalPhrase(now: Date, minutes: number): string {
  const from = new Date(now.getTime() + minutes * 60_000);
  const to = new Date(from.getTime() + 15 * 60_000);
  const start = clockLabel(from).replace(/ [ap]m$/, "");
  return `${dayLabel(from, now)}, entre ${start} y ${clockLabel(to)}`;
}

export function initials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]?.toUpperCase() ?? "").join("");
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? "";
}
