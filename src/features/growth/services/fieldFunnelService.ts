import { flyerCode } from "@/features/growth/helpers/flyer";
import { FLYER_PATH } from "@/features/growth/constants/flyer";
import { memberNames } from "@/features/growth/services/memberService";

import type { GrowthDb } from "@/features/growth/services/growthDb";
import type { FieldFunnel, FieldFunnelMember } from "@/features/growth/interfaces/funnel";

const FIELD_EVENTS = ["visit_registered", "visit_interested", "visit_absent", "not_interested", "flyer_scanned", "claim_clicked", "registered"];
const VISIT_EVENTS = new Set(["visit_registered", "visit_interested", "visit_absent"]);
const FIELD_CHANNELS = ["volante", "visita"];

interface FieldEvent {
  lead_id: string;
  type: string;
  actor_user_id: string | null;
  payload: Record<string, unknown> | null;
}

/** «Volantes y visitas»: the same funnel as WhatsApp, for what happens on the street, and per person with their flyer code. */
export async function fieldFunnel(db: GrowthDb, workspaceId: string, from: Date, to: Date): Promise<FieldFunnel> {
  const [{ data: rawEvents }, { data: links }, { data: members }] = await Promise.all([
    db.from("growth_lead_events").select("lead_id, type, actor_user_id, payload").in("type", FIELD_EVENTS).gte("created_at", from.toISOString()).lte("created_at", to.toISOString()).limit(5000),
    db.from("growth_lead_links").select("lead_id, last_viewed_at").eq("purpose", "para").in("channel", FIELD_CHANNELS).gte("created_at", from.toISOString()).limit(5000),
    db.from("growth_members").select("user_id").eq("workspace_id", workspaceId).eq("status", "active"),
  ]);
  const events = (rawEvents ?? []) as FieldEvent[];
  const isVisit = (event: FieldEvent) => VISIT_EVENTS.has(event.type) || (event.type === "not_interested" && event.payload?.channel === "visita");

  // Leads that came from the street: scanned a flyer or got a visit; WhatsApp-only leads stay out.
  const fieldLeadIds = new Set([
    ...events.filter((event) => event.type === "flyer_scanned" || isVisit(event)).map((event) => event.lead_id),
    ...((links ?? []) as Array<{ lead_id: string }>).map((link) => link.lead_id),
  ]);
  let ownerOf = new Map<string, string | null>();
  if (fieldLeadIds.size) {
    const { data: leads } = await db.from("growth_leads").select("id, owner_user_id").eq("workspace_id", workspaceId).in("id", [...fieldLeadIds].slice(0, 1000));
    ownerOf = new Map(((leads ?? []) as Array<{ id: string; owner_user_id: string | null }>).map((lead) => [lead.id, lead.owner_user_id]));
  }
  const inWorkspace = (leadId: string) => ownerOf.has(leadId);
  const distinct = (filter: (event: FieldEvent) => boolean) => new Set(events.filter((event) => inWorkspace(event.lead_id) && filter(event)).map((event) => event.lead_id));

  const visited = distinct(isVisit);
  const flyersLeft = distinct((event) => event.type === "visit_interested" && event.payload?.result === "flyer_left");
  const scanned = distinct((event) => event.type === "flyer_scanned");
  const claimed = distinct((event) => event.type === "claim_clicked");
  const registered = distinct((event) => event.type === "registered");
  const opened = new Set(((links ?? []) as Array<{ lead_id: string; last_viewed_at: string | null }>).filter((link) => link.last_viewed_at && inWorkspace(link.lead_id)).map((link) => link.lead_id));

  const ids = ((members ?? []) as Array<{ user_id: string }>).map((member) => member.user_id);
  const names = await memberNames(db, workspaceId, ids);
  const byMember: FieldFunnelMember[] = ids.map((userId) => ({
    user_id: userId,
    name: names[userId] ?? "Alguien del equipo",
    flyer_link: `tlaco.app${FLYER_PATH}?v=${flyerCode(userId)}`,
    visits: [...visited].filter((leadId) => events.some((event) => event.lead_id === leadId && event.actor_user_id === userId && isVisit(event))).length,
    scans: events.filter((event) => event.type === "flyer_scanned" && event.actor_user_id === userId && inWorkspace(event.lead_id)).length,
    registered: [...registered].filter((leadId) => ownerOf.get(leadId) === userId).length,
  }));

  return {
    visits: visited.size,
    flyers_left: flyersLeft.size,
    scanned: scanned.size,
    opened: opened.size,
    claimed: [...claimed].filter((leadId) => fieldLeadIds.has(leadId)).length,
    registered: [...registered].filter((leadId) => fieldLeadIds.has(leadId)).length,
    by_member: byMember,
  };
}
