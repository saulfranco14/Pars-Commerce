import { buildDirectionsLink, buildMapsSearchLink } from "@/features/growth/helpers/buildWaLink";
import { parsePoint } from "@/features/growth/helpers/geoPoint";
import { storeStreet } from "@/features/growth/helpers/paraStore";
import { isOfferedSlot, visitCalendar, visitWords } from "@/features/growth/helpers/visitSlots";
import { zoneByMunicipio } from "@/features/growth/constants/zoneCopy";
import { hashPreviewToken } from "@/features/preview/previewLinks";
import { isGrowthEnabled } from "@/features/growth/services/growthDb";
import { findLinkLead } from "@/features/growth/services/leadLinkService";

import { visitsMunicipio } from "@/features/growth/services/linkPageService";
import { notifyOperators } from "@/features/growth/services/operatorService";
import { escapeHtml } from "@/features/growth/services/telegramApi";
import { defaultVisitHost, memberVisitHours } from "@/features/growth/services/visitHoursService";

import type { GrowthDb } from "@/features/growth/services/growthDb";
import type { GrowthLead } from "@/features/growth/interfaces/lead";
import type { ParaVisitData, VisitBookingInput, VisitHours } from "@/features/growth/interfaces/visitHours";
import type { ServiceError, ServiceResult } from "@/features/qr/services/tablePaymentService";

const COLUMNS = "id, business_name, municipio, colonia, address, reference, contact_name, lat, lng, stage, appointment_at, workspace_id, owner_user_id";

type VisitLead = Pick<GrowthLead, "id" | "business_name" | "municipio" | "colonia" | "address" | "reference" | "contact_name" | "lat" | "lng" | "stage" | "appointment_at" | "owner_user_id"> & { workspace_id: string };

interface VisitContext {
  lead: VisitLead;
  host: string | null;
  hours: VisitHours;
  /** Visits already booked with the same person. */
  taken: string[];
}

const gone: ServiceError = { code: "not_found", message: "Este enlace ya no está disponible." };
const notHere: ServiceError = { code: "validation", message: "Por ahora no hacemos visitas en su zona. Escríbanos por WhatsApp." };
const closed: ServiceError = { code: "conflict", message: "Su tienda ya está guardada. Si necesita algo, escríbanos por WhatsApp." };
const taken: ServiceError = { code: "conflict", message: "Esa hora se acaba de ocupar. Elija otra, por favor." };

async function visitContext(db: GrowthDb, token: string): Promise<{ ok: true; context: VisitContext } | { ok: false; error: ServiceError }> {
  const link = await findLinkLead(db, token, "para");
  if (!link) return { ok: false, error: gone };
  const { data } = await db.from("growth_leads").select(COLUMNS).eq("id", link.leadId).maybeSingle();
  if (!data) return { ok: false, error: gone };
  const lead = data as VisitLead;
  if (!(await visitsMunicipio(db, lead.municipio))) return { ok: false, error: notHere };
  if (lead.stage === "registrado" || lead.stage === "descartado") return { ok: false, error: closed };

  const host = lead.owner_user_id ?? (await defaultVisitHost(db, lead.workspace_id));
  let busy = db
    .from("growth_leads")
    .select("appointment_at")
    .eq("workspace_id", lead.workspace_id)
    .eq("stage", "cita")
    .neq("id", lead.id)
    .gt("appointment_at", new Date(Date.now() - 86_400_000).toISOString());
  busy = host ? busy.eq("owner_user_id", host) : busy.is("owner_user_id", null);
  const [hours, { data: rows }] = await Promise.all([memberVisitHours(db, lead.workspace_id, host), busy.limit(500)]);
  return { ok: true, context: { lead, host, hours, taken: ((rows ?? []) as Array<{ appointment_at: string }>).map((row) => row.appointment_at) } };
}

/** The calendar of whoever works this prospect, and what we already know of the place. */
export async function loadVisitPage(db: GrowthDb, token: string, now: Date = new Date()): Promise<ServiceResult<ParaVisitData>> {
  const result = await visitContext(db, token);
  if (!result.ok) return result;
  const { lead, hours, taken: busy } = result.context;
  const booked = lead.stage === "cita" && lead.appointment_at && new Date(lead.appointment_at) > now ? lead.appointment_at : null;
  return {
    ok: true,
    data: {
      days: visitCalendar(hours, busy, now),
      booked,
      address: storeStreet(lead.address) ?? "",
      reference: lead.reference ?? "",
      contactName: lead.contact_name ?? "",
      point: lead.lat != null && lead.lng != null ? { lat: lead.lat, lng: lead.lng } : null,
    },
  };
}

