import { distanceM } from "@/lib/geo/distance";

import type { StopCandidate } from "@/features/domicilio/interfaces/request";

interface Point {
  lat: number;
  lng: number;
}

function permutations<T>(items: T[]): T[][] {
  if (items.length <= 1) return [items];
  return items.flatMap((item, index) => permutations([...items.slice(0, index), ...items.slice(index + 1)]).map((rest) => [item, ...rest]));
}

export function routeLength(stops: Point[], door: Point | null): number {
  const points = door ? [...stops, door] : stops;
  return points.slice(1).reduce((sum, point, index) => sum + distanceM(points[index], point), 0);
}

/** Shortest way through up to three businesses to the door, leaving what is served hot for the end. */
export function orderStops<T extends StopCandidate>(stops: T[], door: Point | null): T[] {
  const hotLast = (route: T[]) => route.every((stop, index) => !stop.servedHot || route.slice(index).every((later) => later.servedHot));
  return permutations(stops)
    .filter(hotLast)
    .sort((a, b) => routeLength(a, door) - routeLength(b, door))[0] ?? stops;
}
