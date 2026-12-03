import { GIRO_COPY } from "@/features/growth/constants/giroCopy";
import { VISIT_ABSENT_RETRY_DAYS, VISIT_CALLBACK_DAYS, VISIT_LINK_CHANNEL } from "@/features/growth/constants/visit";
import { internalError } from "@/features/growth/services/growthDb";
import { createLeadLink, leadLinkUrl } from "@/features/growth/services/leadLinkService";
import { canActOn, recordOutcome, updateLeadGiro, updateLeadPhone } from "@/features/growth/services/leadService";
import { mexicoDatePlus, mexicoMorningPlus } from "@/features/growth/helpers/callback";
import { normalizeMexicanPhone } from "@/lib/phone";

import type { GrowthDb } from "@/features/growth/services/growthDb";
import type { GrowthActor } from "@/features/growth/interfaces/member";
import type { LeadOutcome } from "@/features/growth/interfaces/lead";
import type { VisitFormValues, VisitResult, VisitShowResult } from "@/features/growth/interfaces/visit";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";

const NAME_MIN = 2;
const NAME_MAX = 80;
const NOT_FOUND = { ok: false, error: { code: "not_found", message: "El prospecto ya no existe." } } as const;

function invalid(message: string): ServiceResult<never> {
  return { ok: false, error: { code: "validation", message } };
}

/**
 * «Enseñar»: saves what the prospector confirmed in the business (name, giro, WhatsApp) and opens a page for
 * this visit, so the owner scans the prospector's screen and lands on their store already set up.
 */
export async function showVisitStore(db: GrowthDb, actor: GrowthActor, leadId: string, raw: unknown): Promise<ServiceResult<VisitShowResult>> {
  const input = (raw ?? {}) as Partial<VisitFormValues>;
  const name = typeof input.businessName === "string" ? input.businessName.trim().replace(/\s+/g, " ") : "";
  if (name.length < NAME_MIN || name.length > NAME_MAX) return invalid("Escribe el nombre del negocio.");
  const giro = typeof input.giro === "string" ? input.giro : "";
  if (!GIRO_COPY[giro]) return invalid("Elige qué vende.");
  const phone = typeof input.phone === "string" ? normalizeMexicanPhone(input.phone) : null;
  if (!phone) return invalid("Escribe los 10 dígitos de su WhatsApp.");
  if (!(await canActOn(db, actor, leadId))) return NOT_FOUND;

  const { data: lead, error } = await db.from("growth_leads").select("business_name, giro, phone_e164").eq("id", leadId).maybeSingle();
  if (error) return internalError(error.message);
  if (!lead) return NOT_FOUND;

  if (lead.phone_e164 !== phone) {
    const saved = await updateLeadPhone(db, actor, leadId, phone);
    if (!saved.ok) return saved;
  }
  if (lead.giro !== giro) {
    const saved = await updateLeadGiro(db, actor, leadId, giro);
    if (!saved.ok) return saved;
  }
  if (lead.business_name !== name) {
    const { error: nameError } = await db.from("growth_leads").update({ business_name: name, updated_at: new Date().toISOString() }).eq("id", leadId);
    if (nameError) return internalError(nameError.message);
  }

  const token = await createLeadLink(db, { leadId, purpose: "para", channel: VISIT_LINK_CHANNEL, businessName: name });
  await db.from("growth_lead_events").insert({ lead_id: leadId, type: "visit_shown", actor: "operator", actor_user_id: actor.userId, payload: { giro } });
  return { ok: true, data: { url: leadLinkUrl(token, "para", "tienda") } };
}

type NextStep = { step: "llamada" | "visita"; note: string };

const RESULT_OUTCOME: Record<VisitResult, { outcome: LeadOutcome; revisitDays: number | null; next: NextStep | null }> = {
  registered: { outcome: "visit_registered", revisitDays: null, next: null },
  thinking: { outcome: "visit_interested", revisitDays: VISIT_CALLBACK_DAYS, next: { step: "llamada", note: "Escaneó en la visita y lo va a pensar" } },
  flyer_left: { outcome: "visit_interested", revisitDays: VISIT_CALLBACK_DAYS, next: { step: "llamada", note: "Le dejaste el volante" } },
  absent: { outcome: "visit_absent", revisitDays: VISIT_ABSENT_RETRY_DAYS, next: { step: "visita", note: "No estaba el dueño" } },
  closed: { outcome: "visit_absent", revisitDays: VISIT_ABSENT_RETRY_DAYS, next: { step: "visita", note: "Estaba cerrado: ve a otra hora" } },
  not_interested: { outcome: "not_interested", revisitDays: null, next: null },
};

/** «¿Cómo te fue?»: one tap records the visit; thinking it over or a flyer left comes back as a call in 3 days. */
export async function recordVisitResult(db: GrowthDb, actor: GrowthActor, leadId: string, result: unknown): Promise<ServiceResult<{ leadId: string }>> {
  const mapped = typeof result === "string" ? RESULT_OUTCOME[result as VisitResult] : undefined;
  if (!mapped) return invalid("Elige cómo te fue.");
  if (!(await canActOn(db, actor, leadId))) return NOT_FOUND;
  const payload: Record<string, unknown> = { result, channel: "visita" };
  if (result === "not_interested") payload.reason = "rechazo";
  const saved = await recordOutcome(db, {
    leadId,
    outcome: mapped.outcome,
    actor: "operator",
    actorId: actor.userId,
    payload,
    revisitAt: mapped.revisitDays ? mexicoDatePlus(mapped.revisitDays) : null,
  });
  if (!saved.ok) return saved;
  // A call (or a second visit), never another WhatsApp: the stage stays, so the trigger keeps this date.
  if (mapped.next && mapped.revisitDays) {
    await db
      .from("growth_leads")
      .update({ next_step: mapped.next.step, next_step_at: mexicoMorningPlus(mapped.revisitDays), next_step_note: mapped.next.note })
      .eq("id", leadId);
  }
  return { ok: true, data: { leadId } };
}
