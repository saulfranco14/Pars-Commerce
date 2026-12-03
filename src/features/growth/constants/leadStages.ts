import type { StatusTone } from "@/components/admin/StatusBadge";

import type { EmailStatus, LeadStage, LeadStageFilter, NextChannel, PhoneStatus, VisitStatus } from "@/features/growth/interfaces/lead";

export const LEAD_STAGE_META: Record<LeadStage, { label: string; tone: StatusTone }> = {
  nuevo: { label: "Por contactar", tone: "neutral" },
  contactado: { label: "Contactado", tone: "info" },
  conversando: { label: "Respondió", tone: "info" },
  caliente: { label: "Abrió su página", tone: "warning" },
  cita: { label: "Cita agendada", tone: "info" },
  registrado: { label: "Registrado", tone: "success" },
  sin_respuesta: { label: "Sin respuesta", tone: "neutral" },
  descartado: { label: "Descartado", tone: "danger" },
  sin_contacto: { label: "Por contactar", tone: "neutral" },
};

export const NEXT_CHANNEL_LABEL: Record<NextChannel, string> = {
  whatsapp: "WhatsApp",
  visita: "Visita",
  correo: "Correo",
  ninguno: "Sin canal",
};

export const PHONE_STATUS_LABEL: Record<PhoneStatus, string> = {
  desconocido: "Sin escribirle",
  enviado: "Mensaje enviado",
  respondio: "Respondió",
  sin_respuesta: "No contestó",
  sin_whatsapp: "No tiene WhatsApp",
  equivocado: "Número equivocado",
};

export const EMAIL_STATUS_LABEL: Record<EmailStatus, string> = {
  desconocido: "Sin enviar",
  enviado: "Correo enviado",
  respondio: "Respondió",
  sin_respuesta: "No contestó",
  rebotado: "El correo rebotó",
};

export const VISIT_STATUS_LABEL: Record<VisitStatus, string> = {
  pendiente: "Sin visitar",
  no_estaba: "No estaba el dueño",
  interesado: "Le interesó",
  cerrado: "Estaba cerrado",
  hecha: "Ya se visitó",
};

export const LEAD_EVENT_LABEL: Record<string, string> = {
  whatsapp_sent: "WhatsApp enviado",
  whatsapp_replied: "Respondió por WhatsApp",
  whatsapp_no_answer: "Sin respuesta por WhatsApp",
  no_whatsapp: "No tiene WhatsApp",
  wrong_number: "Número equivocado",
  email_sent: "Correo enviado",
  email_replied: "Respondió el correo",
  email_no_answer: "Sin respuesta por correo",
  email_bounced: "El correo rebotó",
  visit_registered: "Se registró en la visita",
  visit_interested: "Interesado en la visita",
  visit_absent: "No estaba el dueño",
  visit_closed: "Negocio cerrado",
  visit_stuck: "Se trabó en el registro",
  not_interested: "No le interesa",
  unsubscribed: "Se dio de baja",
  para_viewed: "Abrió su página",
  para_seconds: "Tiempo en su página",
  para_left: "Salió de su página",
  ads_downloaded: "Descargó sus anuncios",
  ads_shared: "Compartió sus anuncios",
  zone_opened: "Vio su zona",
  ad_edited: "Cambió sus anuncios",
  signup_started: "Empezó a crear su cuenta",
  para_page: "Pasó a otra de sus páginas",
  store_edited: "Le puso su color a la tienda",
  store_order: "Hizo un pedido de prueba",
  place_moved: "Moviste su ubicación",
  reference_set: "Pusiste una referencia",
  location_asked: "Le pediste su ubicación",
  photos_changed: "Cambiaste sus fotos",
  claim_clicked: "Tocó «Guardar»",
  help_clicked: "Pidió ayuda por WhatsApp",
  objection_chosen: "Dijo qué le falta",
  visit_requested: "Pidió una visita",
  registered: "Se registró",
  phone_corrected: "Corregiste el teléfono",
  giro_corrected: "Corregiste el giro",
  visit_scheduled: "Agendaste una cita",
  visit_rescheduled: "Cambiaste la cita",
  visit_cancelled: "Se canceló la cita",
  reminder_set: "Te pusiste un recordatorio",
  paused: "Lo pausaste",
  resumed: "Lo reactivaste",
  note_added: "Nota",
  no_answer_auto: "Pasó a «Sin respuesta»: 7 días sin contestar",
  visit_shown: "Le enseñaste su tienda en la visita",
  flyer_scanned: "Escaneó tu volante",
  assigned: "Cambió quién lo trabaja",
  lead_added: "Lo diste de alta",
};

/** Same events when the business did them from its link. */
export const PROSPECT_EVENT_LABEL: Record<string, string> = {
  visit_scheduled: "Agendó una visita",
  visit_rescheduled: "Cambió su visita",
};

/** «Prospectar»: one tab per thing to do, each with its one move; the rest under «Más». */
export const LEAD_STAGE_TABS: Array<{ value: LeadStageFilter; label: string; hint: string }> = [
  { value: "nuevo", label: "Por trabajar", hint: "Nadie los ha contactado." },
  { value: "conversando", label: "Respondieron", hint: "Te contestaron: contéstales primero." },
  { value: "caliente", label: "Vieron su página", hint: "Abrieron su página: llama o visita." },
  { value: "volantes", label: "Volantes", hint: "Escanearon tu volante o los visitaste y lo van a pensar: llámales." },
  { value: "cita", label: "Con cita", hint: "Visitas agendadas." },
  { value: "contactado", label: "Esperando respuesta", hint: "Ya les escribiste. A los 7 días sin contestar pasan solos a «Sin respuesta»." },
];

export const LEAD_STAGE_MORE: Array<{ value: LeadStageFilter; label: string }> = [
  { value: "en_lote", label: "Apartados" },
  { value: "sin_respuesta", label: "Sin respuesta" },
  { value: "descartado", label: "Descartados" },
  { value: "registrado", label: "Registrados" },
  { value: "todos", label: "Todos" },
];

export const CLOSED_STAGES = ["registrado", "descartado"] as const;

export const LEADS_PAGE_SIZE = 30;
