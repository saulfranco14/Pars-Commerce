/**
 * Loads the public INEGI files for CDMX (09) and Estado de México (15) into the geo_* tables.
 * Files live in data/ (git-ignored): DENUE bulk CSVs, Censo 2020 RESAGEBURB and Censos Económicos 2024.
 * Idempotent: rows are upserted by their public id; a new DENUE edition prints the SQL to prune the old rows.
 *   npx tsx --env-file=.env.local scripts/geo/importGeoData.ts --dry-run
 *   npx tsx --env-file=.env.local scripts/geo/importGeoData.ts --prod   (any non-local URL needs --prod)
 *   ... --prod --only=denue --skip-businesses   (places, census and edition only; the businesses are already there)
 */
import { createReadStream, existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { parseCsvLine } from "@/lib/csvLine";
import { agebKey, attractorKindForCenter, attractorKindForScian, censusNumber, centerId, editionStamp, workersFromBand } from "@/lib/geo/denueRow";

const STATES = ["09", "15"];
const BATCH = 2000;
const PARALLEL = 4;
const dryRun = process.argv.includes("--dry-run");
/** Re-reads the DENUE files for places and census locations without sending the 1.28M businesses again. */
const skipBusinesses = process.argv.includes("--skip-businesses");

interface Business { denue_id: number; name: string; scian: number; workers: number; cve_mun: number; lat: number; lng: number; edition: number }
interface Attractor { id: number; kind: string; name: string; size: number; lat: number; lng: number; edition: number }
interface Centroid { lat: number; lng: number; lat2: number; lng2: number; count: number; cveMun: number }

function client(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY.");
  const local = /^http:\/\/(127\.0\.0\.1|localhost)/.test(url);
  if (!local && !dryRun && !process.argv.includes("--prod")) throw new Error(`${new URL(url).host} no es local: agrega --prod para cargarlo ahí.`);
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function* csvRows(file: string, encoding: BufferEncoding): AsyncGenerator<Record<string, string>> {
  const lines = createInterface({ input: createReadStream(file, { encoding }), crlfDelay: Infinity });
  let header: string[] | null = null;
  for await (const line of lines) {
    if (!line) continue;
    const cells = parseCsvLine(line);
    if (!header) {
      header = cells.map((cell) => cell.replace(/^﻿/, "").trim());
      continue;
    }
    const row: Record<string, string> = {};
    header.forEach((name, index) => { row[name] = cells[index] ?? ""; });
    yield row;
  }
}

function findFiles(dir: string, pattern: RegExp): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? findFiles(path, pattern) : pattern.test(entry.name) ? [path] : [];
  });
}

async function upsert(db: SupabaseClient, table: string, rows: object[], onConflict: string) {
  if (dryRun || !rows.length) return;
  for (let attempt = 1; ; attempt++) {
    const { error } = await db.from(table).upsert(rows, { onConflict });
    if (!error) return;
    if (attempt === 4) throw new Error(`${table}: ${error.message}`);
    await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
  }
}

/** Sends batches with a few requests in flight. */
function batcher(db: SupabaseClient, table: string, onConflict: string) {
  const pending: object[] = [];
  const inFlight = new Set<Promise<void>>();
  let sent = 0;
  async function flush(force = false) {
    while (pending.length >= BATCH || (force && pending.length)) {
      const rows = pending.splice(0, BATCH);
      const job = upsert(db, table, rows, onConflict).then(() => { sent += rows.length; inFlight.delete(job); });
      inFlight.add(job);
      if (inFlight.size >= PARALLEL) await Promise.race(inFlight);
    }
    if (force) await Promise.all(inFlight);
  }
  return {
    async add(row: object) { pending.push(row); if (pending.length >= BATCH) await flush(); },
    async done() { await flush(true); return sent; },
  };
}

function denueEdition(folder: string): { stamp: number; label: string } {
  const meta = findFiles(folder, /^metadatos.*\.txt$/)[0];
  const title = meta ? readFileSync(meta, "utf8").match(/Title:.*?(\d{1,2}_\d{4})/)?.[1] : null;
  if (!title) throw new Error(`Sin edición en los metadatos de ${folder}`);
  return { stamp: editionStamp(title), label: title.replace("_", "/") };
}

