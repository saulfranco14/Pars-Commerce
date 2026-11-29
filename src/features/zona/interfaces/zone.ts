export type AttractorKind = "escuela" | "salud" | "iglesia" | "deporte" | "mercado" | "plaza";

export interface ZoneAttractor {
  kind: AttractorKind;
  name: string;
  /** People working there (DENUE band) or stores in a market. */
  size: number;
  distanceM: number;
}

/** What geo_zone_summary returns around a point. */
export interface ZoneSummaryRow {
  same500: number;
  same1000: number;
  same2000: number;
  nearestM: number | null;
  businesses500: number;
  workers500: number;
  /** Null when no census area lies near the point (or the census was not loaded when it was built). */
  people500: number | null;
  people1000: number | null;
  kids500: number | null;
  youth500: number | null;
  seniors500: number | null;
  women500: number | null;
  homes500: number | null;
  attractors: ZoneAttractor[];
}

export interface ZonePoint {
  /** Metres east and north of the business, for the small map. */
  dx: number;
  dy: number;
}

export interface NewPlace {
  name: string;
  distanceM: number;
  rating: number | null;
  reviews: number | null;
  hours: string | null;
}

export interface ZoneBenchmark {
  /** Average monthly income of one business of the giro in the municipio. */
  monthlyIncome: number;
  units: number;
  municipio: string;
  year: number;
}

export interface MapsOpinions {
  items: string[];
  sources: Array<{ title: string; url: string }>;
}

/** The zone part of the report: DENUE, Censo 2020, Censos Económicos and Google Maps. */
export interface ZoneSnapshot {
  municipio: string | null;
  summary: ZoneSummaryRow | null;
  points: ZonePoint[];
  newPlaces: NewPlace[];
  /** False the first week: there is nothing to compare Maps against yet. */
  mapsCompared: boolean;
  benchmark: ZoneBenchmark | null;
  opinions: MapsOpinions | null;
  /** False when the giro has no SCIAN class to count (online store, «otro»). */
  giroCounted: boolean;
}
