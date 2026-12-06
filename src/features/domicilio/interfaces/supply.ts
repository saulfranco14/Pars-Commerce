import type { TrackedCourier, TrackedItem, StopStatus } from "@/features/domicilio/interfaces/tracking";

/** What the business link shows: never the neighbor's phone or address. */
export interface SupplyView {
  business: { name: string; logoUrl: string | null; color: string | null };
  number: number;
  /** First name only. */
  forName: string;
  status: StopStatus;
  requestStatus: string;
  /** The neighbor picks up: no courier comes. */
  pickup: boolean;
  items: TrackedItem[];
  total: number;
  paidAmount: number | null;
  answeredAt: string | null;
  readyAt: string | null;
  arrivedAt: string | null;
  closedAt: string | null;
  businessPaidAt: string | null;
  seals: string[];
  courier: Omit<TrackedCourier, "phone"> | null;
  helpPhone: string;
}

export type SupplyAction = "tengo" | "no_hay" | "listo" | "recibi" | "no_recibi";
