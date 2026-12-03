import { describe, expect, it } from "vitest";

import { nowTitle } from "@/features/growth/helpers/nowTitle";
import { pageJourney } from "@/features/growth/helpers/pageJourney";

import type { LeadEvent } from "@/features/growth/interfaces/lead";

function event(type: string, at: string, payload: Record<string, unknown> = {}, actor: LeadEvent["actor"] = "prospect"): LeadEvent {
  return { id: `${type}-${at}`, lead_id: "l", type, channel: null, actor, actor_user_id: null, template_id: null, payload, created_at: at };
}

describe("pageJourney", () => {
  it("cuenta qué hizo en cada página y cuál toca", () => {
    const rows = pageJourney(
      [
        event("whatsapp_sent", "2026-11-30T16:00:00Z", {}, "operator"),
        event("para_viewed", "2026-11-30T17:00:00Z"),
        event("para_viewed", "2026-11-30T18:00:00Z", { page: "anuncios" }),
        event("zone_opened", "2026-11-30T18:01:00Z"),
        event("ad_edited", "2026-11-30T18:02:00Z", { kind: "prod", field: "price" }),
        event("whatsapp_sent", "2026-12-01T18:02:00Z", { page: "guardar" }, "operator"),
      ],
      "tienda",
    );
    expect(rows.map((row) => row.status)).toEqual(["done", "now", "pending", "sent"]);
    expect(rows[0]).toMatchObject({ detail: "La abrió 2 veces, vio su zona y cambió el precio.", at: "2026-11-30T18:00:00Z" });
    expect(rows[3].detail).toBe("Se la mandaste y todavía no la abre.");
  });

  it("una cita que puso el equipo no cuenta como hecha en la página", () => {
    const at = "2026-12-04T23:00:00Z";
    expect(pageJourney([event("visit_scheduled", "2026-12-02T18:00:00Z", { at }, "operator")], null)[2].status).toBe("pending");
    expect(pageJourney([event("visit_scheduled", "2026-12-02T18:00:00Z", { at })], null)[2].detail).toContain("Agendó para el");
  });
});

describe("nowTitle", () => {
  it("dice el siguiente movimiento en una línea", () => {
    expect(nowTitle({ step: "si", reason: "", wait: false, page: "tienda" })).toBe("Contéstale y mándale su tienda");
    expect(nowTitle({ step: "ultimo", reason: "", wait: false, page: "visita" })).toBe("Ofrécele una visita");
  });

  it("calla cuando conviene esperar o el mensaje no lleva link", () => {
    expect(nowTitle({ step: "si", reason: "", wait: true, page: "tienda" })).toBeNull();
    expect(nowTitle({ step: "cita_recordatorio", reason: "", wait: false, page: null })).toBeNull();
  });
});
