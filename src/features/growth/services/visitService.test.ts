import { describe, expect, it } from "vitest";

import { createFakeSupabase } from "@/test/fakeSupabase";
import { recordVisitResult, showVisitStore } from "@/features/growth/services/visitService";
import { mexicoDatePlus, mexicoMorningPlus } from "@/features/growth/helpers/callback";
import { TLACO_WORKSPACE_ID } from "@/features/growth/constants/workspace";

import type { GrowthDb } from "@/features/growth/services/growthDb";
import type { GrowthActor } from "@/features/growth/interfaces/member";

const ACTOR: GrowthActor = {
  workspaceId: TLACO_WORKSPACE_ID,
  workspaceName: "Tlaco",
  tenantId: null,
  userId: "ac0218a8-715d-45eb-b8a9-1e0cbb4a7f86",
  role: "prospector",
  displayName: "Saúl",
  signature: null,
  whatsappE164: null,
  zones: [],
  dailyGoal: 20,
};

function fakeDb(canAct = true) {
  const db = createFakeSupabase({
    growth_leads: [{ id: "lead-1", workspace_id: TLACO_WORKSPACE_ID, business_name: "TACOS EL GUERO", giro: "taqueria", phone_e164: "+525543900064" }],
    growth_lead_links: [],
    growth_lead_events: [],
  });
  const growth = Object.assign(db, {
    rpc: async (name: string) => ({ data: name === "growth_can_act_on" ? canAct : null, error: null }),
  }) as unknown as GrowthDb;
  return { db, growth };
}

const values = { businessName: "Tacos El Güero", giro: "taqueria", phone: "55 4390 0064" };

describe("showVisitStore", () => {
  it("guarda el nombre que confirmó y abre su página de la visita", async () => {
    const { db, growth } = fakeDb();
    const result = await showVisitStore(growth, ACTOR, "lead-1", values);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.url).toMatch(/\/para\/tacos-el-guero-/);
    expect(db.rowsOf("growth_leads")[0].business_name).toBe("Tacos El Güero");
    expect(db.rowsOf("growth_lead_links")[0]).toMatchObject({ lead_id: "lead-1", purpose: "para", channel: "visita" });
    expect(db.rowsOf("growth_lead_events")[0]).toMatchObject({ type: "visit_shown", actor: "operator", actor_user_id: ACTOR.userId });
  });

  it("pide el WhatsApp completo", async () => {
    const { growth } = fakeDb();
    const result = await showVisitStore(growth, ACTOR, "lead-1", { ...values, phone: "55 43" });
    expect(result).toMatchObject({ ok: false, error: { code: "validation" } });
  });

  it("no deja tocar un prospecto ajeno", async () => {
    const { db, growth } = fakeDb(false);
    const result = await showVisitStore(growth, ACTOR, "lead-1", values);
    expect(result).toMatchObject({ ok: false, error: { code: "not_found" } });
    expect(db.rowsOf("growth_lead_links")).toHaveLength(0);
  });
});

describe("recordVisitResult", () => {
  it("rechaza un resultado que no está en la lista", async () => {
    const { growth } = fakeDb();
    expect(await recordVisitResult(growth, ACTOR, "lead-1", "otro")).toMatchObject({ ok: false, error: { code: "validation" } });
  });
});

describe("mexicoDatePlus", () => {
  it("cuenta los días en hora de la Ciudad de México", () => {
    expect(mexicoDatePlus(3, new Date("2026-12-03T04:00:00Z"))).toBe("2026-12-05");
    expect(mexicoMorningPlus(3, new Date("2026-12-03T04:00:00Z"))).toBe("2026-12-05T16:00:00.000Z");
  });
});
