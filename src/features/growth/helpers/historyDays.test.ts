import { describe, expect, it } from "vitest";

import { conversationItems } from "@/features/growth/helpers/conversation";
import { historyDays } from "@/features/growth/helpers/historyDays";

import type { LeadEvent } from "@/features/growth/interfaces/lead";

const event = (type: string, created_at: string, payload: Record<string, unknown> = {}): LeadEvent =>
  ({ id: `${type}-${created_at}`, lead_id: "lead", type, channel: null, actor: "prospect", actor_user_id: null, template_id: null, payload, created_at });

describe("historyDays", () => {
  it("collapses a day of page visits into one entry and keeps messages apart", () => {
    const days = historyDays(conversationItems([
      event("whatsapp_sent", "2026-11-30T19:30:00Z", { body: "Hola" }),
      event("para_viewed", "2026-11-30T19:36:00Z"),
      event("ads_downloaded", "2026-11-30T19:40:00Z"),
      event("para_left", "2026-11-30T19:40:30Z", { seconds: 285, sections: ["anuncios", "zona"] }),
      event("para_viewed", "2026-11-30T19:52:00Z"),
      event("para_left", "2026-11-30T19:52:32Z", { seconds: 32 }),
      event("para_viewed", "2026-12-01T08:32:00Z"),
      event("para_left", "2026-12-01T08:32:10Z", { seconds: 10, sections: ["anuncios"] }),
    ]));
    expect(days.map((day) => day.label)).toEqual(["Martes 1 de diciembre", "Lunes 30 de noviembre"]);
    const [page, message] = days[1].entries;
    expect(page).toMatchObject({ kind: "page", visits: 2, seconds: 317, downloads: 1 });
    expect(page.kind === "page" && page.lines.map((line) => line.downloaded)).toEqual([false, true]);
    expect(message).toMatchObject({ kind: "item" });
    expect(days[0].entries[0]).toMatchObject({ kind: "page", visits: 1, seconds: 10 });
  });
});
