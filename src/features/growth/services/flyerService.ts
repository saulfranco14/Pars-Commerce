import { TLACO_WORKSPACE_ID } from "@/features/growth/constants/workspace";
import { FLYER_CALLBACK_DAYS, FLYER_LEAD_SOURCE, FLYER_UNKNOWN_MUNICIPIO } from "@/features/growth/constants/flyer";
import { GIRO_COPY, giroCopy } from "@/features/growth/constants/giroCopy";
import { PARA_PAGE_PATH } from "@/features/growth/constants/paraPages";
import { flyerCode, parseFlyerCode } from "@/features/growth/helpers/flyer";
import { createLeadLink } from "@/features/growth/services/leadLinkService";
import { isGrowthEnabled } from "@/features/growth/services/growthDb";
import { leadAlertTarget, notifyOperators } from "@/features/growth/services/operatorService";
import { escapeHtml } from "@/features/growth/services/telegramApi";
import { mexicoMorningPlus } from "@/features/growth/helpers/callback";
import { normalizeMexicanPhone } from "@/lib/phone";

import type { GrowthDb } from "@/features/growth/services/growthDb";
import type { FlyerStartInput, FlyerStartResult } from "@/features/growth/interfaces/flyer";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";

const NAME_MIN = 2;
const NAME_MAX = 80;

function invalid(message: string): ServiceResult<never> {
  return { ok: false, error: { code: "validation", message } };
}

function parseInput(raw: unknown): ServiceResult<{ name: string; giro: string; phone: string; code: string | null }> {
  const input = (raw ?? {}) as Partial<FlyerStartInput>;
  const name = typeof input.businessName === "string" ? input.businessName.trim().replace(/\s+/g, " ") : "";
  if (name.length < NAME_MIN || name.length > NAME_MAX) return invalid("Escriba el nombre de su negocio.");
  const giro = typeof input.giro === "string" ? input.giro : "";
  if (!GIRO_COPY[giro]) return invalid("Elija qué vende.");
  const phone = typeof input.phone === "string" ? normalizeMexicanPhone(input.phone) : null;
  if (!phone) return invalid("Escriba los 10 dígitos de su WhatsApp.");
  return { ok: true, data: { name, giro, phone, code: parseFlyerCode(input.code) } };
}

/** The active team member whose flyer this was; an unknown or old code still works, it just credits nobody. */
async function flyerOwner(db: GrowthDb, code: string | null): Promise<string | null> {
  if (!code) return null;
  const { data } = await db.from("growth_members").select("user_id").eq("workspace_id", TLACO_WORKSPACE_ID).eq("status", "active");
  const member = ((data ?? []) as Array<{ user_id: string }>).find((row) => flyerCode(row.user_id) === code);
  return member?.user_id ?? null;
}

/**
 * A business scanned a flyer and gave its name, giro and WhatsApp: it becomes a prospect of whoever handed the
 * flyer out and gets its own page. A phone already on file reuses that prospect instead of failing on the unique key.
 */
export async function startFromFlyer(db: GrowthDb, raw: unknown): Promise<ServiceResult<FlyerStartResult>> {
  const parsed = parseInput(raw);
  if (!parsed.ok) return parsed;
  const { name, giro, phone, code } = parsed.data;
  const ownerId = await flyerOwner(db, code);

  // Whoever scans and does not save gets a call in 3 days, never a cold WhatsApp.
  const callback = { next_step: "llamada", next_step_at: mexicoMorningPlus(FLYER_CALLBACK_DAYS), next_step_note: "Escaneó el volante y no guardó" };
  const { data: existing } = await db.from("growth_leads").select("id, workspace_id, owner_user_id, stage").eq("phone_e164", phone).maybeSingle();
  let leadId: string;
  if (existing && existing.workspace_id === TLACO_WORKSPACE_ID) {
    leadId = existing.id as string;
    const open = existing.stage !== "registrado" && existing.stage !== "descartado";
    const patch = { ...(open ? callback : {}), ...(!existing.owner_user_id && ownerId ? { owner_user_id: ownerId } : {}) };
    if (Object.keys(patch).length) await db.from("growth_leads").update(patch).eq("id", leadId);
  } else {
    const { data: lead, error } = await db
      .from("growth_leads")
      .insert({
        workspace_id: TLACO_WORKSPACE_ID,
        business_name: name,
        giro,
        municipio: FLYER_UNKNOWN_MUNICIPIO,
        // Another workspace already holds this phone; the page still works, the signup asks for it again.
        phone_e164: existing ? null : phone,
        source: FLYER_LEAD_SOURCE,
        source_detail: code,
        owner_user_id: ownerId,
        // Already looking at their page: out of the cold-message sweep.
        stage: "caliente",
        ...callback,
      })
      .select("id")
      .single();
    if (error || !lead) return { ok: false, error: { code: "internal", message: error?.message ?? "No pudimos preparar su tienda." } };
    leadId = lead.id as string;
  }

  let token: string;
  try {
    token = await createLeadLink(db, { leadId, purpose: "para", channel: FLYER_LEAD_SOURCE, businessName: name });
  } catch (err) {
    return { ok: false, error: { code: "internal", message: err instanceof Error ? err.message : "No pudimos preparar su tienda." } };
  }
  await db.from("growth_lead_events").insert({ lead_id: leadId, type: "flyer_scanned", actor: "prospect", actor_user_id: ownerId, payload: { code, giro } });

  if (isGrowthEnabled()) {
    const target = await leadAlertTarget(db, leadId);
    await notifyOperators(db, { text: `<b>Escanearon tu volante</b> · ${escapeHtml(name)} (${escapeHtml(giroCopy(giro).label)}), WhatsApp ${phone.slice(3)}. Ya está viendo su tienda.` }, target);
  }
  return { ok: true, data: { path: `/para/${token}${PARA_PAGE_PATH.tienda}` } };
}
