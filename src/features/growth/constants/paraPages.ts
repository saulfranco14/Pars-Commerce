import type { ParaPage } from "@/features/growth/interfaces/paraPages";
import type { TemplateStep } from "@/features/growth/interfaces/template";
import type { WhatsappStep } from "@/features/growth/interfaces/whatsapp";

/** In the order they follow each other: what they get, how it works, someone comes, they keep it. */
export const PARA_PAGES: ParaPage[] = ["anuncios", "tienda", "visita", "guardar"];

export const PARA_PAGE_PATH: Record<ParaPage, string> = { anuncios: "", tienda: "/tienda", visita: "/visita", guardar: "/guardar" };

export const PARA_PAGE_LABEL: Record<ParaPage, string> = {
  anuncios: "Sus anuncios",
  tienda: "Su tienda",
  visita: "Agendar visita",
  guardar: "Guardar",
};

/** Inside a sentence: «abrió su tienda». */
export const PARA_PAGE_NOUN: Record<ParaPage, string> = {
  anuncios: "sus anuncios",
  tienda: "su tienda",
  visita: "la página de la visita",
  guardar: "la página para guardar su tienda",
};

export const PARA_PAGE_HINT: Record<ParaPage, string> = {
  anuncios: "Les pone precio",
  tienda: "Prueba un pedido",
  visita: "Día y hora",
  guardar: "Crea su cuenta",
};

export const PARA_PAGE_DETAIL: Record<ParaPage, string> = {
  anuncios: "Sus 4 anuncios para su Estado, con su precio.",
  tienda: "Sus productos con precio, para que pida y vea cómo le llega.",
  visita: "Elige día y hora, y te dice cómo encontrarlo.",
  guardar: "Ve su letrero con QR y solo pone correo y contraseña.",
};

/** Where each message leads when Motor → Mensajes does not say otherwise; null goes out without a link. */
export const STEP_PAGE: Record<TemplateStep, ParaPage | null> = {
  m1: "anuncios",
  seguimiento: "anuncios",
  vio_tienda: "tienda",
  si: "tienda",
  objecion_whatsapp: "tienda",
  objecion_tiempo: "visita",
  objecion_costo: "guardar",
  objecion_duda: null,
  visita_confirmar: null,
  cita_recordatorio: null,
  post_visita: "guardar",
  ultimo: "visita",
  activacion_tienda: null,
  activacion_mp: null,
  activacion_venta: null,
  mandar_anuncios: "anuncios",
  mandar_tienda: "tienda",
  mandar_visita: "visita",
  mandar_guardar: "guardar",
  // The emails offer «un ejemplo de tienda en línea».
  d0: "tienda",
  d3: "tienda",
  d7: "tienda",
};

/** The message written for a page, used when the operator (or the history) picks another one. */
export const PAGE_STEP: Record<ParaPage, WhatsappStep> = {
  anuncios: "mandar_anuncios",
  tienda: "mandar_tienda",
  visita: "mandar_visita",
  guardar: "mandar_guardar",
};
