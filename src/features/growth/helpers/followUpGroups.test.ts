import { describe, expect, it } from "vitest";

import { groupDueLeads } from "@/features/growth/helpers/followUpList";

import type { GrowthLead } from "@/features/growth/interfaces/lead";

const lead = (id: string, patch: Partial<GrowthLead>): GrowthLead => ({ id, stage: "contactado", next_step: null, visit_status: "pendiente", last_activity_at: null, ...patch }) as GrowthLead;

describe("groupDueLeads", () => {
  it("puts each prospect where its one move is", () => {
    const groups = groupDueLeads([
      lead("replied", { stage: "conversando" }),
      lead("opened-old", { stage: "caliente", last_activity_at: "2026-12-01T10:00:00Z" }),
      lead("opened-new", { stage: "caliente", last_activity_at: "2026-12-02T10:00:00Z" }),
      lead("flyer", { stage: "caliente", next_step: "llamada" }),
      lead("thinking", { stage: "conversando", visit_status: "interesado" }),
      lead("visit", { stage: "cita" }),
      lead("other", { stage: "contactado" }),
    ]);
    expect(groups.replied.map((item) => item.id)).toEqual(["replied"]);
    expect(groups.opened.map((item) => item.id)).toEqual(["opened-new", "opened-old"]);
    expect(groups.field.map((item) => item.id)).toEqual(["flyer", "thinking"]);
    expect(groups.visits.map((item) => item.id)).toEqual(["visit"]);
    expect(groups.rest.map((item) => item.id)).toEqual(["other"]);
  });
});
