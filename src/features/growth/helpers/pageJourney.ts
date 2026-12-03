import { PARA_OBJECTION_LABEL } from "@/features/growth/constants/para";
import { PARA_PAGE_DETAIL, PARA_PAGES } from "@/features/growth/constants/paraPages";
import { formatDayTime } from "@/features/growth/helpers/leadPipeline";
import { eventPage } from "@/features/growth/helpers/paraPages";
import { formatVisitSeconds } from "@/features/growth/helpers/paraSession";

import type { LeadEvent, LeadSummary } from "@/features/growth/interfaces/lead";
import type { ParaObjection } from "@/features/growth/interfaces/para";
import type { PageJourneyRow, ParaPage } from "@/features/growth/interfaces/paraPages";

const OPENED = new Set(["para_viewed", "para_page"]);

function times(count: number): string {
  return count === 1 ? "1 vez" : `${count} veces`;
}

/** «a, b y c» */
function joined(parts: string[]): string {
  return parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} y ${parts[parts.length - 1]}`;
}

function whatTheyDid(page: ParaPage, events: LeadEvent[]): string[] {
  const has = (type: string) => events.some((event) => event.type === type);
  const did: string[] = [];
  if (page === "anuncios") {
    if (has("zone_opened")) did.push("vio su zona");
    if (events.some((event) => event.type === "ad_edited" && event.payload.field === "price")) did.push("cambió el precio");
    else if (has("ad_edited")) did.push("cambió el texto");
    if (has("ads_downloaded")) did.push("descargó sus anuncios");
    if (has("ads_shared")) did.push("los compartió");
  }
  if (page === "tienda") {
    if (has("store_edited")) did.push("eligió su color");
    if (has("store_order")) did.push("hizo un pedido de prueba");
  }
  if (page === "visita") {
    const booked = events.find((event) => (event.type === "visit_scheduled" || event.type === "visit_rescheduled") && event.actor === "prospect");
    if (booked && typeof booked.payload.at === "string") did.push(`agendó para el ${formatDayTime(booked.payload.at)}`);
  }
  if (page === "guardar") {
    if (has("registered")) did.push("guardó su tienda");
    else if (has("signup_started")) did.push("empezó a crear su cuenta");
  }
  return did;
}

/** One row per page: whether it was sent, whether they opened it and what they did there. `next` is what comes now. */
export function pageJourney(events: LeadEvent[], next: ParaPage | null): PageJourneyRow[] {
  const ordered = [...events].sort((a, b) => b.created_at.localeCompare(a.created_at));
  return PARA_PAGES.map((page) => {
    const opens = ordered.filter((event) => OPENED.has(event.type) && eventPage(event) === page);
    const sent = ordered.filter((event) => event.type === "whatsapp_sent" && event.payload.page !== null && eventPage(event) === page);
    const did = whatTheyDid(page, ordered);
    if (opens.length || did.length) {
      const text = joined([...(opens.length ? [`la abrió ${times(opens.length)}`] : []), ...did]);
      return { page, status: "done", detail: `${text.charAt(0).toUpperCase()}${text.slice(1)}.`, at: opens[0]?.created_at ?? null };
    }
    if (page === next) return { page, status: "now", detail: PARA_PAGE_DETAIL[page], at: null };
    if (sent.length) return { page, status: "sent", detail: "Se la mandaste y todavía no la abre.", at: sent[0].created_at };
    return { page, status: "pending", detail: PARA_PAGE_DETAIL[page], at: null };
  });
}

/** What does not belong to one page: total time, the doubt they picked and their last answer. */
export function journeyNotes(summary: LeadSummary): string[] {
  return [
    summary.totalSeconds ? `Pasó ${formatVisitSeconds(summary.totalSeconds)} en sus páginas.` : null,
    summary.objection ? `Marcó una duda: «${PARA_OBJECTION_LABEL[summary.objection as ParaObjection] ?? summary.objection}»` : null,
    summary.lastReply ? `Te contestó: «${summary.lastReply}»` : null,
  ].filter((note): note is string => note !== null);
}
