import type { LeadEvent } from "@/features/growth/interfaces/lead";

export type ConversationFilter = "todo" | "mensajes" | "tienda" | "notas";
export type ConversationKind = "out" | "in" | "event";

export interface ConversationItem {
  event: LeadEvent;
  kind: ConversationKind;
  filter: Exclude<ConversationFilter, "todo">;
  /** The words exchanged, when there are any. */
  text: string | null;
}

/** One visit to their page: how long, what they saw and tapped, and whether they downloaded their ads. */
export interface PageVisitLine {
  at: string;
  seconds: number | null;
  seen: string | null;
  tapped: string | null;
  downloaded: boolean;
}

export type HistoryEntry =
  | { kind: "item"; item: ConversationItem }
  | {
      kind: "page";
      id: string;
      visits: number;
      seconds: number;
      downloads: number;
      edits: number;
      /** Test orders in their sample store. */
      orders: number;
      /** Newest first. */
      lines: PageVisitLine[];
      firstAt: string;
      lastAt: string;
    };

export interface HistoryDay {
  key: string;
  label: string;
  entries: HistoryEntry[];
}
