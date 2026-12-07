import type { DeliveryPaymentMethod } from "@/features/domicilio/interfaces/request";
import type { PriceByStops, ZoneStatus } from "@/features/domicilio/interfaces/zone";

/** After a short transfer: send the rest, pay it at the door, or cancel. */
export type PaymentNextStep = "transferir" | "efectivo" | "cancelar";

/** What the neighbor's page needs to pay before anything is bought. */
export interface TrackedPayment {
  status: "pendiente" | "en_revision" | "pagado";
  /** Still to pay before buying. */
  due: number;
  paid: number;
  /** Where to transfer; only for transfers. */
  account: { clabe: string; holder: string; bank: string | null } | null;
  /** The last transfer that fell short, as Tlaco explained it. */
  issue: { reason: string; received: number; next: PaymentNextStep } | null;
}

export interface PaymentReview {
  id: string;
  requestId: string;
  number: number;
  contactName: string;
  zoneName: string;
  amount: number;
  goodsTotal: number;
  fee: number;
  /** Approved earlier for the same request: a second transfer only covers the rest. */
  paidBefore: number;
  createdAt: string;
  /** Signed for a few minutes; the receipt itself stays private. */
  proofUrl: string | null;
}

export interface PaymentRefund {
  id: string;
  number: number;
  contactName: string;
  contactPhone: string;
  method: Exclude<DeliveryPaymentMethod, "efectivo">;
  amount: number;
  reviewedAt: string | null;
}

export interface PaymentsBoard {
  reviewing: PaymentReview[];
  toReturn: PaymentRefund[];
  creditEnabled: boolean;
}

export interface TransferReviewInput {
  received: number;
  reason: string | null;
  next: PaymentNextStep | null;
}

export type PaymentAction = ({ action: "revisar" } & TransferReviewInput) | { action: "devuelto" };

export interface CreditInput {
  phone: string;
  amount: number;
  reason: string;
}

export interface CutRow {
  id: string;
  courierName: string;
  zoneName: string;
  windowKey: string;
  openedAt: string;
  closedAt: string | null;
  float: number;
  paidBusinesses: number;
  collected: number;
  returned: number;
  /** For an open shift, what they carry now. */
  expected: number;
  handedIn: number | null;
  difference: number | null;
  reason: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
}

export interface SealRow {
  courierName: string;
  rolls: string;
  used: number;
  left: number;
}

export interface CutsBoard {
  onStreet: number;
  weekDifference: number;
  closedThisWeek: number;
  shifts: CutRow[];
  seals: SealRow[];
}

export interface ZoneSettings {
  id: string;
  name: string;
  municipio: string;
  status: ZoneStatus;
  /** Businesses still missing before the zone can open; it opens only at zero. */
  missing: number;
  /** Null asks for the full mix of 25. */
  minBusinesses: number | null;
  open: boolean;
  externalCouriers: boolean;
  cash: boolean;
  transfer: boolean;
  card: boolean;
  credit: boolean;
  seals: boolean;
  clabe: string;
  holder: string;
  bank: string;
  fees: PriceByStops;
  minPurchase: number;
  maxFloat: number;
  firstOrderCap: number;
  orderCap: number;
}

export type ZoneSettingsInput = Omit<ZoneSettings, "id" | "name" | "municipio" | "status" | "missing">;
