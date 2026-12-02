import { mexicoDayStart } from "@/features/growth/helpers/leadPipeline";
import { BOARD_COLUMNS, BOARD_COLUMN_LIMIT, BOARD_REGISTERED_DAYS, DUE_LIMIT } from "@/features/growth/constants/leadPipeline";
import { internalError, rpcError } from "@/features/growth/services/growthDb";
import { fieldDay } from "@/features/growth/services/fieldDayService";
import { memberNames } from "@/features/growth/services/memberService";
import { ACTIVATION_STAGES } from "@/features/growth/constants/activation";
import { LEAD_COLUMNS, applyLeadSearch, withOwnerNames } from "@/features/growth/services/leadService";

import type { GrowthDb } from "@/features/growth/services/growthDb";
import type { BoardColumn, BoardColumnKey, BoardZone, FollowUpInput, GrowthLead, LeadBoard, MyDay, PipelineCounts } from "@/features/growth/interfaces/lead";
import type { GrowthActor } from "@/features/growth/interfaces/member";
import type { ActivationColumn, ActivationLead } from "@/features/growth/interfaces/activation";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";

/** Every operator move (cita, recordatorio, pausa, nota) goes through growth_follow_up, which checks the pipeline and the owner. */
export async function followUp(db: GrowthDb, actor: GrowthActor, leadId: string, input: FollowUpInput): Promise<ServiceResult<GrowthLead>> {
  const { data, error } = await db.rpc("growth_follow_up", {
    p_lead_id: leadId,
    p_action: input.action,
    p_at: input.at ?? null,
    p_note: input.note ?? null,
    p_actor_id: actor.userId,
  });
  if (error) return rpcError(error.message);
  return { ok: true, data: data as GrowthLead };
}

/** No cron: opening Prospectos moves Tlaco prospects who waited 7 days without answering to «Sin respuesta». */
async function expireWaiting(db: GrowthDb, actor: GrowthActor): Promise<void> {
  const { error } = await db.rpc("growth_expire_waiting", { p_workspace_id: actor.workspaceId });
  if (error) console.error("[growth] expire waiting", error.message);
}

/** Prospectors only see their own board; coordinators see everyone's or one person's. */
function boardOwner(actor: GrowthActor, zone: BoardZone): string | null {
  if (actor.role === "prospector" || zone.owner === "me") return actor.userId;
  return zone.owner && zone.owner !== "all" ? zone.owner : null;
}

export async function pipelineCounts(db: GrowthDb, actor: GrowthActor, zone: BoardZone): Promise<ServiceResult<PipelineCounts>> {
  const { data, error } = await db.rpc("growth_pipeline_counts", {
    p_municipio: zone.municipio ?? null,
    p_giro: zone.giro ?? null,
    p_workspace_id: actor.workspaceId,
    p_owner_id: boardOwner(actor, zone),
  });
  if (error) return internalError(error.message);
  return { ok: true, data: data as PipelineCounts };
}

async function boardColumn(db: GrowthDb, actor: GrowthActor, key: BoardColumnKey, zone: BoardZone, total: number): Promise<BoardColumn> {
  let query = db.from("growth_leads").select(LEAD_COLUMNS).eq("workspace_id", actor.workspaceId).eq("stage", key);
  const owner = boardOwner(actor, zone);
  if (owner) query = query.eq("owner_user_id", owner);
  if (zone.municipio) query = query.eq("municipio", zone.municipio);
  if (zone.giro) query = query.eq("giro", zone.giro);
  query = applyLeadSearch(query, zone.q);
  query = key === "registrado"
    ? query.gt("last_activity_at", new Date(Date.now() - BOARD_REGISTERED_DAYS * 86_400_000).toISOString()).order("last_activity_at", { ascending: false })
    : query.order("next_step_at", { nullsFirst: false }).order("last_activity_at", { ascending: false });
  const { data } = await query.limit(BOARD_COLUMN_LIMIT);
  const leads = (data ?? []) as GrowthLead[];
  // The stage counts know nothing of the search, so a searched column counts what it found.
  return { key, total: zone.q ? leads.length : total, leads: await withOwnerNames(db, actor.workspaceId, leads) };
}

// Same predicate as growth_pipeline_counts' due_today, so «Para hoy» and its count agree.
async function dueLeads(db: GrowthDb, actor: GrowthActor, zone: BoardZone): Promise<GrowthLead[]> {
  const tomorrow = new Date(mexicoDayStart().getTime() + 86_400_000);
  let query = db.from("growth_leads").select(LEAD_COLUMNS).eq("workspace_id", actor.workspaceId).lt("next_step_at", tomorrow.toISOString());
  const owner = boardOwner(actor, zone);
  if (owner) query = query.eq("owner_user_id", owner);
  if (zone.municipio) query = query.eq("municipio", zone.municipio);
  if (zone.giro) query = query.eq("giro", zone.giro);
  query = applyLeadSearch(query, zone.q);
  const { data } = await query.order("next_step_at").limit(DUE_LIMIT);
  return withOwnerNames(db, actor.workspaceId, (data ?? []) as GrowthLead[]);
}

/** One column per follow-up stage, most urgent first, plus everything due today. */
export async function loadBoard(db: GrowthDb, actor: GrowthActor, zone: BoardZone): Promise<ServiceResult<LeadBoard>> {
  await expireWaiting(db, actor);
  const counts = await pipelineCounts(db, actor, zone);
  if (!counts.ok) return counts;
  const [columns, due] = await Promise.all([
    Promise.all(BOARD_COLUMNS.map((key) => boardColumn(db, actor, key, zone, counts.data[key]))),
    dueLeads(db, actor, zone),
  ]);
  return { ok: true, data: { columns, counts: counts.data, due } };
}

/** What this member should do today, over their own prospects. */
export async function myDay(db: GrowthDb, actor: GrowthActor): Promise<ServiceResult<MyDay>> {
  await expireWaiting(db, actor);
  const [{ data, error }, field] = await Promise.all([
    db.rpc("growth_my_day", { p_workspace_id: actor.workspaceId, p_actor_id: actor.userId }),
    fieldDay(db, actor),
  ]);
  if (error) return rpcError(error.message);
  return { ok: true, data: { ...(data as MyDay), field } };
}

/** Registered prospects by how far their business got, so the team follows them until they sell. */
export async function activationBoard(db: GrowthDb, actor: GrowthActor, owner?: string): Promise<ServiceResult<ActivationColumn[]>> {
  const { data, error } = await db.rpc("growth_activation_board", { p_workspace_id: actor.workspaceId, p_actor_id: actor.userId, p_owner: owner ?? null });
  if (error) return rpcError(error.message);
  const rows = (data ?? []) as ActivationLead[];
  const names = await memberNames(db, actor.workspaceId, rows.map((row) => row.owner_user_id ?? ""));
  const named = rows.map((row) => ({ ...row, owner_name: row.owner_user_id ? names[row.owner_user_id] ?? null : null }));
  return { ok: true, data: ACTIVATION_STAGES.map(({ stage }) => ({ stage, leads: named.filter((row) => row.activation === stage) })) };
}
