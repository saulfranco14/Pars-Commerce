/**
 * Google Places (New) around a business. Only place ids may be kept (Google's terms);
 * names, ratings and hours are read each time and shown from that answer.
 */

const NEARBY = "https://places.googleapis.com/v1/places:searchNearby";
const DETAILS = "https://places.googleapis.com/v1/places/";
/** Nearby Search Pro fields: no rating or hours, which would bill the Enterprise SKU. */
const NEARBY_FIELDS = "places.id,places.displayName,places.location,places.businessStatus";
const DETAIL_FIELDS = "id,displayName,rating,userRatingCount,regularOpeningHours.weekdayDescriptions";

export interface NearbyPlace {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

export interface PlaceExtras {
  rating: number | null;
  reviews: number | null;
  /** Today's line of the opening hours, without the weekday name. */
  hours: string | null;
}

function key(): string | null {
  return process.env.GOOGLE_MAPS_API_KEY ?? null;
}

/** Up to 20 operating places of the given types within the radius; null when Maps did not answer. */
export async function searchNearbyPlaces(point: { lat: number; lng: number }, types: string[], radiusM: number): Promise<NearbyPlace[] | null> {
  const apiKey = key();
  if (!apiKey || !types.length) return null;
  try {
    const response = await fetch(NEARBY, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": apiKey, "X-Goog-FieldMask": NEARBY_FIELDS },
      body: JSON.stringify({
        includedTypes: types,
        maxResultCount: 20,
        languageCode: "es",
        rankPreference: "DISTANCE",
        locationRestriction: { circle: { center: { latitude: point.lat, longitude: point.lng }, radius: radiusM } },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { places?: Array<{ id?: string; displayName?: { text?: string }; location?: { latitude?: number; longitude?: number }; businessStatus?: string }> };
    return (body.places ?? []).flatMap((place) =>
      place.id && place.displayName?.text && place.location?.latitude != null && place.location.longitude != null && place.businessStatus !== "CLOSED_PERMANENTLY"
        ? [{ id: place.id, name: place.displayName.text, lat: place.location.latitude, lng: place.location.longitude }]
        : [],
    );
  } catch {
    return null;
  }
}

/** Rating, review count and today's hours of one place (billed per call, so only for new ones). */
export async function placeExtras(placeId: string, weekday: number): Promise<PlaceExtras | null> {
  const apiKey = key();
  if (!apiKey) return null;
  try {
    const url = new URL(`${DETAILS}${encodeURIComponent(placeId)}`);
    url.searchParams.set("languageCode", "es");
    const response = await fetch(url, { headers: { "X-Goog-Api-Key": apiKey, "X-Goog-FieldMask": DETAIL_FIELDS }, cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (!response.ok) return null;
    const place = (await response.json()) as { rating?: number; userRatingCount?: number; regularOpeningHours?: { weekdayDescriptions?: string[] } };
    // Google lists Monday first; JavaScript counts Sunday as 0.
    const line = place.regularOpeningHours?.weekdayDescriptions?.[(weekday + 6) % 7];
    return { rating: place.rating ?? null, reviews: place.userRatingCount ?? null, hours: line ? line.replace(/^[^:]+:\s*/, "") : null };
  } catch {
    return null;
  }
}
