import { MIN_INDEXED_IN_GIRO, MIN_INDEXED_IN_ZONE, REQUIRED_MIX } from "@/features/domicilio/constants/delivery";

import type { ZoneReadiness } from "@/features/domicilio/interfaces/zone";

/**
 * Published businesses against the minimum mix; extra ones in a giro never make up for a missing giro.
 * A zone with its own minimum only counts businesses, whatever they sell.
 */
export function zoneReadiness(publishedGiros: string[], minBusinesses: number | null = null): ZoneReadiness {
  const mix = REQUIRED_MIX.map(({ giro, label, need }) => ({ giro, label, need, have: publishedGiros.filter((item) => item === giro).length }));
  const missing = minBusinesses === null ? mix.reduce((sum, row) => sum + Math.max(0, row.need - row.have), 0) : Math.max(0, minBusinesses - publishedGiros.length);
  return { ready: missing === 0, total: publishedGiros.length, missing, mix };
}

export function isZoneIndexable(activeBusinesses: number): boolean {
  return activeBusinesses >= MIN_INDEXED_IN_ZONE;
}

export function isGiroIndexable(activeInGiro: number): boolean {
  return activeInGiro >= MIN_INDEXED_IN_GIRO;
}
