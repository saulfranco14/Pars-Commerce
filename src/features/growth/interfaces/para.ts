
import type { ParaPage } from "@/features/growth/interfaces/paraPages";

/** `para_seconds` only arrives from pages cached before `para_left` replaced it. */
export type ParaLinkEvent =
  | "para_viewed"
  /** Moved to another page of the same visit; does not count as a new one. */
  | "para_page"
  | "store_edited"
  | "store_order"
  | "para_seconds"
  | "para_left"
  | "claim_clicked"
  | "help_clicked"
  | "objection_chosen"
  | "visit_requested"
  | "ad_edited"
  | "ads_downloaded"
  | "ads_shared"
  | "zone_opened"
  | "signup_started";

export type ParaSection = "anuncios" | "zona" | "intro" | "tienda" | "productos" | "dudas" | "cierre" | "pedido" | "calendario" | "lugar" | "letrero";

export type ParaObjection = "costo" | "tiempo" | "duda" | "whatsapp";

/** Visits asked for before the calendar existed only had a day and a part of it. */
export type ParaVisitSlot = "manana" | "tarde";

export type ParaPlacement = "bar" | "intro" | "dudas" | "final";

export type ParaAction = `claim:${ParaPlacement}` | `help:${ParaPlacement}` | `visit:${ParaPlacement}`;

/** What one visit saw and tapped, reported when the prospect leaves the page. */
export interface ParaSessionPayload {
  page?: ParaPage;
  sections: ParaSection[];
  actions: ParaAction[];
  items: string[];
}

export interface ParaEventInput {
  seconds?: number;
  payload?: unknown;
}

export interface ParaSender {
  name: string;
  firstName: string;
  initial: string;
}

export interface ParaItem {
  id: string;
  name: string;
  price: number;
  imageUrl: string | null;
  category: string | null;
  type: "product" | "service";
}

/** «Para ti» sent by a business that prospects with Tlaco: its offer and products, not a sample store. */
export interface ParaOfferData {
  kind: "offer";
  businessName: string;
  workspaceName: string;
  logoUrl: string | null;
  title: string;
  text: string | null;
  ctaLabel: string;
  sender: ParaSender | null;
  items: ParaItem[];
  helpUrl: string | null;
}

export interface ParaOfferProps {
  data: ParaOfferData;
}
