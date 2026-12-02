import type { RouteStop, TodayRoute } from "@/features/growth/interfaces/todayRoute";

const KEY = "tlaco_growth_route";
const MAX_STOPS = 30;
export const ROUTE_CHANGED_EVENT = "tlaco-route-changed";

function today(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(new Date());
}

/** «Ruta de hoy» lives on this phone: the businesses to visit today, in the order they were added. */
export function readRoute(): RouteStop[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as TodayRoute | null;
    return saved && saved.day === today() && Array.isArray(saved.stops) ? saved.stops : [];
  } catch {
    return [];
  }
}

function save(stops: RouteStop[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ day: today(), stops: stops.slice(0, MAX_STOPS) } satisfies TodayRoute));
    window.dispatchEvent(new Event(ROUTE_CHANGED_EVENT));
  } catch {
    // Storage blocked: the route just isn't kept.
  }
}

export function addToRoute(stop: RouteStop): void {
  const stops = readRoute();
  if (!stops.some((item) => item.id === stop.id)) save([...stops, stop]);
}

export function removeFromRoute(id: string): void {
  save(readRoute().filter((item) => item.id !== id));
}

export function clearRoute(): void {
  save([]);
}
