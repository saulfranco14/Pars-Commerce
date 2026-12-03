import type { GeoPoint } from "@/features/growth/interfaces/leadPlace";

/** Minutes from midnight, Mexico City time. */
export interface VisitRange {
  from: number;
  to: number;
}

/** When one person goes out to visit; what the prospect's calendar offers. */
export interface VisitHours {
  /** 0 = Sunday … 6 = Saturday. An empty day has no visits. */
  days: Record<number, VisitRange[]>;
  slotMinutes: number;
  noticeHours: number;
  weeks: number;
}

export interface VisitSlot {
  /** ISO instant. */
  at: string;
  /** «10:00» */
  label: string;
  part: "manana" | "tarde";
}

export interface VisitDay {
  /** YYYY-MM-DD in Mexico City. */
  date: string;
  day: number;
  /** «diciembre» */
  month: string;
  slots: VisitSlot[];
}

/** Everything the visit page needs. `days` covers whole weeks, Monday first. */
export interface ParaVisitData {
  days: VisitDay[];
  /** The visit already booked, when there is one ahead. */
  booked: string | null;
  address: string;
  reference: string;
  contactName: string;
  point: GeoPoint | null;
}

export interface VisitBookingInput {
  at: string;
  address: string;
  reference: string;
  contactName: string;
  lat?: number;
  lng?: number;
}

export interface VisitBookingValues {
  address: string;
  reference: string;
  contactName: string;
}

export interface VisitCalendarProps {
  days: VisitDay[];
  day: VisitDay | null;
  date: string | null;
  at: string | null;
  helpUrl: string | null;
  onDay: (date: string) => void;
  onHour: (at: string) => void;
}

export interface VisitHoursSettings {
  hours: VisitHours;
  municipios: string[];
  /** Only a coordinator changes where the team visits. */
  canEditMunicipios: boolean;
}

export interface VisitHoursInput {
  hours?: unknown;
  municipios?: unknown;
}
