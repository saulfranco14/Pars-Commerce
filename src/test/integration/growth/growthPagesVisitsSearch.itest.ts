import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { sql } from "@/test/integration/setup";

import type { TransactionSql } from "postgres";

const file = (path: string) => readFileSync(fileURLToPath(new URL(`../../../../supabase/${path}`, import.meta.url)), "utf8").replace(/^\s*(BEGIN|COMMIT);\s*$/gim, "");
const MIGRATION = file("migrations/20261203000001_growth_pages_visits_search.sql");
const ROLLBACK = file("snippets/growth_pages_visits_search_rollback.sql");
const TLACO = "00000000-0000-4000-8000-000000000001";
// Far from any real row, so the nearest ones are only those seeded here.
const LAT = 15.2;
const LNG = -93.4;
const METER_LAT = 1 / 111_320;

class RolledBack extends Error {}

async function inRollback(run: (tx: TransactionSql) => Promise<void>) {
  await expect(
    sql.begin(async (tx) => {
      await run(tx);
      throw new RolledBack();
    }),
  ).rejects.toBeInstanceOf(RolledBack);
}

async function member(tx: TransactionSql, role: "coordinador" | "prospector", zones: unknown[] = []): Promise<string> {
  const [user] = await tx`insert into auth.users (id, email) values (gen_random_uuid(), ${`itest-${Math.random()}@tlaco.local`}) returning id`;
  await tx`insert into growth_members (workspace_id, user_id, role, status, display_name, zones) values (${TLACO}, ${user.id}, ${role}, 'active', 'ITest', ${tx.json(zones as never)})`;
  return user.id as string;
}

async function lead(tx: TransactionSql, name: string, metersNorth: number, extra: Record<string, unknown> = {}): Promise<string> {
  const row = { business_name: name, giro: "cafeteria", municipio: "ITest Zona", lat: LAT + metersNorth * METER_LAT, lng: LNG, workspace_id: TLACO, ...extra };
  const [saved] = await tx`insert into growth_leads ${tx(row as never)} returning id`;
  return saved.id as string;
}

async function link(tx: TransactionSql, leadId: string, hash: string) {
  await tx`insert into growth_lead_links (lead_id, token_hash, purpose, channel, expires_at) values (${leadId}, ${hash}, 'para', 'whatsapp', now() + interval '30 days')`;
}

const inDays = (days: number) => new Date(Math.ceil(Date.now() / 3_600_000) * 3_600_000 + days * 86_400_000).toISOString();

describe("growth: search", () => {
  it("matches name, street, colonia and phone together, whatever the accents, nearest first", async () => {
    await inRollback(async (tx) => {
      const boss = await member(tx, "coordinador");
      const far = await lead(tx, "ITest Taquería Lupita", 900, { address: "AVENIDA AMANECER 4", colonia: "ZQX JUÁREZ" });
      const near = await lead(tx, "ITest Abarrotes LUPITA", 100, { address: "CALLE AMANECER 112", colonia: "ZQX JUAREZ", phone_e164: "+525500000771", stage: "contactado" });
      await lead(tx, "ITest Lupita Otra", 50, { address: "CALLE NORTE 1", colonia: "ZQX JUAREZ" });
      const find = (words: string[], contacted: boolean | null = null) => tx`select id, distance_m, total, contacted from growth_search_leads(${TLACO}, ${boss}, ${words}, ${LAT}, ${LNG}, null, ${contacted})`;

      const both = await find(["lupita", "amanecer", "zqx", "juarez"]);
      expect(both.map((row) => row.id)).toEqual([near, far]);
      expect(both[0]).toMatchObject({ total: "2", contacted: "1" });
      expect(Math.abs(Number(both[0].distance_m) - 100)).toBeLessThan(5);
      expect((await find(["5500000771"])).map((row) => row.id)).toEqual([near]);
      // The counts stay the whole search's while the list is filtered.
      const fresh = await find(["lupita", "amanecer", "zqx"], false);
      expect(fresh.map((row) => row.id)).toEqual([far]);
      expect(fresh[0]).toMatchObject({ total: "2", contacted: "1" });
      expect(await find(["%"])).toHaveLength(0);
    });
  });

  it("without words lists who is around, and a business that no longer exists never comes back", async () => {
    await inRollback(async (tx) => {
      const boss = await member(tx, "coordinador");
      const open = await lead(tx, "ITest Zqy Cerca", 80);
      const gone = await lead(tx, "ITest Zqy Cerrado", 20);
      await lead(tx, "ITest Zqy Lejos", 2000);
      await tx`select growth_record_outcome(${gone}, 'visit_closed', 'operator', '{}'::jsonb, null, null, ${boss})`;
      const around = await tx`select id from growth_search_leads(${TLACO}, ${boss}, null, ${LAT}, ${LNG}, 600)`;
      expect(around.map((row) => row.id)).toEqual([open]);
      expect(await tx`select id from growth_search_leads(${TLACO}, ${boss}, ${["zqy", "cerrado"]})`).toHaveLength(0);
      const points = await tx`select id from growth_map_points(${TLACO}, ${boss}, ${LAT - 0.01}, ${LNG - 0.01}, ${LAT + 0.01}, ${LNG + 0.01})`;
      expect(points.map((row) => row.id)).toEqual([open]);
    });
  });

  it("a prospector only finds their own and the free ones of their zone", async () => {
    await inRollback(async (tx) => {
      const mine = await member(tx, "prospector", [{ municipio: "ITest Zona" }]);
      const other = await member(tx, "prospector", [{ municipio: "Otro" }]);
      await lead(tx, "ITest Zqz Libre", 10);
      await lead(tx, "ITest Zqz Ajeno", 20, { owner_user_id: other });
      const names = async (actor: string) => (await tx`select business_name from growth_search_leads(${TLACO}, ${actor}, ${["zqz"]}, ${LAT}, ${LNG})`).map((row) => row.business_name);
      expect(await names(mine)).toEqual(["ITest Zqz Libre"]);
      expect(await names(other)).toEqual(["ITest Zqz Ajeno"]);
      await expect(tx.savepoint((sp) => sp`select * from growth_search_leads(${TLACO}, gen_random_uuid(), ${["zqz"]})`)).rejects.toThrow(/NOT_A_MEMBER/);
    });
  });
});

