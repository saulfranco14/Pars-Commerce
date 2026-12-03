import type { ParaPage } from "@/features/growth/interfaces/paraPages";

/** What the AI knows about a lead to write a follow-up that is different from what was already sent. */
export interface AiFollowUpContext {
  businessName: string;
  giro: string;
  place: string;
  senderName: string;
  signature: string;
  greeting: string;
  /** Null for a business that prospects with its own offer page. */
  page: ParaPage | null;
  /** Pages they already opened, so the message builds on them. */
  openedPages: ParaPage[];
  link: string;
  sentCount: number;
  views: number;
  averageSeconds: number | null;
  sections: string[];
  objection: string | null;
  reply: string | null;
  claimClicked: boolean;
  previousMessages: string[];
}

export interface AiDraft {
  body: string;
}