async function loadDenue(db: SupabaseClient) {
  const folders = readdirSync("data/denue", { withFileTypes: true }).filter((entry) => entry.isDirectory() && STATES.some((state) => entry.name.startsWith(`denue_${state}`)));
  if (!folders.length) throw new Error("No hay carpetas del DENUE en data/denue.");
  const businesses = batcher(db, "geo_businesses", "denue_id");
  const centroids = new Map<string, Centroid>();
  const centers = new Map<number, Attractor & { sumLat: number; sumLng: number }>();
  const attractors: Attractor[] = [];
  let edition = { stamp: 0, label: "" };
  let rows = 0;

  for (const folder of folders) {
    const path = join("data/denue", folder.name);
    edition = denueEdition(path);
    for (const file of findFiles(path, /^denue_inegi_.*\.csv$/)) {
      for await (const row of csvRows(file, "latin1")) {
        const lat = Number(row.LATITUD), lng = Number(row.LONGITUD), scian = row.CODIGO_ACT.trim();
        if (!Number.isFinite(lat) || !Number.isFinite(lng) || !lat || !/^\d{6}$/.test(scian)) continue;
        const cveMun = Number(row.CVE_ENT) * 1000 + Number(row.CVE_MUN);
        const workers = workersFromBand(row.PER_OCU);
        const name = row.NOM_ESTAB.trim().slice(0, 140) || "Sin nombre";
        rows++;
        if (!skipBusinesses) await businesses.add({ denue_id: Number(row.ID), name, scian: Number(scian), workers, cve_mun: cveMun, lat, lng, edition: edition.stamp } satisfies Business);

        const key = agebKey(row.CVEGEO);
        if (key) {
          const centroid = centroids.get(key) ?? { lat: 0, lng: 0, lat2: 0, lng2: 0, count: 0, cveMun };
          centroid.lat += lat; centroid.lng += lng; centroid.lat2 += lat * lat; centroid.lng2 += lng * lng; centroid.count++;
          centroids.set(key, centroid);
        }
        const kind = attractorKindForScian(scian);
        if (kind) attractors.push({ id: Number(row.ID), kind, name, size: workers, lat, lng, edition: edition.stamp });
        const centerKind = row.NOM_CENCOM.trim() ? attractorKindForCenter(row.TIPOCENCOM) : null;
        if (centerKind) {
          const id = centerId(cveMun, row.NOM_CENCOM);
          const center = centers.get(id) ?? { id, kind: centerKind, name: row.NOM_CENCOM.trim().slice(0, 140), size: 0, lat: 0, lng: 0, edition: edition.stamp, sumLat: 0, sumLng: 0 };
          center.size++; center.sumLat += lat; center.sumLng += lng;
          centers.set(id, center);
        }
      }
      console.log(`DENUE ${file}: ${rows} negocios hasta ahora`);
    }
  }
  const sent = skipBusinesses ? rows : await businesses.done();

  // A market with a handful of stores registered is usually a street stall row, not a market.
  const centerRows = [...centers.values()].filter((center) => center.size >= 5).map(({ sumLat, sumLng, ...center }) => ({ ...center, lat: sumLat / center.size, lng: sumLng / center.size }));
  const places = batcher(db, "geo_attractors", "id");
  for (const row of [...attractors, ...centerRows]) await places.add(row);
  const placesSent = await places.done();

  if (!dryRun) {
    // Pruning scans the whole table, longer than the API's statement timeout; it only matters when the edition changes.
    const { data: previous } = await db.from("geo_datasets").select("edition").eq("name", "denue").maybeSingle();
    if (previous && previous.edition !== edition.label) {
      console.warn(`Edición nueva (${previous.edition} → ${edition.label}). Borre las filas viejas en el SQL Editor:
  delete from geo_businesses where edition < ${edition.stamp};
  delete from geo_attractors where edition < ${edition.stamp};`);
    }
    await upsert(db, "geo_datasets", [
      { name: "denue", edition: edition.label, coverage: "Ciudad de México y Estado de México", row_count: sent, loaded_at: new Date().toISOString() },
      { name: "attractors", edition: edition.label, coverage: "Ciudad de México y Estado de México", row_count: placesSent, loaded_at: new Date().toISOString() },
    ], "name");
  }
  console.log(`DENUE ${edition.label}: ${rows} negocios, ${attractors.length + centerRows.length} lugares que atraen gente, ${centroids.size} AGEB ubicadas`);
  return centroids;
}

