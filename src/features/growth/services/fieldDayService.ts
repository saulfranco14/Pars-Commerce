import { mexicoMidnightIso } from "@/features/growth/services/whatsappPaceService";

import type { GrowthDb } from "@/features/growth/services/growthDb";
import type { GrowthActor } from "@/features/growth/interfaces/member";
import type { FieldDay } from "@/features/growth/interfaces/lead";

const VISIT_TYPES = ["visit_registered", "visit_interested", "visit_absent", "not_interested"];
const FIELD_CHANNELS = ["volante", "visita"];

/** «Volantes y visitas de hoy»: businesses visited, flyers scanned and who registered from either. */
export async function fieldDay(db: GrowthDb, actor: GrowthActor, now: Date = new Date()): Promise<FieldDay> {
  const since = mexicoMidnightIso(now);
  const [{ data: visits }, { count: scans }, { data: registered }] = await Promise.all([
    db.from("growth_lead_events").select("lead_id, type, payload").eq("actor_user_id", actor.userId).in("type", VISIT_TYPES).gte("created_at", since).limit(500),
    db.from("growth_lead_events").select("id", { count: "exact", head: true }).eq("type", "flyer_scanned").eq("actor_user_id", actor.userId).gte("created_at", since),
    db.from("growth_lead_events").select("lead_id").eq("type", "registered").in("channel", FIELD_CHANNELS).gte("created_at", since).limit(200),
  ]);
  const visited = new Set(
    ((visits ?? []) as Array<{ lead_id: string; type: string; payload: Record<string, unknown> | null }>)
      .filter((event) => event.type !== "not_interested" || event.payload?.channel === "visita")
      .map((event) => event.lead_id),
  );
  const registeredIds = [...new Set(((registered ?? []) as Array<{ lead_id: string }>).map((event) => event.lead_id))];
  let registrations = 0;
  if (registeredIds.length) {
    const { count } = await db.from("growth_leads").select("id", { count: "exact", head: true }).in("id", registeredIds).eq("owner_user_id", actor.userId);
    registrations = count ?? 0;
  }
  return { visits: visited.size, scans: scans ?? 0, registrations };
}
