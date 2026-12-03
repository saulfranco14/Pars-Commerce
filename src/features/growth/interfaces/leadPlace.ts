import type { GrowthLead } from "@/features/growth/interfaces/lead";

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface MapPin extends GeoPoint {
  id: string;
  /** Number or letter drawn on the pin. */
  label?: string;
  active?: boolean;
}

export interface PlaceMapProps {
  pins: MapPin[];
  /** Where the phone is, when it shared it. */
  me?: GeoPoint | null;
  /** Lets the person put the pin where they tap. */
  onMove?: (point: GeoPoint) => void;
  onPick?: (id: string) => void;
  className?: string;
  ariaLabel: string;
}

/** «No lo encontré»: what happened, kept for the next visit. */
export type PlaceIssue = "ask_location" | "moved" | "closed" | "gone";

export interface PlaceInput {
  lat?: number;
  lng?: number;
  reference?: string;
  /** Only records that the operator asked for it by WhatsApp. */
  asked?: boolean;
}

export interface LeadPlaceCardProps {
  lead: GrowthLead;
  canEdit: boolean;
  onNotFound: () => void;
  onReference: () => void;
}

export interface LeadReferenceSheetProps {
  isOpen: boolean;
  reference: string | null;
  busy: boolean;
  onClose: () => void;
  onSubmit: (reference: string) => Promise<boolean>;
}

export interface NotFoundSheetProps {
  isOpen: boolean;
  lead: GrowthLead;
  name: string;
  /** First name of whoever is looking for the place. */
  senderName: string;
  busy: boolean;
  onClose: () => void;
  onSave: (issue: PlaceIssue | null, input: PlaceInput) => Promise<boolean>;
}
