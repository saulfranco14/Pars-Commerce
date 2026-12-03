/** The pages one prospect link can open; each message leads to one of them. */
export type ParaPage = "anuncios" | "tienda" | "visita" | "guardar";

/** A page as the composer offers it. */
export interface ParaPageOption {
  page: ParaPage;
  state: "suggested" | "seen" | "sent" | "new";
  /** Visits are only offered in the municipios the team visits. */
  available: boolean;
}

export interface PagePickerProps {
  options: ParaPageOption[];
  /** Null when the message goes out without a link. */
  value: ParaPage | null;
  disabled: boolean;
  onChange: (page: ParaPage) => void;
}

/** One row of «Qué le has mandado y qué hizo». */
export interface PageJourneyRow {
  page: ParaPage;
  status: "done" | "sent" | "now" | "pending";
  detail: string;
  /** Last time it was opened or sent. */
  at: string | null;
}

export interface LeadPagesCardProps {
  rows: PageJourneyRow[];
  /** Facts that are not about one page: time spent, the doubt they picked, what they answered. */
  notes: string[];
}
