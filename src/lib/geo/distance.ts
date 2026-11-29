const EARTH_M = 6_371_000;
const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Same haversine as geo_distance_m in SQL. */
export function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const dLat = toRad(b.lat - a.lat), dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_M * Math.asin(Math.sqrt(h));
}

/** Metres east (dx) and north (dy) of `origin`, for drawing points on a small map. */
export function offsetM(origin: { lat: number; lng: number }, point: { lat: number; lng: number }): { dx: number; dy: number } {
  return {
    dx: Math.round(toRad(point.lng - origin.lng) * EARTH_M * Math.cos(toRad(origin.lat))),
    dy: Math.round(toRad(point.lat - origin.lat) * EARTH_M),
  };
}
