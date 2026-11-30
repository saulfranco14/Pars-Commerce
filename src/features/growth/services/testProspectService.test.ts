import { describe, expect, it } from "vitest";

import { createFakeSupabase } from "@/test/fakeSupabase";
import { openTestProspect } from "@/features/growth/services/testProspectService";
import {
  TEST_WORKSPACE_ID,
  TLACO_WORKSPACE_ID,
} from "@/features/growth/constants/workspace";

import type { GrowthDb } from "@/features/growth/services/growthDb";
import type { GrowthActor } from "@/features/growth/interfaces/member";

const coordinator = {
  workspaceId: TLACO_WORKSPACE_ID,
  tenantId: null,
  userId: "u1",
  role: "coordinador",
} as GrowthActor;

function fakeDb(seed: Record<string, Array<Record<string, unknown>>> = {}) {
  const db = createFakeSupabase({
    growth_workspaces: [],
    growth_leads: [],
    growth_lead_links: [],
    ...seed,
  });
  return { db, growth: db as unknown as GrowthDb };
}

describe("openTestProspect", () => {
  it("abre un negocio de prueba en el espacio Pruebas, nunca en el de Tlaco", async () => {
    const { db, growth } = fakeDb();
    const result = await openTestProspect(growth, coordinator, "taqueria");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.businessName).toBe("Taquería La Esquina");
    expect(result.data.url).toMatch(/\/para\/taqueria-la-esquina-/);
    const [lead] = db.rowsOf("growth_leads");
    expect(lead).toMatchObject({
      workspace_id: TEST_WORKSPACE_ID,
      giro: "taqueria",
      source: "prueba",
    });
    expect(lead.owner_user_id).toBeUndefined();
    expect(db.rowsOf("growth_lead_links")).toHaveLength(1);
  });

  it("empieza de cero: borra la prueba anterior del mismo giro", async () => {
    const { db, growth } = fakeDb({
      growth_leads: [
        {
          id: "old",
          workspace_id: TEST_WORKSPACE_ID,
          giro: "taqueria",
          business_name: "Taquería La Esquina",
        },
        {
          id: "real",
          workspace_id: TLACO_WORKSPACE_ID,
          giro: "taqueria",
          business_name: "Taquería Lupita",
        },
      ],
    });
    await openTestProspect(growth, coordinator, "taqueria");
    const ids = db.rowsOf("growth_leads").map((lead) => lead.id);
    expect(ids).not.toContain("old");
    expect(ids).toContain("real");
  });

  it("rechaza un giro que no existe y a quien no está en el motor de Tlaco", async () => {
    const { growth } = fakeDb();
    const invalid = await openTestProspect(
      growth,
      coordinator,
      "nave-espacial",
    );
    expect(invalid.ok ? null : invalid.error.code).toBe("validation");
    const business = await openTestProspect(
      growth,
      { ...coordinator, workspaceId: "otro", tenantId: "t1" },
      "taqueria",
    );
    expect(business.ok ? null : business.error.code).toBe("forbidden");
  });
});
