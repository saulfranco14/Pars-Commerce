import type { VisitResult } from "@/features/growth/interfaces/visit";

/** The link a visit shows on the prospector's screen, so the funnel tells visits from flyers and WhatsApp. */
export const VISIT_LINK_CHANNEL = "visita";
/** «Lo va a pensar» and «Le dejé el volante» come back as a call after these days, not as another WhatsApp. */
export const VISIT_CALLBACK_DAYS = 3;
export const VISIT_ABSENT_RETRY_DAYS = 2;

export const VISIT_RESULTS: Array<{ value: VisitResult; label: string }> = [
  { value: "registered", label: "Se registró ahí mismo" },
  { value: "thinking", label: "Escaneó, lo va a pensar" },
  { value: "flyer_left", label: "Le dejé el volante" },
  { value: "absent", label: "No estaba el dueño" },
  { value: "not_interested", label: "No le interesa" },
];
