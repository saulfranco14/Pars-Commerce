import { mexicoDateAt, mexicoMoment } from "@/features/configuracion/helpers/businessHours";

import type { CourierVehicle } from "@/features/domicilio/interfaces/request";
import type { DeliveryWindow, TripLimits } from "@/features/domicilio/interfaces/zone";

const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS_AHEAD = 7;
const ALL_VEHICLES: CourierVehicle[] = ["pie", "bici", "moto", "auto"];

export function toMinutes(time: string): number {
  const [hours, mins] = time.split(":").map(Number);
  return hours * 60 + mins;
}

function runsOn(window: DeliveryWindow, weekday: number): boolean {
  return !window.days || window.days.includes(weekday);
}

/** Same rule as delivery_vehicle_allowed in SQL. The end minute is already closed. */
export function windowsAt(windows: DeliveryWindow[], at: Date): DeliveryWindow[] {
  const moment = mexicoMoment(at);
  return windows.filter((window) => runsOn(window, moment.weekday) && moment.minutes >= toMinutes(window.start) && moment.minutes < toMinutes(window.end));
}

export function currentWindow(windows: DeliveryWindow[], now: Date): DeliveryWindow | null {
  return windowsAt(windows, now)[0] ?? null;
}

/** Who may deliver at this moment: on foot only in the windows that allow it. */
export function vehiclesAt(windows: DeliveryWindow[], at: Date): CourierVehicle[] {
  const allowed = new Set(windowsAt(windows, at).flatMap((window) => window.vehicles ?? ALL_VEHICLES));
  return ALL_VEHICLES.filter((vehicle) => allowed.has(vehicle));
}

/** The most businesses one list can have at that moment, so it never waits for a vehicle that cannot work then. */
export function maxListStopsAt(windows: DeliveryWindow[], limits: TripLimits, maxListStops: number, at: Date): number {
  const vehicles = vehiclesAt(windows, at);
  if (!vehicles.length) return 0;
  return Math.min(maxListStops, Math.max(...vehicles.map((vehicle) => limits[vehicle].stops)));
}

export interface UpcomingWindow {
  window: DeliveryWindow;
  startsAt: Date;
  endsAt: Date;
}

/** Next windows that have not started, for «Más tarde» and for a closed zone. */
export function upcomingWindows(windows: DeliveryWindow[], now: Date, count = 2): UpcomingWindow[] {
  const ordered = [...windows].sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
  const found: UpcomingWindow[] = [];
  for (let day = 0; day < DAYS_AHEAD && found.length < count; day += 1) {
    const { dateStr, weekday } = mexicoMoment(new Date(now.getTime() + day * DAY_MS));
    for (const window of ordered) {
      if (!runsOn(window, weekday)) continue;
      const startsAt = mexicoDateAt(dateStr, toMinutes(window.start));
      if (startsAt > now && found.length < count) found.push({ window, startsAt, endsAt: mexicoDateAt(dateStr, toMinutes(window.end)) });
    }
  }
  return found;
}

/** A scheduled time is valid only inside a window that has not ended. */
export function isDeliverableAt(windows: DeliveryWindow[], at: Date, now: Date): boolean {
  return at > now && currentWindow(windows, at) !== null;
}
