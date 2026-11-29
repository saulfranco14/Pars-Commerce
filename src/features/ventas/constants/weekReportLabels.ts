import type { AttractorKind } from "@/features/zona/interfaces/zone";
import type { CauseLevel, CauseSource } from "@/features/ventas/interfaces/weekReport";

/** Amber is the only status hue here: «probable» is something to fix, the rest stays neutral. */
export const CAUSE_LEVEL: Record<CauseLevel, { label: string; className: string }> = {
  probable: { label: "Probable", className: "text-amber-700 dark:text-amber-300" },
  coincide: { label: "Coincide", className: "text-muted-foreground" },
  descartado: { label: "Descartado", className: "text-emerald-700 dark:text-emerald-300" },
};

export const CAUSE_SOURCE: Record<CauseSource, string> = {
  ventas: "Sus ventas",
  calculo: "Cálculo",
  maps: "Maps",
  ia: "IA",
  inegi: "INEGI",
};

export const ATTRACTOR_LABEL: Record<AttractorKind, string> = {
  escuela: "Escuela",
  salud: "Salud",
  iglesia: "Templo",
  deporte: "Deportivo",
  mercado: "Mercado",
  plaza: "Plaza",
};

export const WEEK_REPORT_NOTICE = "week_report_intro";
/** Per-viewer convenience: the last report opened in guide mode, so a new one opens there again. */
export const GUIDE_SEEN_KEY = "tlaco:week-report-guide-seen";
/** Per-viewer convenience: the Mexico City date the report was last opened, for the Monday «Nuevo» label. */
export const REPORT_OPENED_KEY = "tlaco:week-report-opened";
