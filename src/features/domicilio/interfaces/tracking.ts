import type { TrackedPayment } from "@/features/domicilio/interfaces/payments";
import type { ChosenSpec } from "@/features/domicilio/interfaces/productSale";
import type { CourierVehicle, DeliveryMode, DeliveryPaymentMethod, DeliveryStatus, IfMissing } from "@/features/domicilio/interfaces/request";

export type StopStatus = "pendiente" | "aceptado" | "comprado" | "sin_producto" | "cancelado";
export type StopItemStatus = "pendiente" | "comprado" | "falta" | "cancelado";

export interface TrackedItem {
  id: string;
  name: string;
  quantity: number;
  grams: number | null;
  money: number | null;
  specs: ChosenSpec[];
  note: string | null;
  status: StopItemStatus;
  ifMissing: IfMissing;
  /** What it costs now: the price found at the counter, an approved one, or the one the neighbor saw. */
  total: number;
  /** What it cost when the neighbor ordered it. */
  listed: number;
  /** Set while the courier waits for the neighbor to say yes to a higher price. */
  proposed: { unitPrice: number; total: number } | null;
}

export interface TrackedStop {
  id: string;
  tenantId: string;
  name: string;
  logoUrl: string | null;
  color: string | null;
  status: StopStatus;
  readyAt: string | null;
  arrivedAt: string | null;
  closedAt: string | null;
  subtotal: number;
  seals: string[];
  unsealed: boolean;
  items: TrackedItem[];
}

export interface TrackedCourier {
  name: string;
  initials: string;
  vehicle: CourierVehicle;
  plates: string | null;
  phone: string;
}

export interface TrackingStep {
  key: "confirmado" | "comprando" | "en_camino" | "entregado";
  label: string;
  at: string | null;
}

export interface TrackedRequest {
  number: number;
  status: DeliveryStatus;
  mode: DeliveryMode;
  firstName: string;
  createdAt: string;
  scheduledFor: string | null;
  deliveredAt: string | null;
  steps: TrackingStep[];
  stops: TrackedStop[];
  /** Only once it is on the way: it is what closes the delivery. */
  code: string | null;
  goodsTotal: number;
  fee: number;
  total: number;
  /** What the neighbor saw when ordering, to show the difference. */
  placedTotal: number;
  tip: number;
  paymentMethod: DeliveryPaymentMethod;
  /** Transfer and card only: what is paid and what is missing before buying. */
  payment: TrackedPayment | null;
  /** Credit that paid part of the shipping fee. */
  creditUsed: number;
  cashWith: number | null;
  change: number | null;
  address: string | null;
  courier: TrackedCourier | null;
  /** Something was already bought: cancelling keeps what was bought. */
  boughtTotal: number;
  canCancel: boolean;
  cancellation: { folio: string; reason: string; pays: number } | null;
  rated: boolean;
  /** Tlaco's phone, for «Ayuda» and the confirmation call. */
  helpPhone: string;
}

export interface CancelInput {
  reason: string;
  note: string | null;
  keepBought: boolean;
}

export interface RatingInput {
  courier: number | null;
  businesses: Record<string, 0 | 1>;
}
