export type DeliveryMode = "domicilio" | "recoger";
export type DeliveryPaymentMethod = "efectivo" | "transferencia" | "tarjeta";
export type IfMissing = "llamar" | "cambiar" | "quitar";
export type CourierVehicle = "pie" | "bici" | "moto" | "auto";

export type DeliveryStatus =
  | "por_confirmar"
  | "confirmado"
  | "comprando"
  | "en_camino"
  | "entregado"
  | "no_entregado"
  | "cancelado";

export interface DeliveryAddressInput {
  text: string;
  reference: string;
  lat: number;
  lng: number;
  recipientName: string;
  recipientPhone: string;
}

export interface PlaceRequestInput {
  idempotencyKey: string;
  /** Whoever owns the carts: the device, or the operator taking the call. */
  fingerprint: string;
  zoneId: string;
  customerId: string | null;
  contactName: string;
  contactPhone: string;
  mode: DeliveryMode;
  address: DeliveryAddressInput | null;
  scheduledFor: string | null;
  paymentMethod: DeliveryPaymentMethod;
  cashWith: number | null;
  tipAmount: number;
  carts: Array<{ tenantId: string; cartId: string; ifMissing?: Record<string, IfMissing> }>;
  /** Set when an operator takes the request by phone. */
  operatorId?: string | null;
}

export interface PlacedRequest {
  id: string;
  number: number;
  publicToken: string;
  status: DeliveryStatus;
  repeated: boolean;
}

export interface StopCandidate {
  tenantId: string;
  lat: number;
  lng: number;
  servedHot: boolean;
}

export type BusinessLevel = "acompanado" | "celular" | "tlaco";

export interface GeoPoint {
  lat: number;
  lng: number;
}

/** A request about to be assigned: its businesses in visiting order, the door and what it weighs. */
export interface TripRequest {
  stops: Array<GeoPoint & { level: BusinessLevel }>;
  door: GeoPoint;
  /** H3 cell of the door, to prefer whoever knows that part of the colonia. */
  cell: string;
  kg: number;
  cashNeeded: number;
}

/** 0 is Sunday; times are "HH:mm" in Mexico City. */
export interface CourierHours {
  weekday: number;
  start: string;
  end: string;
}

export interface CourierCandidate {
  id: string;
  vehicle: CourierVehicle;
  /** Where they are now, or where their last delivery ends when they carry something. */
  lat: number;
  lng: number;
  cells: string[];
  hours: CourierHours[];
  activeRequests: number;
  maxActive: number;
  cashInHand: number;
  /** What they already carry: businesses still to visit, kilos, cash committed and minutes left. */
  load: { stops: number; kg: number; cash: number; minutesLeft: number };
}

export type CourierRejection = "hora" | "su_horario" | "lleno" | "negocios" | "peso" | "distancia" | "fondo" | "tiempo";
