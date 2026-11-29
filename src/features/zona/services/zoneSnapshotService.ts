import "server-only";

import { OPINIONS_SYSTEM, opinionsPrompt, parseOpinions } from "@/features/zona/helpers/zoneOpinions";
import { generateMapsGroundedText } from "@/lib/ai/gemini";
import { recordAiUsage, withinAiBudget } from "@/lib/ai/usage";
import { distanceM, offsetM } from "@/lib/geo/distance";
import { placeTypesForGiro, scianForGiro } from "@/lib/geo/giroScian";
import { placeExtras, searchNearbyPlaces } from "@/lib/places/nearbyPlaces";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { MapsOpinions, NewPlace, ZoneBenchmark, ZoneSnapshot, ZoneSummaryRow } from "@/features/zona/interfaces/zone";

export interface GeoPoint {
  lat: number;
  lng: number;
}

const NEARBY_RADIUS_M = 1000;
const MAX_NEW_PLACES = 3;
/** Remembered place ids, so a place that drops out of one answer is not «new» when it comes back. */
const MAX_WATCHED = 300;
/** Below this many businesses INEGI's average is too thin to compare against. */
const MIN_CENSUS_UNITS = 3;

/** Where the business is: its primary pickup point, or the DENUE point it was prospected from. */
export async function tenantLocation(admin: SupabaseClient, tenantId: string): Promise<GeoPoint | null> {
  const { data: pickup } = await admin
    .from("tenant_pickup_points")
    .select("latitude, longitude")
    .eq("tenant_id", tenantId)
    .eq("is_active", true)
    .not("latitude", "is", null)
    .neq("latitude", 0)
    .order("is_primary", { ascending: false })
    .limit(1)
    .maybeSingle();
  // Addresses saved without a pick on the map come as 0,0, which is the middle of the ocean, not a location.
  if (pickup?.latitude && pickup.longitude) return { lat: Number(pickup.latitude), lng: Number(pickup.longitude) };
  const { data: acquisition } = await admin.from("tenant_acquisitions").select("lead_id").eq("tenant_id", tenantId).maybeSingle();
  if (!acquisition?.lead_id) return null;
  const { data: lead } = await admin.from("growth_leads").select("lat, lng").eq("id", acquisition.lead_id).maybeSingle();
  return lead?.lat && lead.lng ? { lat: Number(lead.lat), lng: Number(lead.lng) } : null;
}

/** The municipio of the nearest placed AGEB; geo_agebs is small enough for a box scan. */
async function municipioAt(admin: SupabaseClient, point: GeoPoint): Promise<{ code: number; name: string } | null> {
  const { data: ageb } = await admin
    .from("geo_agebs")
    .select("cve_mun, lat, lng")
    .gte("lat", point.lat - 0.02)
    .lte("lat", point.lat + 0.02)
    .gte("lng", point.lng - 0.02)
    .lte("lng", point.lng + 0.02)
    .limit(200);
  const nearest = (ageb ?? []).map((row) => ({ code: Number(row.cve_mun), d: distanceM(point, { lat: Number(row.lat), lng: Number(row.lng) }) })).sort((a, b) => a.d - b.d)[0];
  if (!nearest) return null;
  const { data: municipio } = await admin.from("geo_municipios").select("name").eq("cve_mun", nearest.code).maybeSingle();
  return { code: nearest.code, name: (municipio?.name as string | undefined) ?? "" };
}

async function benchmark(admin: SupabaseClient, municipio: { code: number; name: string }, scian: number[]): Promise<ZoneBenchmark | null> {
  if (!scian.length) return null;
  const { data } = await admin.from("geo_economic_census").select("units, income_mxn, year").eq("cve_mun", municipio.code).in("scian", scian.map(String));
  const rows = data ?? [];
  const units = rows.reduce((sum, row) => sum + Number(row.units), 0);
  const income = rows.reduce((sum, row) => sum + Number(row.income_mxn), 0);
  if (units < MIN_CENSUS_UNITS || income <= 0) return null;
  return { monthlyIncome: Math.round(income / units / 12), units, municipio: municipio.name, year: Number(rows[0]?.year ?? 2023) };
}

