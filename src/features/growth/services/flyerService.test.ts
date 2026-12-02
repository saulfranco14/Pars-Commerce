import { describe, expect, it } from "vitest";

import { createFakeSupabase } from "@/test/fakeSupabase";
import { startFromFlyer } from "@/features/growth/services/flyerService";
import { TLACO_WORKSPACE_ID } from "@/features/growth/constants/workspace";

import type { GrowthDb } from "@/features/growth/services/growthDb";

const MEMBER_ID = "ac0218a8-715d-45eb-b8a9-1e0cbb4a7f86";

function fakeDb(seed: Record<string, Array<Record<string, unknown>>> = {}) {
  const db = createFakeSupabase({
    growth_members: [{ workspace_id: TLACO_WORKSPACE_ID, user_id: MEMBER_ID, status: "active" }],
    growth_leads: [],
    growth_lead_links: [],
    growth_lead_events: [],
    ...seed,
  });
  return { db, growth: db as unknown as GrowthDb };
}

const valid = { businessName: "  Tacos  El Güero ", giro: "taqueria", phone: "55 4390 0064", code: "AC0218A8" };

describe("startFromFlyer", () => {
  it("crea el prospecto del volante a nombre de quien lo entregó y abre su página", async () => {
    const { db, growth } = fakeDb();
    const result = await startFromFlyer(growth, valid);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.path).toMatch(/^\/para\/tacos-el-guero-/);
    const [lead] = db.rowsOf("growth_leads");
    expect(lead).toMatchObject({
      workspace_id: TLACO_WORKSPACE_ID,
      business_name: "Tacos El Güero",
      giro: "taqueria",
      phone_e164: "+525543900064",
      source: "volante",
      source_detail: "ac0218a8",
      owner_user_id: MEMBER_ID,
    });
    expect(db.rowsOf("growth_lead_links")[0]).toMatchObject({ purpose: "para", channel: "volante" });
    expect(db.rowsOf("growth_lead_events")[0]).toMatchObject({ type: "flyer_scanned", actor: "prospect" });
  });

  it("sin código o con uno desconocido, igual abre su página sin dueño", async () => {
    const { db, growth } = fakeDb();
    const result = await startFromFlyer(growth, { ...valid, code: "ffffffff" });
    expect(result.ok).toBe(true);
    expect(db.rowsOf("growth_leads")[0].owner_user_id).toBeNull();
  });

  it("si el teléfono ya es de un prospecto, lo reusa y le pone dueño si no tenía", async () => {
    const { db, growth } = fakeDb({
      growth_leads: [{ id: "lead-1", workspace_id: TLACO_WORKSPACE_ID, owner_user_id: null, phone_e164: "+525543900064" }],
    });
    const result = await startFromFlyer(growth, valid);
    expect(result.ok).toBe(true);
    expect(db.rowsOf("growth_leads")).toHaveLength(1);
    expect(db.rowsOf("growth_leads")[0].owner_user_id).toBe(MEMBER_ID);
    expect(db.rowsOf("growth_lead_links")[0].lead_id).toBe("lead-1");
  });

  it("rechaza datos incompletos sin tocar la base", async () => {
    const { db, growth } = fakeDb();
    expect((await startFromFlyer(growth, { ...valid, businessName: "" })).ok).toBe(false);
    expect((await startFromFlyer(growth, { ...valid, giro: "nave-espacial" })).ok).toBe(false);
    expect((await startFromFlyer(growth, { ...valid, phone: "123" })).ok).toBe(false);
    expect(db.rowsOf("growth_leads")).toHaveLength(0);
  });
});