describe("growth: visits the business books", () => {
  it("enters the person's appointments with how to find the place", async () => {
    await inRollback(async (tx) => {
      const boss = await member(tx, "coordinador");
      const id = await lead(tx, "ITest Visita", 0, { stage: "caliente", address: "CALLE NINGUNO 8" });
      await link(tx, id, "itest-visit-1");
      const at = inDays(2);
      const [saved] = await tx`select * from growth_book_visit('itest-visit-1', ${at}, 60, ${boss}, ${tx.json({ address: "Calle 5 núm. 12", reference: "Toldo rojo", contact_name: "Lupe", lat: LAT + 0.001, lng: LNG })})`;
      expect(saved).toMatchObject({ stage: "cita", next_step: "visita", next_channel: "visita", owner_user_id: boss, address: "Calle 5 núm. 12", reference: "Toldo rojo", contact_name: "Lupe" });
      expect(new Date(saved.appointment_at).toISOString()).toBe(at);
      expect(saved.place_fixed_at).not.toBeNull();
      const [event] = await tx`select type, actor, payload from growth_lead_events where lead_id = ${id}`;
      expect(event).toMatchObject({ type: "visit_scheduled", actor: "prospect", payload: { reference: "Toldo rojo", moved: true } });

      // Changing it moves the same appointment.
      await tx`select growth_book_visit('itest-visit-1', ${inDays(3)}, 60, ${boss}, '{}'::jsonb)`;
      const [changed] = await tx`select type from growth_lead_events where lead_id = ${id} order by created_at desc, id limit 5`.then((rows) => rows.filter((row) => row.type === "visit_rescheduled"));
      expect(changed).toBeDefined();
      const [kept] = await tx`select address, reference from growth_leads where id = ${id}`;
      expect(kept).toEqual({ address: "Calle 5 núm. 12", reference: "Toldo rojo" });
    });
  });

  it("never gives the same hour to two businesses", async () => {
    await inRollback(async (tx) => {
      const boss = await member(tx, "coordinador");
      const first = await lead(tx, "ITest Uno", 0);
      const second = await lead(tx, "ITest Dos", 10);
      await link(tx, first, "itest-visit-2");
      await link(tx, second, "itest-visit-3");
      const at = inDays(2);
      const half = new Date(new Date(at).getTime() + 30 * 60_000).toISOString();
      const next = new Date(new Date(at).getTime() + 60 * 60_000).toISOString();
      await tx`select growth_book_visit('itest-visit-2', ${at}, 60, ${boss}, '{}'::jsonb)`;
      await expect(tx.savepoint((sp) => sp`select growth_book_visit('itest-visit-3', ${at}, 60, ${boss}, '{}'::jsonb)`)).rejects.toThrow(/SLOT_TAKEN/);
      await expect(tx.savepoint((sp) => sp`select growth_book_visit('itest-visit-3', ${half}, 60, ${boss}, '{}'::jsonb)`)).rejects.toThrow(/SLOT_TAKEN/);
      await tx`select growth_book_visit('itest-visit-3', ${next}, 60, ${boss}, '{}'::jsonb)`;
    });
  });

  it("does not book on a saved store, a past hour or a link that is gone", async () => {
    await inRollback(async (tx) => {
      const boss = await member(tx, "coordinador");
      const id = await lead(tx, "ITest Cerrada", 0, { stage: "registrado" });
      await link(tx, id, "itest-visit-4");
      await expect(tx.savepoint((sp) => sp`select growth_book_visit('itest-visit-4', ${inDays(1)}, 60, ${boss}, '{}'::jsonb)`)).rejects.toThrow(/VISIT_CLOSED/);
      await tx`update growth_leads set stage = 'contactado' where id = ${id}`;
      await expect(tx.savepoint((sp) => sp`select growth_book_visit('itest-visit-4', ${inDays(-1)}, 60, ${boss}, '{}'::jsonb)`)).rejects.toThrow(/SLOT_TAKEN/);
      await expect(tx.savepoint((sp) => sp`select growth_book_visit('itest-no-existe', ${inDays(1)}, 60, ${boss}, '{}'::jsonb)`)).rejects.toThrow(/LEAD_NOT_FOUND/);
    });
  });
});

