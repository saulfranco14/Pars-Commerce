import type { ChosenSpec } from "@/features/domicilio/interfaces/productSale";
import type { BusinessLevel, CourierVehicle, IfMissing } from "@/features/domicilio/interfaces/request";
import type { StopItemStatus, StopStatus } from "@/features/domicilio/interfaces/tracking";

export interface CourierShift {
  id: string;
  zoneName: string;
  windowKey: string;
  openedAt: string;
  cashInHand: number;
  float: number;
  delivered: number;
  tips: number;
}

export interface CourierStopItem {
  id: string;
  name: string;
  quantity: number;
  grams: number | null;
  money: number | null;
  specs: ChosenSpec[];
  note: string | null;
  unitPrice: number;
  /** The most the courier may pay without asking: 10% over, or what the neighbor approved. */
  limit: number;
  status: StopItemStatus;
  ifMissing: IfMissing;
  proposedUnitPrice: number | null;
  approvedUnitPrice: number | null;
  /** Price per kilo of a weighed line, to price what the scale says. */
  pricePerKilo: number | null;
}

export interface CourierStop {
  id: string;
  position: number;
  name: string;
  logoUrl: string | null;
  color: string | null;
  level: BusinessLevel;
  address: string;
  reference: string | null;
  lat: number;
  lng: number;
  phone: string | null;
  payMethod: "efectivo" | "transferencia";
  servedHot: boolean;
  status: StopStatus;
  answeredAt: string | null;
  readyAt: string | null;
  arrivedAt: string | null;
  estimate: number;
  paidAmount: number | null;
  seals: string[];
  unsealed: boolean;
  items: CourierStopItem[];
}

export interface CourierRequest {
  id: string;
  number: number;
  status: "comprando" | "en_camino" | "no_entregado";
  accepted: boolean;
  firstName: string;
  contactPhone: string;
  recipientName: string | null;
  recipientPhone: string | null;
  address: string | null;
  reference: string | null;
  lat: number | null;
  lng: number | null;
  total: number;
  cashWith: number | null;
  paymentMethod: "efectivo" | "transferencia" | "tarjeta";
  /** Paid by transfer or card before buying. */
  prepaid: number;
  tip: number;
  codeAttemptsLeft: number;
  /** Metres from the first business to the door, along the stops. */
  routeMetres: number;
  stops: CourierStop[];
}

export interface CourierHome {
  courier: {
    name: string;
    vehicle: CourierVehicle;
    paused: boolean;
    sealsLeft: number;
    /** What the next bag should carry, from their own roll. */
    nextSeal: string | null;
    maxFloat: number;
    sealsRequired: boolean;
  };
  zones: Array<{ id: string; name: string }>;
  /** Open now with the courier's vehicle, or null with when it opens next. */
  window: { key: string; label: string } | null;
  nextWindow: string | null;
  shift: CourierShift | null;
  requests: CourierRequest[];
  helpPhone: string;
}

export interface BoughtItemInput {
  id: string;
  status: "comprado" | "falta";
  unitPrice: number | null;
}

export type CourierAction =
  | { action: "aceptar" }
  | { action: "rechazar" }
  | { action: "llegue"; stopId: string }
  | { action: "precio"; itemId: string; unitPrice: number }
  | { action: "pagar"; stopId: string; items: BoughtItemInput[] }
  | { action: "entregar"; code: string; tip: number | null }
  | { action: "sello"; stopId: string; folio: string; lat: number; lng: number };

export interface CourierActionResult {
  ok: boolean;
  /** The neighbor has to say yes before paying. */
  needsApproval?: boolean;
  attemptsLeft?: number;
  collect?: number;
  /** Paid over what arrived: the courier hands it back in cash. */
  giveBack?: number;
  sealsLeft?: number;
}