const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, max) : "");

/** Books (or moves) the visit: it enters the person's appointments and their Telegram gets it with the route. */
export async function bookVisit(db: GrowthDb, token: string, raw: unknown, now: Date = new Date()): Promise<ServiceResult<{ at: string }>> {
  const result = await visitContext(db, token);
  if (!result.ok) return result;
  const { lead, host, hours, taken: busy } = result.context;
  const input = (raw && typeof raw === "object" ? raw : {}) as Partial<VisitBookingInput>;
  if (!isOfferedSlot(hours, busy, now, input.at)) return { ok: false, error: taken };
  const point = parsePoint(input.lat, input.lng);
  const at = new Date(input.at as string).toISOString();

  const { data, error } = await db.rpc("growth_book_visit", {
    p_token_hash: hashPreviewToken(token),
    p_at: at,
    p_minutes: hours.slotMinutes,
    p_host: host,
    p_place: { address: text(input.address, 160), reference: text(input.reference, 160), contact_name: text(input.contactName, 80), ...(point ?? {}) },
  });
  if (error) {
    if (error.message.includes("SLOT_TAKEN")) return { ok: false, error: taken };
    if (error.message.includes("VISIT_CLOSED")) return { ok: false, error: closed };
    if (error.message.includes("LEAD_NOT_FOUND")) return { ok: false, error: gone };
    return { ok: false, error: { code: "internal", message: error.message } };
  }
  const saved = (Array.isArray(data) ? data[0] : data) as VisitLead;
  if (isGrowthEnabled()) await notifyVisit(db, saved, at, lead.stage === "cita");
  return { ok: true, data: { at } };
}

async function notifyVisit(db: GrowthDb, lead: VisitLead, at: string, moved: boolean): Promise<void> {
  const words = visitWords(at);
  const place = [lead.address, lead.colonia, zoneByMunicipio(lead.municipio)?.label ?? lead.municipio].filter(Boolean).join(", ");
  const directions = lead.lat != null && lead.lng != null ? buildDirectionsLink(lead.lat, lead.lng) : buildMapsSearchLink(lead);
  await notifyOperators(
    db,
    {
      text: [
        `<b>${moved ? "Cambió su visita" : "Visita agendada"}</b> · ${escapeHtml(lead.business_name)}`,
        `${escapeHtml(words.short)}, ${escapeHtml(words.date)}.`,
        escapeHtml(place),
        lead.reference ? `Referencia: ${escapeHtml(lead.reference)}` : null,
        lead.contact_name ? `Pregunta por ${escapeHtml(lead.contact_name)}.` : null,
      ].filter(Boolean).join("\n"),
      buttons: [[{ text: "Llegar", url: directions }]],
    },
    { workspaceId: lead.workspace_id, ownerId: lead.owner_user_id },
  );
}

/** The booked visit as a calendar file, so the phone reminds them. */
export async function visitCalendarFile(db: GrowthDb, token: string): Promise<string | null> {
  const link = await findLinkLead(db, token, "para");
  if (!link) return null;
  const { data } = await db.from("growth_leads").select("id, stage, appointment_at, business_name, address, colonia, municipio").eq("id", link.leadId).maybeSingle();
  if (!data || data.stage !== "cita" || !data.appointment_at) return null;
  const stamp = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const clean = (value: string) => value.replace(/[\\;,]/g, (char) => `\\${char}`).replace(/\s+/g, " ");
  const start = new Date(data.appointment_at as string);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Tlaco//Visita//ES",
    "BEGIN:VEVENT",
    `UID:${data.id}@tlaco.app`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(new Date(start.getTime() + 30 * 60_000))}`,
    "SUMMARY:Visita de Tlaco",
    "DESCRIPTION:Tenga a la mano su lista de precios. Le dejamos su tienda funcionando.",
    `LOCATION:${clean([data.business_name, data.address, data.colonia, data.municipio].filter(Boolean).join(", "))}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT2H",
    "ACTION:DISPLAY",
    "DESCRIPTION:Visita de Tlaco",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}
