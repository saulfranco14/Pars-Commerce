import { describeNextAction } from "@/features/growth/helpers/nextActionReason";
import { TLACO_WORKSPACE_ID } from "@/features/growth/constants/workspace";
import { PAGE_STEP } from "@/features/growth/constants/paraPages";
import { EVEN_SPLIT_STEPS } from "@/features/growth/constants/templateVariables";
import { looksLikeOrderForm, pageOptions, suggestPage, templatePage } from "@/features/growth/helpers/paraPages";
import { pickVariant } from "@/features/growth/helpers/pickVariant";
import { leadPageFacts, usesPages } from "@/features/growth/services/linkPageService";
import { loadAdLead, zoneCountsFor } from "@/features/growth/services/prospectAdsService";
import { internalError } from "@/features/growth/services/growthDb";
import { canActOn } from "@/features/growth/services/leadService";
import { ensureParaLink, leadLinkUrl } from "@/features/growth/services/leadLinkService";
import { getSettings } from "@/features/growth/services/settingsService";
import { activeTemplatePool, renderForLead, variantStats, workspaceCopy } from "@/features/growth/services/templateService";
import { nextAction } from "@/features/growth/services/nextActionService";

import type { GrowthDb } from "@/features/growth/services/growthDb";
import type { AdEdits } from "@/features/growth/interfaces/prospectAds";
import type { GrowthLead } from "@/features/growth/interfaces/lead";
import type { GrowthActor } from "@/features/growth/interfaces/member";
import type { LeadPageFacts } from "@/features/growth/services/linkPageService";
import type { ParaPage } from "@/features/growth/interfaces/paraPages";
import type { GrowthTemplate, TemplateVariant } from "@/features/growth/interfaces/template";
import type { WhatsappDraft, WhatsappDraftInput, WhatsappStep } from "@/features/growth/interfaces/whatsapp";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";

type MessageLead = Pick<GrowthLead, "id" | "business_name" | "giro" | "municipio" | "colonia" | "address" | "phone_e164" | "workspace_id">;

const DRAFT_COLUMNS = "id, business_name, giro, municipio, colonia, address, phone_e164, stage, phone_status, whatsapp_attempts, last_whatsapp_at";

/** The prospect's ad edits and zone count, read only when the copy quotes them. */
async function adContextFor(db: GrowthDb, leadId: string, body: string): Promise<{ adEdits?: AdEdits; nearby?: number | null }> {
  if (!body.includes("{promo}") && !body.includes("{zona}")) return {};
  const lead = await loadAdLead(db, leadId);
  if (!lead) return {};
  const nearby = body.includes("{zona}") ? (await zoneCountsFor(db, lead))?.within500 ?? null : null;
  return { adEdits: lead.ad_edits, nearby };
}

interface MessageOptions {
  step: WhatsappStep;
  firma: string;
  variant?: TemplateVariant;
  sentVariants?: string[];
  workspaceId?: string;
  /** The page the operator picked; without it, the one that comes next for this business. */
  page?: ParaPage;
}

interface PreparedMessage {
  template: GrowthTemplate;
  body: string;
  pool: GrowthTemplate[];
  page: ParaPage | null;
  suggestedPage: ParaPage | null;
  facts: LeadPageFacts | null;
}

async function pickTemplate(db: GrowthDb, lead: MessageLead, workspaceId: string, step: WhatsappStep, options: MessageOptions) {
  const [pool, stats] = await Promise.all([
    activeTemplatePool(db, { channel: "whatsapp", step, giro: lead.giro, workspaceId }),
    variantStats(db, workspaceId, step),
  ]);
  const even = EVEN_SPLIT_STEPS.includes(step);
  const variant = pickVariant(pool.map((row) => row.variant), { requested: options.variant, sent: options.sentVariants ?? [], seed: lead.id, stats: even ? undefined : stats });
  return { pool, template: pool.find((row) => row.variant === variant) ?? null };
}

/**
 * Template + the lead's link to the page that comes next + rendered text. Telegram cards and the composer share it.
 * The variant is never random: the requested one, else one this lead has not received, leaning to the one that opens best.
 * When the page is not the one the template was written for, the text comes from that page's own message.
 */
export async function prepareWhatsappMessage(db: GrowthDb, lead: MessageLead, options: MessageOptions): Promise<PreparedMessage | null> {
  const workspaceId = options.workspaceId ?? lead.workspace_id ?? TLACO_WORKSPACE_ID;
  const facts = usesPages(workspaceId) ? await leadPageFacts(db, lead) : null;
  const step = options.step === "si" && looksLikeOrderForm(facts?.lastReply) ? "objecion_whatsapp" : options.step;
  let { pool, template } = await pickTemplate(db, lead, workspaceId, step, options);
  if (!template) return null;

  const own = facts && template.body.includes("{link}") ? templatePage(template) : null;
  const suggestedPage = own && facts ? suggestPage(own, facts.opened, facts.visits) : null;
  const page = (facts ? options.page : undefined) ?? suggestedPage;
  if (page && page !== own) {
    const forPage = await pickTemplate(db, lead, workspaceId, PAGE_STEP[page], options);
    if (forPage.template) ({ pool, template } = { pool: forPage.pool, template: forPage.template });
  }

  const token = await ensureParaLink(db, { leadId: lead.id, channel: "whatsapp", templateId: template.id, businessName: lead.business_name });
  const { body } = renderForLead(template, lead, {
    link: leadLinkUrl(token, "para", page),
    firma: options.firma,
    ...(await workspaceCopy(db, workspaceId)),
    ...(await adContextFor(db, lead.id, template.body)),
  });
  return { template, body, pool, page, suggestedPage, facts };
}

export async function buildWhatsappDraft(
  db: GrowthDb,
  actor: GrowthActor,
  leadId: string,
  input: WhatsappDraftInput,
): Promise<ServiceResult<WhatsappDraft>> {
  const { data, error } = await db.from("growth_leads").select(DRAFT_COLUMNS).eq("id", leadId).eq("workspace_id", actor.workspaceId).maybeSingle();
  if (error) return internalError(error.message);
  if (!data || !(await canActOn(db, actor, leadId))) return { ok: false, error: { code: "not_found", message: "El prospecto ya no existe." } };
  const lead = data as GrowthLead;
  if (!lead.phone_e164) return { ok: false, error: { code: "validation", message: "Este negocio no tiene teléfono." } };

  const action = await nextAction(db, leadId);
  if (!action) return internalError("growth_lead_next_action returned nothing");
  const step = input.step ?? action.step ?? "m1";
  const sentVariants = action.facts.sent.filter((message) => message.step === step).flatMap((message) => (message.variant ? [message.variant] : []));
  const firma = actor.signature ?? (await getSettings(db, actor.workspaceId)).signature;
  const message = await prepareWhatsappMessage(db, lead, { step, firma, variant: input.variant, sentVariants, workspaceId: actor.workspaceId, page: input.page });
  if (!message) return { ok: false, error: { code: "validation", message: "No hay un mensaje activo para ese paso. Revisa Motor → Mensajes." } };

  return {
    ok: true,
    data: {
      step,
      textStep: message.template.step as WhatsappStep,
      variant: message.template.variant,
      version: message.template.version,
      templateId: message.template.id,
      body: message.body,
      phone: lead.phone_e164,
      variants: message.pool.map((row) => row.variant),
      suggestion: { ...describeNextAction(action), page: message.suggestedPage },
      page: message.page,
      pages: message.facts ? pageOptions({ suggested: message.suggestedPage, ...message.facts }) : [],
    },
  };
}
