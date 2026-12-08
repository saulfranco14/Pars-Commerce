import type { DeliveryMode, DeliveryPaymentMethod, IfMissing } from "@/features/domicilio/interfaces/request";
import type { NeighborList } from "@/features/domicilio/interfaces/list";

export type AddressKind = "casa" | "trabajo" | "familiar";

export interface SavedAddress {
  id: string;
  kind: AddressKind;
  label: string;
  text: string;
  reference: string;
  lat: number;
  lng: number;
  recipientName: string;
  /** Ten digits, as the neighbor typed them. */
  recipientPhone: string;
  isDefault: boolean;
}

export interface AddressValues {
  kind: AddressKind;
  label: string;
  street: string;
  number: string;
  colonia: string;
  reference: string;
  recipientName: string;
  recipientPhone: string;
  isDefault: boolean;
}

export interface AddressInput extends AddressValues {
  lat: number;
  lng: number;
}

export interface NeighborProfile {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  newsOptIn: boolean;
}

/** A moment the neighbor can choose for «Más tarde». */
export interface DeliverySlot {
  at: string;
  label: string;
}

export interface CheckoutZone {
  id: string;
  name: string;
  status: "armando" | "abierta" | "pausada";
  pauseMessage: string | null;
  center: { lat: number; lng: number };
  /** Delivering right now. */
  openNow: boolean;
  /** Someone on shift in the zone right now. */
  couriersOnShift: number;
  maxStops: number;
  minPurchase: number;
  /** What a phone may order: lower until its first request arrives. */
  cap: number;
  fee: number;
  /** Credit that pays part of the fee, when the zone has credit on. */
  credit: number;
  cash: boolean;
  transfer: boolean;
  card: boolean;
  slots: DeliverySlot[];
  /** «Hoy, entre 1:15 y 1:30 pm». */
  arrival: string;
}

export interface CheckoutContext {
  list: NeighborList;
  zone: CheckoutZone | null;
  /** Why the list cannot be ordered as it is, in the neighbor's words. */
  blocker: string | null;
  profile: NeighborProfile | null;
  addresses: SavedAddress[];
  /** The phone already received a request: no confirmation call. */
  trusted: boolean;
  /** A request still in progress on this device. */
  activeToken: string | null;
}

export type WhenChoice = "ahora" | "despues";

export interface CheckoutValues {
  mode: DeliveryMode;
  addressId: string;
  when: WhenChoice;
  scheduledFor: string;
  contactName: string;
  contactPhone: string;
  otherRecipient: boolean;
  recipientName: string;
  recipientPhone: string;
  paymentMethod: DeliveryPaymentMethod;
  cashChoice: "exacto" | "300" | "500" | "otro";
  cashOther: string;
  tip: number;
  tipOther: string;
  ifMissing: IfMissing;
  accepted: boolean;
}

export interface CheckoutInput {
  idempotencyKey: string;
  mode: DeliveryMode;
  addressId: string | null;
  scheduledFor: string | null;
  contactName: string;
  contactPhone: string;
  recipientName: string | null;
  recipientPhone: string | null;
  paymentMethod: DeliveryPaymentMethod;
  cashWith: number | null;
  tipAmount: number;
  ifMissing: IfMissing;
}

export interface PlacedCheckout {
  token: string;
  number: number;
  /** A retry of the same tap found the request already placed. */
  repeated: boolean;
}
