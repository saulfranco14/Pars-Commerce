import type { CourierVehicle, DeliveryMode, DeliveryPaymentMethod, DeliveryStatus } from "@/features/domicilio/interfaces/request";
import type { CourierRejection } from "@/features/domicilio/interfaces/request";

export interface CourierApplicationValues {
  fullName: string;
  phone: string;
  vehicle: CourierVehicle;
  zoneIds: string[];
  shifts: string[];
  adult: boolean;
}

export type ApplicationStatus = "en_lista" | "contactado" | "aprobado" | "activo" | "no_por_ahora" | "salio";

export interface CourierApplication {
  id: string;
  fullName: string;
  phone: string;
  vehicle: CourierVehicle;
  zones: string[];
  shifts: string[];
  status: ApplicationStatus;
  createdAt: string;
}

export interface CourierRow {
  userId: string;
  name: string;
  phone: string;
  email: string | null;
  vehicle: CourierVehicle;
  relation: "familia" | "externo";
  status: "activo" | "suspendido" | "baja";
  plates: string | null;
  sealsLeft: number;
  paused: boolean;
  onShift: { zoneName: string; cashInHand: number } | null;
}

export interface NewCourierInput {
  email: string;
  name: string;
  phone: string;
  vehicle: CourierVehicle;
  relation: "familia" | "externo";
  plates: string | null;
  applicationId: string | null;
}

export interface SealRollInput {
  prefix: string;
  first: number;
  last: number;
}

export interface CouriersBoard {
  couriers: CourierRow[];
  applications: CourierApplication[];
}

export interface BoardStop {
  name: string;
  status: string;
}

export interface BoardRequest {
  id: string;
  number: number;
  status: DeliveryStatus;
  mode: DeliveryMode;
  zoneName: string;
  contactName: string;
  contactPhone: string;
  address: string | null;
  total: number;
  paymentMethod: DeliveryPaymentMethod;
  paymentStatus: "pendiente" | "en_revision" | "pagado";
  cashWith: number | null;
  firstOrder: boolean;
  scheduledFor: string | null;
  createdAt: string;
  courierName: string | null;
  accepted: boolean;
  stops: BoardStop[];
}

export interface BoardSuggestion {
  courierId: string;
  name: string;
  vehicle: CourierVehicle;
  minutes: number | null;
  knowsArea: boolean;
  reason: CourierRejection | null;
}

export interface DispatchBoard {
  zones: Array<{ id: string; name: string }>;
  requests: BoardRequest[];
  deliveredToday: number;
  onShift: number;
}

export type DispatchAction =
  | { action: "confirmar" }
  | { action: "asignar"; courierId: string }
  | { action: "cancelar"; reason: string; goods: "nada" | "llevar" | "regresar" | "absorber" }
  | { action: "reintentar" };
