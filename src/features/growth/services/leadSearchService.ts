import { searchWords } from "@/features/growth/helpers/leadSearch";
import { rpcError } from "@/features/growth/services/growthDb";

import type { GrowthDb } from "@/features/growth/services/growthDb";
import type { LeadSearchHit, LeadSearchQuery, LeadSearchResult } from "@/features/growth/interfaces/leadSearch";
import type { GrowthActor } from "@/features/growth/interfaces/member";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";

const SEARCH_LIMIT = 20;
/** Without text: what is within a short walk. */
const NEARBY_METERS = 600;
const NEARBY_LIMIT = 6;
const EMPTY: LeadSearchResult = { hits: [], total: 0, contacted: 0 };

type SearchRow = LeadSearchHit & { total?: number; contacted?: number };

/** The counts come repeated on every row. */
function toHit(row: SearchRow): LeadSearchHit {
  const hit = { ...row };
  delete hit.total;
  delete hit.contacted;
  return hit;
}

/**
 * Name, street, colonia, municipio, reference and phone at once, nearest first. Who sees what is decided in SQL
 * (growth_search_leads), like the rest of prospecting.
 */
export async function searchLeads(db: GrowthDb, actor: GrowthActor, query: LeadSearchQuery): Promise<ServiceResult<LeadSearchResult>> {
  const words = searchWords(query.q);
  const typed = words.join("").length >= 2;
  if (!typed && (!query.point || query.q.trim())) return { ok: true, data: EMPTY };

  const { data, error } = await db.rpc("growth_search_leads", {
    p_workspace_id: actor.workspaceId,
    p_actor_id: actor.userId,
    p_words: typed ? words : null,
    p_lat: query.point?.lat ?? null,
    p_lng: query.point?.lng ?? null,
    p_radius_m: typed ? null : NEARBY_METERS,
    p_contacted: query.contacted,
    p_limit: typed ? SEARCH_LIMIT : NEARBY_LIMIT,
  });
  if (error) return rpcError(error.message);
  const rows = (data ?? []) as SearchRow[];
  return { ok: true, data: { hits: rows.map(toHit), total: Number(rows[0]?.total ?? 0), contacted: Number(rows[0]?.contacted ?? 0) } };
}
