import { PARA_OBJECTION_LABEL } from "@/features/growth/constants/para";
import { PARA_PAGE_NOUN } from "@/features/growth/constants/paraPages";
import { AD_KINDS } from "@/features/growth/constants/prospectAds";
import { zoneByMunicipio } from "@/features/growth/constants/zoneCopy";
import { buildWaLink } from "@/features/growth/helpers/buildWaLink";
import { isLeadLinkToken } from "@/features/growth/helpers/leadLinkToken";
import { parsePage } from "@/features/growth/helpers/paraPages";
import { describeParaSession, formatVisitSeconds, paraOutcome, parsePlacement, sanitizeParaSession } from "@/features/growth/helpers/paraSession";
import { parseObjection } from "@/features/growth/helpers/paraVisit";
import { hashPreviewToken } from "@/features/preview/previewLinks";
import { isGrowthEnabled } from "@/features/growth/services/growthDb";
import { leadAlertTarget, notifyOperators } from "@/features/growth/services/operatorService";
import { escapeHtml } from "@/features/growth/services/telegramApi";

import type { GrowthDb } from "@/features/growth/services/growthDb";
import type { ParaEventInput, ParaLinkEvent, ParaSessionPayload } from "@/features/growth/interfaces/para";
import type { InlineButton } from "@/features/growth/interfaces/telegram";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";

/** «Abrir chat» under a live alert; nothing when the prospect has no phone. */
async function chatButton(db: GrowthDb, leadId: string): Promise<InlineButton[][] | undefined> {
  const { data } = await db.from("growth_leads").select("phone_e164").eq("id", leadId).maybeSingle();
  const phone = (data?.phone_e164 as string | null) ?? null;
  return phone ? [[{ text: "Abrir chat", url: buildWaLink(phone) }]] : undefined;
}

function placeOf(row: { municipio: string }): string {
  return escapeHtml(zoneByMunicipio(row.municipio)?.label ?? row.municipio);
}

function clickPayload(event: ParaLinkEvent, raw: unknown): Record<string, string | number> | null {
  const source = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  if (event === "para_viewed" || event === "para_page") {
    const page = parsePage(source.page);
    return page ? { page } : null;
  }
  if (event === "store_order") {
    const total = typeof source.total === "number" && Number.isFinite(source.total) ? Math.min(Math.max(Math.round(source.total), 0), 999_999) : null;
    return total === null ? null : { total };
  }
  if (event === "claim_clicked" || event === "help_clicked") {
    const placement = parsePlacement(source.placement);
    return placement ? { placement } : null;
  }
  if (event === "ad_edited") {
    const kind = AD_KINDS.find((value) => value === source.kind);
    const field = (["text", "price", "place"] as const).find((value) => value === source.field);
    return kind && field ? { kind, field } : null;
  }
  if (event === "ads_downloaded" || event === "ads_shared") {
    const count = typeof source.count === "number" && Number.isInteger(source.count) ? Math.min(Math.max(source.count, 1), AD_KINDS.length) : null;
    const via = source.via === "photos" || source.via === "downloads" ? source.via : null;
    if (!count) return null;
    return via ? { count, via } : { count };
  }
  return null;
}

/** The moments worth an alert while the prospect is still on the page. */
const LIVE_ALERT: Partial<Record<ParaLinkEvent, string>> = {
  ads_downloaded: "descargó sus anuncios",
  ads_shared: "compartió sus anuncios",
  store_order: "hizo un pedido de prueba en su tienda",
  signup_started: "está creando su cuenta",
};

function visitSummary(name: string, zone: string, seconds: number, payload: ParaSessionPayload): string {
  const time = formatVisitSeconds(seconds);
  const outcome = paraOutcome(payload);
  const headline =
    outcome === "claim"
      ? `<b>${name}</b> (${zone}) tocó «Guardar» y está en el registro · ${time}`
      : outcome === "help"
        ? `<b>${name}</b> (${zone}) pidió ayuda por WhatsApp · ${time}. Revisa tu WhatsApp.`
        : `${name} (${zone}) salió de ${PARA_PAGE_NOUN[payload.page ?? "anuncios"]} · ${time}`;
  const { seen, tapped } = describeParaSession(payload);
  return [headline, seen ? `Vio: ${escapeHtml(seen)}` : null, tapped ? `Tocó: ${escapeHtml(tapped)}` : null].filter(Boolean).join("\n");
}

export async function trackParaEvent(
  db: GrowthDb,
  token: string,
  event: ParaLinkEvent,
  input: ParaEventInput = {},
): Promise<ServiceResult<{ tracked: boolean }>> {
  if (!isLeadLinkToken(token) || event === "visit_requested") return { ok: true, data: { tracked: false } };
  const objection = event === "objection_chosen" ? parseObjection(input.payload) : null;
  if (event === "objection_chosen" && !objection) return { ok: false, error: { code: "validation", message: "Respuesta no válida" } };
  const seconds = typeof input.seconds === "number" && Number.isFinite(input.seconds) ? Math.min(Math.max(Math.round(input.seconds), 0), 3600) : null;
  const session = event === "para_left" ? sanitizeParaSession(input.payload) : null;
  const { data, error } = await db.rpc("growth_track_link", {
    p_token_hash: hashPreviewToken(token),
    p_event: event,
    p_seconds: seconds,
    p_payload: session ?? (objection ? { reason: objection } : clickPayload(event, input.payload)),
  });
  if (error) return { ok: false, error: { code: "internal", message: error.message } };
  const row = (Array.isArray(data) ? data[0] : data) as { lead_id: string; business_name: string; municipio: string; view_count: number; became_hot: boolean } | undefined;
  if (!row) return { ok: true, data: { tracked: false } };

  if (isGrowthEnabled()) {
    const target = await leadAlertTarget(db, row.lead_id);
    const name = escapeHtml(row.business_name);
    const zone = placeOf(row);
    const opened = PARA_PAGE_NOUN[parsePage((input.payload as { page?: unknown } | null | undefined)?.page) ?? "anuncios"];
    if (event === "para_viewed" && row.became_hot) {
      await notifyOperators(db, { text: `<b>Caliente</b> · ${name} (${zone}) abrió ${opened}; es la ${row.view_count}.ª vez que entra.` }, target);
    } else if (event === "para_viewed" && row.view_count === 1) {
      await notifyOperators(db, { text: `${name} (${zone}) abrió ${opened}.` }, target);
    } else if (session) {
      // Buttons are reported here, once per visit, instead of one alert per tap.
      await notifyOperators(db, { text: visitSummary(name, zone, seconds ?? 0, session) }, target);
    } else if (objection) {
      await notifyOperators(db, { text: `<b>${name}</b> (${zone}) respondió «${escapeHtml(PARA_OBJECTION_LABEL[objection])}».` }, target);
    } else if (LIVE_ALERT[event]) {
      await notifyOperators(db, { text: `<b>${name}</b> (${zone}) ${LIVE_ALERT[event]}. Buen momento para escribirle.`, buttons: await chatButton(db, row.lead_id) }, target);
    }
  }
  return { ok: true, data: { tracked: true } };
}
