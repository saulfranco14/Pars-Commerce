import { PARA_PAGES, STEP_PAGE } from "@/features/growth/constants/paraPages";

import type { LeadEvent } from "@/features/growth/interfaces/lead";
import type { ParaPage, ParaPageOption } from "@/features/growth/interfaces/paraPages";
import type { GrowthTemplate } from "@/features/growth/interfaces/template";

type PageEvent = Pick<LeadEvent, "type" | "payload">;

const OPENED = new Set(["para_viewed", "para_page"]);

export function parsePage(raw: unknown): ParaPage | null {
  return PARA_PAGES.includes(raw as ParaPage) ? (raw as ParaPage) : null;
}

/** Links sent before each message had its own page all opened the ads. */
export function eventPage(event: PageEvent): ParaPage {
  return parsePage(event.payload?.page) ?? "anuncios";
}

export function openedPages(events: PageEvent[]): Set<ParaPage> {
  return new Set(events.filter((event) => OPENED.has(event.type)).map(eventPage));
}

export function sentPages(events: PageEvent[]): Set<ParaPage> {
  return new Set(events.filter((event) => event.type === "whatsapp_sent" && event.payload?.page !== null).map(eventPage));
}

export function templatePage(template: Pick<GrowthTemplate, "page" | "step">): ParaPage | null {
  return template.page ?? STEP_PAGE[template.step];
}

/**
 * The page a message should open: its own, unless the business already opened it, and then the next one it
 * has not seen. Where nobody visits, the visit page gives way to saving the store.
 */
export function suggestPage(preferred: ParaPage, opened: ReadonlySet<ParaPage>, visits: boolean): ParaPage {
  const offered = PARA_PAGES.filter((page) => visits || page !== "visita");
  const start = offered.includes(preferred) ? preferred : "guardar";
  if (!opened.has(start)) return start;
  return offered.slice(offered.indexOf(start) + 1).find((page) => !opened.has(page)) ?? start;
}

export function pageOptions(input: { suggested: ParaPage | null; opened: ReadonlySet<ParaPage>; sent: ReadonlySet<ParaPage>; visits: boolean }): ParaPageOption[] {
  return PARA_PAGES.map((page) => ({
    page,
    state: input.suggested === page ? "suggested" : input.opened.has(page) ? "seen" : input.sent.has(page) ? "sent" : "new",
    available: page !== "visita" || input.visits,
  }));
}

const ORDER_FORM_FIELDS = [
  /\bnombre\b/i,
  /\b(direcci[oó]n|domicilio|ubicaci[oó]n)\b/i,
  /\b(forma|m[eé]todo|tipo) de pago\b/i,
  /\b(pedido|orden|qu[eé] desea|producto)\b/i,
  /\btel[eé]fono\b/i,
];

/** An automatic reply asking for name, address and payment: they already take orders by WhatsApp, by hand. */
export function looksLikeOrderForm(text: string | null | undefined): boolean {
  if (!text) return false;
  return ORDER_FORM_FIELDS.filter((field) => field.test(text)).length >= 3;
}
