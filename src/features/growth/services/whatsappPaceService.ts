import { internalError } from "@/features/growth/services/growthDb";
import { pauseEnd, whatsappPace } from "@/features/growth/helpers/whatsappPace";
import { WHATSAPP_PAUSE_OPTIONS } from "@/features/growth/constants/whatsappPace";

import type { GrowthDb } from "@/features/growth/services/growthDb";
import type { GrowthActor } from "@/features/growth/interfaces/member";
import type { WhatsappPace, WhatsappPaceInput, WhatsappPauseChoice, WhatsappPauseState } from "@/features/growth/interfaces/whatsappPace";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";

const HOUR_MS = 3_600_000;
const PAUSE_CHOICES = new Set<string>(WHATSAPP_PAUSE_OPTIONS.map((option) => option.value));

// Mexico City has no DST since 2022, so its midnight is always 06:00 UTC.
export function mexicoMidnightIso(now: Date): string {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(now);
  return new Date(`${day}T00:00:00-06:00`).toISOString();
}

/** Today's WhatsApps by this person and the ones in the last hour, plus their pause. */
export async function loadWhatsappPaceInput(db: GrowthDb, actor: GrowthActor, now: Date = new Date()): Promise<WhatsappPaceInput> {
  const midnight = mexicoMidnightIso(now);
  const hourAgo = new Date(now.getTime() - HOUR_MS).toISOString();
  const since = midnight < hourAgo ? midnight : hourAgo;
  const [{ data: events }, { data: member }] = await Promise.all([
    db
      .from("growth_lead_events")
      .select("created_at")
      .eq("type", "whatsapp_sent")
      .eq("actor_user_id", actor.userId)
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(500),
    db.from("growth_members").select("whatsapp_paused_until, whatsapp_paused_at").eq("workspace_id", actor.workspaceId).eq("user_id", actor.userId).maybeSingle(),
  ]);
  const sends = ((events ?? []) as Array<{ created_at: string }>).map((event) => event.created_at);
  return {
    dailyGoal: actor.dailyGoal,
    pausedUntil: (member?.whatsapp_paused_until as string | null | undefined) ?? null,
    pausedAt: (member?.whatsapp_paused_at as string | null | undefined) ?? null,
    sentToday: sends.filter((at) => new Date(at).getTime() >= new Date(midnight).getTime()).length,
    recent: sends.filter((at) => new Date(at).getTime() > new Date(hourAgo).getTime()),
  };
}

/** Null when this person may set more WhatsApps aside; otherwise the pace that stops them. */
export async function whatsappBlock(db: GrowthDb, actor: GrowthActor): Promise<WhatsappPace | null> {
  const pace = whatsappPace(await loadWhatsappPaceInput(db, actor));
  return pace.blocked ? pace : null;
}

/** «Pausar WhatsApp» for a while, or `null` to send again now. Each person pauses only their own. */
export async function setWhatsappPause(db: GrowthDb, actor: GrowthActor, choice: WhatsappPauseChoice | null): Promise<ServiceResult<WhatsappPauseState>> {
  if (choice !== null && !PAUSE_CHOICES.has(choice)) return { ok: false, error: { code: "validation", message: "Elige cuánto tiempo pausar." } };
  const now = new Date();
  const fields = choice
    ? { whatsapp_paused_until: pauseEnd(choice, now).toISOString(), whatsapp_paused_at: now.toISOString() }
    : { whatsapp_paused_until: now.toISOString() };
  const { data, error } = await db
    .from("growth_members")
    .update(fields)
    .eq("workspace_id", actor.workspaceId)
    .eq("user_id", actor.userId)
    .select("whatsapp_paused_until")
    .maybeSingle();
  if (error) return internalError(error.message);
  if (!data) return { ok: false, error: { code: "not_found", message: "Agrégate al equipo de prospección para pausar tu WhatsApp." } };
  return { ok: true, data: { pausedUntil: choice ? (data.whatsapp_paused_until as string) : null } };
}
