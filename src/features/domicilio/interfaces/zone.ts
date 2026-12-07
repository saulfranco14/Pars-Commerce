import type { CourierVehicle } from "@/features/domicilio/interfaces/request";

export type ZoneStatus = "armando" | "abierta" | "pausada";

/** Wall time in Mexico City, "HH:mm". Without vehicles every vehicle works; without days, every day (0 is Sunday). */
export interface DeliveryWindow {
  key: string;
  start: string;
  end: string;
  vehicles?: CourierVehicle[];
  days?: number[];
}

/** What fits in one trip of each kind of courier. */
export interface TripLimit {
  stops: number;
  kg: number;
  reach_m: number;
  minutes: number;
}

export type TripLimits = Record<CourierVehicle, TripLimit>;

/** By number of businesses in the request: one, two, three. */
export type PriceByStops = [number, number, number];

export interface DeliveryZone {
  id: string;
  name: string;
  slug: string;
  municipio: string;
  municipio_slug: string;
  center_lat: number;
  center_lng: number;
  status: ZoneStatus;
  pause_message: string | null;
  paused_until: string | null;
  windows: DeliveryWindow[];
  max_list_stops: number;
  trip_limits: TripLimits;
  fees: PriceByStops;
  courier_pay: PriceByStops;
  min_purchase: number;
  first_order_cap: number;
  order_cap: number;
  max_float: number;
  cash_enabled: boolean;
  transfer_enabled: boolean;
  transfer_clabe: string | null;
  transfer_holder: string | null;
  transfer_bank: string | null;
  card_enabled: boolean;
  external_couriers_enabled: boolean;
  credit_enabled: boolean;
  seals_required: boolean;
  /** Null asks for the full mix. */
  min_businesses: number | null;
}

/** The «Crear zona» form; the centre comes from the map. */
export interface NewZoneValues {
  name: string;
  municipio: string;
}

export interface NewZoneInput {
  name: string;
  municipio: string;
  lat: number;
  lng: number;
  /** Left out: the cell of the point and its six neighbours. */
  cells?: string[];
}

export interface MixProgress {
  giro: string;
  label: string;
  have: number;
  need: number;
}

export interface ZoneReadiness {
  ready: boolean;
  total: number;
  missing: number;
  mix: MixProgress[];
}
