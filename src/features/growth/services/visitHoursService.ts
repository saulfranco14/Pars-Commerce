import { GROWTH_MUNICIPIOS } from "@/features/growth/constants/growthRoles";
import { parseVisitHours, visitHoursOrDefault } from "@/features/growth/helpers/visitSlots";
import { internalError } from "@/features/growth/services/growthDb";
import { getSettings } from "@/features/growth/services/settingsService";

import type { GrowthDb } from "@/features/growth/services/growthDb";
import type { GrowthActor } from "@/features/growth/interfaces/member";
import type { VisitHours, VisitHoursInput, VisitHoursSettings } from "@/features/growth/interfaces/visitHours";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";

export async function memberVisitHours(db: GrowthDb, workspaceId: string, userId: string | null): Promise<VisitHours> {
  if (!userId) return visitHoursOrDefault(null);
  const { data } = await db.from("growth_members").select("visit_hours").eq("workspace_id", workspaceId).eq("user_id", userId).maybeSingle();
  return visitHoursOrDefault(data?.visit_hours);
}

/** Who goes when nobody works the prospect yet: the team's first active coordinator. */
export async function defaultVisitHost(db: GrowthDb, workspaceId: string): Promise<string | null> {
  const { data } = await db
    .from("growth_members")
    .select("user_id")
    .eq("workspace_id", workspaceId)
    .eq("role", "coordinador")
    .eq("status", "active")
    .order("invited_at")
    .limit(1)
    .maybeSingle();
  return (data?.user_id as string | undefined) ?? null;
}

export async function loadVisitHours(db: GrowthDb, actor: GrowthActor): Promise<ServiceResult<VisitHoursSettings>> {
  const [hours, settings] = await Promise.all([memberVisitHours(db, actor.workspaceId, actor.userId), getSettings(db, actor.workspaceId)]);
  return { ok: true, data: { hours, municipios: settings.visit_municipios, canEditMunicipios: actor.role === "coordinador" } };
}

export async function saveVisitHours(db: GrowthDb, actor: GrowthActor, input: VisitHoursInput): Promise<ServiceResult<VisitHoursSettings>> {
  const hours = parseVisitHours(input.hours);
  if (!hours) return { ok: false, error: { code: "validation", message: "Revisa las horas: cada horario termina después de empezar y no se enciman." } };
  const { data: member, error } = await db
    .from("growth_members")
    .update({ visit_hours: hours })
    .eq("workspace_id", actor.workspaceId)
    .eq("user_id", actor.userId)
    .select("user_id")
    .maybeSingle();
  if (error) return internalError(error.message);
  if (!member) {
    // A platform admin coordinates without a member row; saving its hours creates it.
    const { error: insertError } = await db.from("growth_members").insert({
      workspace_id: actor.workspaceId,
      user_id: actor.userId,
      role: actor.role,
      status: "active",
      display_name: actor.displayName,
      joined_at: new Date().toISOString(),
      visit_hours: hours,
    });
    if (insertError) return internalError(insertError.message);
  }

  if (actor.role === "coordinador" && Array.isArray(input.municipios)) {
    const municipios = GROWTH_MUNICIPIOS.filter((municipio) => (input.municipios as unknown[]).includes(municipio));
    const { error: settingsError } = await db.from("growth_settings").update({ visit_municipios: municipios, updated_at: new Date().toISOString() }).eq("workspace_id", actor.workspaceId);
    if (settingsError) return internalError(settingsError.message);
  }
  return loadVisitHours(db, actor);
}
