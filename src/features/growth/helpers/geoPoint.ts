import type { GeoPoint } from "@/features/growth/interfaces/leadPlace";

// Mexico's bounding box: a phone with a broken GPS must not send a business to the ocean.
const MEXICO = { minLat: 14, maxLat: 33, minLng: -119, maxLng: -86 };

export function parsePoint(lat: unknown, lng: unknown): GeoPoint | null {
  if (typeof lat !== "number" || typeof lng !== "number" || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const inside = lat >= MEXICO.minLat && lat <= MEXICO.maxLat && lng >= MEXICO.minLng && lng <= MEXICO.maxLng;
  return inside ? { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) } : null;
}
