import { BellRing, CalendarClock, CalendarX, Footprints, ImageOff, MessageCircle, MessageSquareReply, NotebookPen, PauseCircle, Pencil, PlayCircle, Store, UserPlus, UserRound, UserX } from "lucide-react";

import { STAGE_ACTION_HINT, STAGE_ACTION_LABEL } from "@/features/growth/constants/leadPipeline";

import type { LucideIcon } from "lucide-react";
import type { LeadSheetAction } from "@/features/growth/interfaces/leadActions";

export const LEAD_ACTION_ICON: Record<LeadSheetAction, LucideIcon> = {
  replied: MessageSquareReply,
  schedule_visit: CalendarClock,
  reschedule_visit: CalendarClock,
  cancel_visit: CalendarX,
  remind: BellRing,
  pause: PauseCircle,
  resume: PlayCircle,
  note: NotebookPen,
  register: UserPlus,
  not_interested: UserX,
  whatsapp: MessageCircle,
  visit: Footprints,
  phone: Pencil,
  giro: Store,
  photos: ImageOff,
  owner: UserRound,
};

export const LEAD_ACTION_LABEL: Record<LeadSheetAction, string> = {
  ...STAGE_ACTION_LABEL,
  replied: "Ya respondió",
  whatsapp: "Escribirle por WhatsApp",
  visit: "Estoy en su negocio",
  phone: "Corregir teléfono",
  giro: "Corregir giro",
  photos: "Cambiar sus fotos",
  owner: "Cambiar quién lo trabaja",
};

/** Short names for the two shortcuts under the main button, where space is tight. */
export const LEAD_ACTION_SHORT: Partial<Record<LeadSheetAction, string>> = {
  replied: "Respondió",
  register: "Dar de alta",
  remind: "Recordar",
  reschedule_visit: "Cambiar cita",
  cancel_visit: "Cancelar cita",
};

export const LEAD_ACTION_HINT: Record<LeadSheetAction, string> = {
  ...STAGE_ACTION_HINT,
  replied: "Si te escribió algo, pégalo. Pasa a «Respondió» y te sugerimos qué contestarle.",
  whatsapp: "Abre el mensaje sugerido aquí mismo.",
  visit: "Armas su tienda con él y la escanea de tu pantalla.",
  phone: "Si encontraste otro número, para que el WhatsApp salga bien.",
  giro: "Sus anuncios y su tienda cambian a ese giro.",
  photos: "Con las fotos de su giro, o sin foto cuando ninguna le queda.",
  owner: "Pásalo a otra persona del equipo.",
};
