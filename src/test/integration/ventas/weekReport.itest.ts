import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { sql } from "@/test/integration/setup";

import type { TransactionSql } from "postgres";

const ROLLBACK = readFileSync(fileURLToPath(new URL("../../../../supabase/snippets/zone_week_report_rollback.sql", import.meta.url)), "utf8")
  .replace(/^\s*(BEGIN|COMMIT);\s*$/gim, "");

class RolledBack extends Error {}

const TENANT = "00000000-0000-4000-8000-00000000a7e1";
const WEEK = "2026-11-30";
// In the Pacific, far from any CDMX or Estado de México row, so only the seeded rows count.
const LAT = 10.5;
const LNG = -120.5;
const METER_LAT = 1 / 111_320;

async function inRollback(run: (tx: TransactionSql) => Promise<void>) {
  await expect(
    sql.begin(async (tx) => {
      await run(tx);
      throw new RolledBack();
    }),
  ).rejects.toBeInstanceOf(RolledBack);
}

async function claim(tx: TransactionSql, auto: boolean) {
  const rows = await tx`select * from week_report_claim(${TENANT}::uuid, ${WEEK}::date, ${auto}, null)`;
  return rows[0] as { id: string; run: number; kind: string } | undefined;
}

describe("zone data", () => {
  it("counts the same giro by radius, people by overlap and the places that draw people", async () => {
    await inRollback(async (tx) => {
      const business = (id: number, scian: number, metersNorth: number, workers = 3) =>
        tx`insert into geo_businesses (denue_id, name, scian, workers, cve_mun, lat, lng, edition) values (${id}, ${`ITest ${id}`}, ${scian}, ${workers}, 99001, ${LAT + metersNorth * METER_LAT}, ${LNG}, 202611)`;
      await business(1, 722515, 200);
      await business(2, 722515, 450);
      await business(3, 722515, 900);
      await business(4, 722515, 1800);
      await business(5, 461110, 100, 20);
      await tx`insert into geo_attractors (id, kind, name, size, lat, lng, edition) values (91, 'escuela', 'ITest Secundaria', 40, ${LAT + 300 * METER_LAT}, ${LNG}, 202611)`;
      // One AGEB of 4,000 people centred on the point: a 500 m circle holds a share of it, 1 km all of it.
      await tx`insert into geo_agebs (cvegeo, cve_mun, lat, lng, radius_m, people, kids, homes) values ('99001ITEST001', 99001, ${LAT}, ${LNG}, 700, 4000, 1000, 1000)`;

      const [{ s }] = await tx`select geo_zone_summary(${LAT}, ${LNG}, array[722515]::int[]) as s`;
      expect(s).toMatchObject({ same500: 2, same1000: 3, same2000: 4, nearestM: 200, businesses500: 3, workers500: 26, people1000: 4000 });
      expect(s.people500).toBe(Math.round((4000 * 500 ** 2) / 700 ** 2));
      expect(s.attractors).toEqual([{ kind: "escuela", name: "ITest Secundaria", size: 40, distanceM: 300 }]);

      const points = await tx`select * from geo_zone_points(${LAT}, ${LNG}, array[722515]::int[], 1000)`;
      // Coordinates are stored as real, so a metre or two of rounding is expected.
      expect(points.map((row) => row.distance_m)).toHaveLength(3);
      [200, 450, 900].forEach((metres, index) => expect(Math.abs(points[index].distance_m - metres)).toBeLessThanOrEqual(2));
    });
  });
});

describe("week reports", () => {
  it("claims Monday once, then two refreshes: the first complete, the second numbers only", async () => {
    await inRollback(async (tx) => {
      await tx`insert into tenants (id, name, slug) values (${TENANT}, 'ITest Reporte', 'itest-reporte')`;
      const monday = await claim(tx, true);
      expect(monday).toMatchObject({ run: 0, kind: "complete" });
      await tx`update tenant_week_reports set status = 'ready' where id = ${monday!.id}`;
      expect(await claim(tx, true)).toBeUndefined();

      const first = await claim(tx, false);
      expect(first).toMatchObject({ run: 1, kind: "complete" });
      await expect(tx.savepoint((sp) => sp`select * from week_report_claim(${TENANT}::uuid, ${WEEK}::date, false, null)`)).rejects.toThrow(/WEEK_REPORT_BUSY/);
      await tx`update tenant_week_reports set status = 'ready' where id = ${first!.id}`;

      const second = await claim(tx, false);
      expect(second).toMatchObject({ run: 2, kind: "numbers" });
      await tx`update tenant_week_reports set status = 'ready' where id = ${second!.id}`;
      await expect(tx.savepoint((sp) => sp`select * from week_report_claim(${TENANT}::uuid, ${WEEK}::date, false, null)`)).rejects.toThrow(/WEEK_REPORT_LIMIT/);
    });
  });

  it("gives a failed refresh its slot back", async () => {
    await inRollback(async (tx) => {
      await tx`insert into tenants (id, name, slug) values (${TENANT}, 'ITest Reporte', 'itest-reporte')`;
      const first = await claim(tx, false);
      await tx`update tenant_week_reports set status = 'failed' where id = ${first!.id}`;
      expect(await claim(tx, false)).toMatchObject({ id: first!.id, run: 1, kind: "complete" });
    });
  });

  it("retries a Monday build that died", async () => {
    await inRollback(async (tx) => {
      await tx`insert into tenants (id, name, slug) values (${TENANT}, 'ITest Reporte', 'itest-reporte')`;
      const stuck = await claim(tx, true);
      await tx`update tenant_week_reports set created_at = now() - interval '11 minutes' where id = ${stuck!.id}`;
      expect(await claim(tx, true)).toMatchObject({ id: stuck!.id, run: 0 });
    });
  });

  it("keeps the new tables away from browser roles", async () => {
    const [row] = await sql`select has_table_privilege('authenticated', 'public.tenant_week_reports', 'select') as reports, has_table_privilege('anon', 'public.geo_businesses', 'select') as geo, has_function_privilege('authenticated', 'public.week_report_claim(uuid, date, boolean, uuid)', 'execute') as claim`;
    expect(row).toEqual({ reports: false, geo: false, claim: false });
  });
});

describe("rollback", () => {
  it("removes every object of the migration", async () => {
    await inRollback(async (tx) => {
      await tx.unsafe(ROLLBACK);
      const [left] = await tx`select count(*)::int as n from pg_tables where schemaname = 'public' and tablename in ('geo_businesses', 'geo_agebs', 'tenant_week_reports', 'tenant_expenses', 'ai_usage_events', 'user_notice_dismissals')`;
      expect(left.n).toBe(0);
      const [fn] = await tx`select count(*)::int as n from pg_proc where proname in ('geo_zone_summary', 'week_report_claim', 'geo_overlap_share', 'week_report_cron_tick')`;
      expect(fn.n).toBe(0);
    });
  });
});