describe("growth: pages and places", () => {
  it("records the store's own events and moving between pages does not count as another visit", async () => {
    await inRollback(async (tx) => {
      const id = await lead(tx, "ITest Páginas", 0, { stage: "contactado" });
      await link(tx, id, "itest-pages-1");
      await tx`select growth_track_link('itest-pages-1', 'para_viewed', null, ${tx.json({ page: "tienda" })})`;
      await tx`select growth_track_link('itest-pages-1', 'para_page', null, ${tx.json({ page: "guardar" })})`;
      const [order] = await tx`select * from growth_track_link('itest-pages-1', 'store_order', null, ${tx.json({ total: 70 })})`;
      expect(order.view_count).toBe(1);
    });
  });

  it("saving only the text keeps the page a message leads to", async () => {
    await inRollback(async (tx) => {
      const save = (body: string, page: string | null) => tx`select page, version from growth_save_template_version('whatsapp', null, 'si', 'C', null, ${body}, null, ${TLACO}, ${page})`;
      await save("Primera versión {link}", "visita");
      expect((await save("Segunda versión {link}", null))[0]).toMatchObject({ page: "visita" });
      expect((await save("Tercera versión {link}", "guardar"))[0]).toMatchObject({ page: "guardar" });
    });
  });

  it("a new import does not move a place someone corrected", async () => {
    await inRollback(async (tx) => {
      const row = (address: string, lat: number) => [{ denue_id: "itest-place-1", business_name: "ITest Lugar", giro: "cafeteria", municipio: "ITest Zona", address, lat, lng: LNG }];
      await tx`select * from growth_upsert_leads(${tx.json(row("CALLE 1", LAT) as never)})`;
      await tx`select * from growth_upsert_leads(${tx.json(row("CALLE 2", LAT + 1) as never)})`;
      const [moved] = await tx`update growth_leads set lat = ${LAT + 2}, place_fixed_at = now() where denue_id = 'itest-place-1' returning address`;
      expect(moved.address).toBe("CALLE 2");
      await tx`select * from growth_upsert_leads(${tx.json(row("CALLE 3", LAT) as never)})`;
      const [kept] = await tx`select address, lat from growth_leads where denue_id = 'itest-place-1'`;
      expect(kept).toEqual({ address: "CALLE 2", lat: LAT + 2 });
    });
  });

  it("a business found on the street can be added with only its point", async () => {
    await inRollback(async (tx) => {
      const boss = await member(tx, "coordinador");
      const add = (extra: Record<string, unknown>) => tx`select growth_add_lead(${TLACO}, ${boss}, ${tx.json({ business_name: "ITest Puesto", giro: "cafeteria", municipio: "ITest Zona", ...extra } as never)}) as result`;
      expect((await add({ lat: LAT, lng: LNG }))[0].result.status).toBe("created");
      // Two of them are not «the same contact».
      expect((await add({ lat: LAT, lng: LNG }))[0].result.status).toBe("created");
      await expect(tx.savepoint((sp) => sp`select growth_add_lead(${TLACO}, ${boss}, ${sp.json({ business_name: "ITest Nada", giro: "cafeteria", municipio: "ITest Zona" })})`)).rejects.toThrow(/CONTACT_REQUIRED/);
    });
  });

  it("the rollback returns the messages they had and the migration applies again", async () => {
    await inRollback(async (tx) => {
      await tx.unsafe(ROLLBACK);
      const [old] = await tx`select body from growth_templates where workspace_id = ${TLACO} and channel = 'whatsapp' and giro is null and step = 'ultimo' and variant = 'A' and status = 'active'`;
      expect(old.body).toContain("{promo}");
      expect(await tx`select 1 from growth_templates where step like 'mandar%'`).toHaveLength(0);
      await tx.unsafe(MIGRATION);
      const [again] = await tx`select body, page from growth_templates where workspace_id = ${TLACO} and channel = 'whatsapp' and giro is null and step = 'ultimo' and variant = 'A' and status = 'active'`;
      expect(again).toMatchObject({ page: "visita" });
    });
  }, 60_000);
});