/** Radius of a round area with the same spread as the AGEB's businesses: r² = 2(σx² + σy²). */
function agebRadius(c: Centroid): number {
  const meanLat = c.lat / c.count, meanLng = c.lng / c.count;
  const varLat = Math.max(0, c.lat2 / c.count - meanLat * meanLat) * 111_320 ** 2;
  const varLng = Math.max(0, c.lng2 / c.count - meanLng * meanLng) * (111_320 * Math.cos((meanLat * Math.PI) / 180)) ** 2;
  return Math.round(Math.min(1500, Math.max(150, Math.sqrt(2 * (varLat + varLng)))));
}

async function loadCensus(db: SupabaseClient, centroids: Map<string, Centroid>) {
  const agebs = batcher(db, "geo_agebs", "cvegeo");
  let placed = 0, missing = 0;
  for (const file of findFiles("data/censo2020", /^RESAGEBURB_\d{2}CSV20\.csv$/i)) {
    for await (const row of csvRows(file, "utf8")) {
      if (row.MZA !== "000" || row.AGEB === "0000" || row.LOC === "0000") continue;
      const key = `${row.ENTIDAD}${row.MUN}${row.LOC}${row.AGEB}`;
      const centroid = centroids.get(key);
      if (!centroid) { missing++; continue; }
      placed++;
      await agebs.add({
        cvegeo: key,
        cve_mun: centroid.cveMun,
        lat: centroid.lat / centroid.count,
        lng: centroid.lng / centroid.count,
        radius_m: agebRadius(centroid),
        people: censusNumber(row.POBTOT),
        kids: censusNumber(row.POB0_14),
        youth: censusNumber(row.P_15A17) + censusNumber(row.P_18A24),
        seniors: censusNumber(row.P_60YMAS),
        women: censusNumber(row.POBFEM),
        homes: censusNumber(row.TOTHOG),
      });
    }
  }
  const sent = await agebs.done();
  await upsert(db, "geo_datasets", [{ name: "censo2020", edition: "2020", coverage: "AGEB urbanas de CDMX y Estado de México", row_count: sent, loaded_at: new Date().toISOString() }], "name");
  console.log(`Censo 2020: ${placed} AGEB con ubicación, ${missing} sin negocios para ubicarlas`);
}

async function loadEconomicCensus(db: SupabaseClient) {
  const census = batcher(db, "geo_economic_census", "cve_mun,scian");
  let rows = 0;
  for (const file of findFiles("data/ce2024", /^tr_ce_(mex|cdmx)_2024\.csv$/)) {
    for await (const row of csvRows(file, "utf8")) {
      const code = row.CODIGO.trim();
      if (!row.E04.trim() || row.ID_ESTRATO.trim() || !/^\d{3,6}$/.test(code)) continue;
      const income = Number(row.M000A), units = Number(row.UE), workers = Number(row.H001A);
      if (!Number.isFinite(income) || !Number.isFinite(units) || units <= 0) continue;
      rows++;
      await census.add({ cve_mun: Number(row.E03) * 1000 + Number(row.E04), scian: code, units, workers: Number.isFinite(workers) ? workers : 0, income_mxn: Math.round(income * 1_000_000), year: 2023 });
    }
  }
  const sent = await census.done();
  const municipios = findFiles("data/ce2024", /^tc_entidad_municipio\.csv$/)[0];
  if (municipios) {
    const names: object[] = [];
    for await (const row of csvRows(municipios, "utf8")) {
      if (STATES.includes(row.E03) && row.E04 && row.E04 !== "000") names.push({ cve_mun: Number(row.CVEGEO), name: row.NOM_MUN.trim(), state: row.NOM_ENT.trim() });
    }
    const seen = new Set<number>();
    await upsert(db, "geo_municipios", names.filter((row) => { const id = (row as { cve_mun: number }).cve_mun; return seen.has(id) ? false : (seen.add(id), true); }), "cve_mun");
  }
  await upsert(db, "geo_datasets", [{ name: "censos_economicos", edition: "2024 (datos de 2023)", coverage: "Municipios de CDMX y Estado de México", row_count: sent, loaded_at: new Date().toISOString() }], "name");
  console.log(`Censos Económicos 2024: ${rows} filas por municipio y giro`);
}

async function main() {
  const db = client();
  const only = process.argv.find((arg) => arg.startsWith("--only="))?.slice(7);
  console.log(dryRun ? "Simulación: no se escribe nada." : `Cargando en ${new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).host}`);
  if (!only || only === "economic") await loadEconomicCensus(db);
  if (!only || only === "denue") await loadCensus(db, await loadDenue(db));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
