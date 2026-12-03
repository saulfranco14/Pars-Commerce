import { TEST_WORKSPACE_ID, TLACO_WORKSPACE_ID } from "@/features/growth/constants/workspace";
import { openedPages, sentPages, suggestPage, templatePage } from "@/features/growth/helpers/paraPages";
import { activeTemplatePool } from "@/features/growth/services/templateService";
import { getSettings } from "@/features/growth/services/settingsService";

import type { GrowthDb } from "@/features/growth/services/growthDb";
import type { LeadEvent } from "@/features/growth/interfaces/lead";
import type { ParaPage } from "@/features/growth/interfaces/paraPages";
import type { WhatsappStep } from "@/features/growth/interfaces/whatsapp";

const PAGE_EVENTS = ["para_viewed", "para_page", "whatsapp_sent", "whatsapp_replied"];

export interface LeadPageFacts {
  opened: Set<ParaPage>;
  sent: Set<ParaPage>;
  /** Whether the team visits this municipio. */
  visits: boolean;
  lastReply: string | null;
}

/** A business prospecting with Tlaco has one page, its offer; only Tlaco's own prospects get the four. */
export function usesPages(workspaceId: string): boolean {
  return workspaceId === TLACO_WORKSPACE_ID || workspaceId === TEST_WORKSPACE_ID;
}

export async function visitsMunicipio(db: GrowthDb, municipio: string): Promise<boolean> {
  return (await getSettings(db, TLACO_WORKSPACE_ID)).visit_municipios.includes(municipio);
}

export async function leadPageFacts(db: GrowthDb, lead: { id: string; municipio: string }): Promise<LeadPageFacts> {
  const [{ data }, visits] = await Promise.all([
    db.from("growth_lead_events").select("type, payload").eq("lead_id", lead.id).in("type", PAGE_EVENTS).order("created_at", { ascending: false }).limit(200),
    visitsMunicipio(db, lead.municipio),
  ]);
  const events = (data ?? []) as Array<Pick<LeadEvent, "type" | "payload">>;
  const reply = events.find((event) => event.type === "whatsapp_replied" && typeof event.payload.text === "string");
  return { opened: openedPages(events), sent: sentPages(events), visits, lastReply: reply ? String(reply.payload.text) : null };
}

/** «Toca ahora»: the page the next message of this step would open. */
export async function suggestedLeadPage(
  db: GrowthDb,
  lead: { id: string; municipio: string; giro: string },
  step: WhatsappStep | null,
  workspaceId: string,
): Promise<ParaPage | null> {
  if (!step || !usesPages(workspaceId)) return null;
  const [pool, facts] = await Promise.all([activeTemplatePool(db, { channel: "whatsapp", step, giro: lead.giro, workspaceId }), leadPageFacts(db, lead)]);
  const preferred = pool[0] ? templatePage(pool[0]) : null;
  return preferred ? suggestPage(preferred, facts.opened, facts.visits) : null;
}
