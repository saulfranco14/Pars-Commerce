/** Pure rules that turn public INEGI rows into the zone tables. */

/** Midpoint of each DENUE size band, to estimate how many people work around a point. */
const WORKERS_BY_BAND: Record<string, number> = {
  "0 a 5 personas": 3,
  "6 a 10 personas": 8,
  "11 a 30 personas": 20,
  "31 a 50 personas": 40,
  "51 a 100 personas": 75,
  "101 a 250 personas": 175,
  "251 y más personas": 300,
};

export function workersFromBand(band: string): number {
  return WORKERS_BY_BAND[band.trim()] ?? 3;
}

export type AttractorKind = "escuela" | "salud" | "iglesia" | "deporte" | "mercado" | "plaza";

const SCHOOL = /^611[1-3]/;
const HEALTH = /^(622|6214|62111[56])/;
const SPORT = /^71394[12]/;

/** Places that draw people by their SCIAN class; markets and plazas come from the shopping-center field. */
export function attractorKindForScian(scian: string): AttractorKind | null {
  if (SCHOOL.test(scian)) return "escuela";
  if (HEALTH.test(scian)) return "salud";
  if (scian === "813210") return "iglesia";
  if (SPORT.test(scian)) return "deporte";
  return null;
}

export function attractorKindForCenter(centerType: string): AttractorKind | null {
  const type = centerType.trim().toUpperCase();
  if (type === "MERCADO PUBLICO" || type === "CENTRAL DE ABASTO" || type.startsWith("TIANGUIS")) return "mercado";
  if (type === "CENTRO Y PLAZA COMERCIAL") return "plaza";
  return null;
}

/** Census AGEB key (entidad + municipio + localidad + AGEB) out of a DENUE CVEGEO; an AGEB may end in a letter («015A»). */
export function agebKey(cvegeo: string): string | null {
  return /^\d{12}[\dA-Z]/.test(cvegeo) ? cvegeo.slice(0, 13) : null;
}

/** Stable negative id for a market or plaza, which DENUE lists one store at a time. */
export function centerId(cveMun: number, name: string): number {
  let hash = 0;
  for (const char of `${cveMun}|${name.trim().toUpperCase()}`) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) | 0;
  return -(Math.abs(hash) + 1);
}

/** Census cells hidden for privacy come as "*" or "N/D"; they count as zero people. */
export function censusNumber(value: string | undefined): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : 0;
}

/** "11/2026" → 202611, the edition stamp kept on every row. */
export function editionStamp(edition: string): number {
  const match = edition.match(/(\d{1,2})[_/](\d{4})/);
  if (!match) throw new Error(`Edición del DENUE no reconocida: ${edition}`);
  return Number(match[2]) * 100 + Number(match[1]);
}