async function newPlacesNearby(admin: SupabaseClient, tenantId: string, point: GeoPoint, giro: string, weekday: number): Promise<{ places: NewPlace[]; compared: boolean } | null> {
  const types = placeTypesForGiro(giro);
  if (!types.length) return { places: [], compared: false };
  const nearby = await searchNearbyPlaces(point, types, NEARBY_RADIUS_M);
  await recordAiUsage(admin, { tenantId, operation: "week_report.maps_nearby", provider: "places_nearby" });
  if (!nearby) return null;

  const { data: watch } = await admin.from("tenant_zone_watch").select("place_ids").eq("tenant_id", tenantId).maybeSingle();
  const known = new Set<string>((watch?.place_ids as string[] | undefined) ?? []);
  const compared = Boolean(watch);
  const fresh = compared ? nearby.filter((place) => !known.has(place.id) && distanceM(point, place) > 25) : [];

  const places: NewPlace[] = [];
  for (const place of fresh.slice(0, MAX_NEW_PLACES)) {
    const extras = await placeExtras(place.id, weekday);
    await recordAiUsage(admin, { tenantId, operation: "week_report.maps_details", provider: "places_details" });
    places.push({ name: place.name, distanceM: Math.round(distanceM(point, place)), rating: extras?.rating ?? null, reviews: extras?.reviews ?? null, hours: extras?.hours ?? null });
  }
  const ids = [...new Set([...nearby.map((place) => place.id), ...known])].slice(0, MAX_WATCHED);
  await admin.from("tenant_zone_watch").upsert({ tenant_id: tenantId, place_ids: ids, checked_at: new Date().toISOString() }, { onConflict: "tenant_id" });
  return { places: places.sort((a, b) => a.distanceM - b.distanceM), compared };
}

/** `failed` means Google did not answer; an answer with nothing useful is just empty. */
async function mapsOpinions(admin: SupabaseClient, tenantId: string, point: GeoPoint, giroLabel: string, summary: ZoneSummaryRow | null): Promise<{ opinions: MapsOpinions | null; failed: boolean }> {
  if (!(await withinAiBudget(admin))) return { opinions: null, failed: false };
  try {
    const { text, sources } = await generateMapsGroundedText(OPINIONS_SYSTEM, opinionsPrompt({ giroLabel, attractors: summary?.attractors ?? [] }), point, {
      thinkingLevel: "minimal",
      maxOutputTokens: 500,
      onUsage: (usage) => void recordAiUsage(admin, { tenantId, operation: "week_report.maps_opinions", provider: "gemini_maps", inputTokens: usage.inputTokens, outputTokens: usage.outputTokens }),
    });
    const items = parseOpinions(text);
    return { opinions: items.length ? { items, sources: sources.slice(0, 4) } : null, failed: false };
  } catch (error) {
    console.error("[zona] maps opinions failed:", error);
    return { opinions: null, failed: true };
  }
}

export interface ZoneBuild {
  snapshot: ZoneSnapshot;
  failures: string[];
}

/** The zone around a business. Every source can fail on its own; the snapshot says which ones did. */
export async function buildZoneSnapshot(admin: SupabaseClient, input: { tenantId: string; giro: string; giroLabel: string; point: GeoPoint; weekday: number }): Promise<ZoneBuild> {
  const { tenantId, giro, giroLabel, point, weekday } = input;
  const scian = scianForGiro(giro);
  const failures: string[] = [];

  // Without the INEGI load the counts would read as zero businesses and zero people, which is false.
  const { data: loaded } = await admin.from("geo_datasets").select("name").eq("name", "denue").maybeSingle();
  const [summaryResult, pointsResult, municipio] = await Promise.all([
    loaded ? admin.rpc("geo_zone_summary", { p_lat: point.lat, p_lng: point.lng, p_scian: scian }) : Promise.resolve({ data: null, error: { message: "geo data not loaded" } }),
    scian.length ? admin.rpc("geo_zone_points", { p_lat: point.lat, p_lng: point.lng, p_scian: scian, p_radius_m: NEARBY_RADIUS_M }) : Promise.resolve({ data: [], error: null }),
    municipioAt(admin, point),
  ]);
  if (summaryResult.error) failures.push("Directorio del INEGI (DENUE) y Censo 2020");
  const summary = summaryResult.error ? null : (summaryResult.data as ZoneSummaryRow);
  const points = ((pointsResult.data ?? []) as Array<{ lat: number; lng: number }>).map((row) => offsetM(point, row));

  const [census, maps, opinions] = await Promise.all([
    municipio ? benchmark(admin, municipio, scian) : Promise.resolve(null),
    newPlacesNearby(admin, tenantId, point, giro, weekday),
    mapsOpinions(admin, tenantId, point, giroLabel, summary),
  ]);
  if (!maps) failures.push("Google Maps");
  if (opinions.failed) failures.push("Opiniones de Google Maps");

  return {
    snapshot: {
      municipio: municipio?.name || null,
      summary,
      points,
      newPlaces: maps?.places ?? [],
      mapsCompared: maps?.compared ?? false,
      benchmark: census,
      opinions: opinions.opinions,
      giroCounted: scian.length > 0,
    },
    failures,
  };
}
