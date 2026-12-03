import type { ParaLinkEvent, ParaObjection, ParaPlacement, ParaSection, ParaVisitSlot } from "@/features/growth/interfaces/para";

/** Events the pages report on their own; booking a visit goes through its own endpoint. */
export const PARA_LINK_EVENTS: ParaLinkEvent[] = ["para_viewed", "para_seconds", "para_left", "claim_clicked", "help_clicked", "objection_chosen", "ad_edited", "ads_downloaded", "ads_shared", "zone_opened", "signup_started", "para_page", "store_edited", "store_order"];

/** Page order, so a visit summary reads top to bottom. */
export const PARA_SECTION_LABEL: Record<ParaSection, string> = {
  anuncios: "sus anuncios",
  zona: "su zona",
  intro: "presentación",
  tienda: "su tienda",
  productos: "productos",
  dudas: "dudas",
  cierre: "cierre",
  pedido: "cómo le llega el pedido",
  calendario: "los días de visita",
  lugar: "cómo encontrarlo",
  letrero: "su letrero",
};

export const PARA_PLACEMENT_LABEL: Record<ParaPlacement, string> = {
  bar: "arriba",
  intro: "en la presentación",
  dudas: "en las dudas",
  final: "al final",
};

export const PARA_PLACEMENT_BY_LAYOUT = { bar: "bar", intro: "intro", block: "final" } as const satisfies Record<string, ParaPlacement>;

export const PARA_REPORTED_ITEMS = 5;
export const PARA_ITEM_NAME_MAX = 80;

/** Doubts the page used to offer; the history still names them. */
export const PARA_OBJECTION_LABEL: Record<ParaObjection, string> = {
  costo: "¿Cuánto me va a costar?",
  tiempo: "Ahorita no tengo tiempo",
  duda: "No sé si me sirve",
  whatsapp: "Ya vendo por WhatsApp",
};

export const PARA_VISIT_SLOT_LABEL: Record<ParaVisitSlot, string> = {
  manana: "en la mañana",
  tarde: "en la tarde",
};
