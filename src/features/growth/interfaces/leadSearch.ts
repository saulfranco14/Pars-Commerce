import type { LeadStage, PhoneStatus } from "@/features/growth/interfaces/lead";
import type { GeoPoint } from "@/features/growth/interfaces/leadPlace";

export interface LeadSearchHit {
  id: string;
  business_name: string;
  giro: string;
  municipio: string;
  colonia: string | null;
  address: string | null;
  reference: string | null;
  lat: number | null;
  lng: number | null;
  phone_e164: string | null;
  phone_status: PhoneStatus;
  stage: LeadStage;
  last_whatsapp_at: string | null;
  appointment_at: string | null;
  distance_m: number | null;
}

export interface LeadSearchResult {
  hits: LeadSearchHit[];
  total: number;
  contacted: number;
}

export interface LeadSearchQuery {
  q: string;
  point: GeoPoint | null;
  contacted: boolean | null;
}

export type LeadSearchFilter = "todos" | "contactados" | "nuevos";

/** One prospect opened on this device. */
export interface RecentLead {
  id: string;
  name: string;
  place: string;
  at: string;
}

/** Text split so the part that matched can be marked. */
export interface TextPart {
  text: string;
  match: boolean;
}

export type LeadSearchAction = { kind: "open" | "call"; label: string; main: boolean };

export interface LeadSearchProps {
  /** Phones get only the magnifier, where the row also carries other things. */
  compactOnPhone?: boolean;
  placeholder?: string;
  className?: string;
}

export interface LeadSearchPanelProps {
  onClose: () => void;
  onAdd: (name: string) => void;
}

export interface LeadSearchRowProps {
  hit: LeadSearchHit;
  words: string[];
  position: number;
  active: boolean;
  onActive: () => void;
  onOpen: () => void;
  onMap?: () => void;
}
