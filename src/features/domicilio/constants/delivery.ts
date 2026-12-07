import type { CourierVehicle, IfMissing } from "@/features/domicilio/interfaces/request";
import type { TripLimits } from "@/features/domicilio/interfaces/zone";

/** The neighbor pays what the scale says up to this much over the price they saw. Same as delivery_price_limit in SQL. */
export const PRICE_TOLERANCE = 0.1;

/** A zone opens with this mix, so nobody finds a street with one pollería and nothing else. */
export const REQUIRED_MIX: ReadonlyArray<{ giro: string; label: string; need: number }> = [
  { giro: "tienda", label: "Abarrotes", need: 5 },
  { giro: "polleria", label: "Pollerías", need: 4 },
  { giro: "tortilleria", label: "Tortillerías", need: 4 },
  { giro: "fruteria", label: "Fruterías", need: 4 },
  { giro: "carniceria", label: "Carnicerías", need: 2 },
  { giro: "comida", label: "Comida", need: 4 },
  { giro: "panaderia", label: "Panaderías", need: 1 },
  { giro: "purificadora", label: "Purificadoras", need: 1 },
];

/** Pages with fewer active businesses stay out of search engines: near-empty copies hurt the whole site. */
export const MIN_INDEXED_IN_ZONE = 5;
export const MIN_INDEXED_IN_GIRO = 3;

/** Same as the delivery_zones.trip_limits default; each zone can change its own. */
export const DEFAULT_TRIP_LIMITS: TripLimits = {
  pie: { stops: 4, kg: 8, reach_m: 1000, minutes: 45 },
  bici: { stops: 6, kg: 15, reach_m: 3000, minutes: 45 },
  moto: { stops: 6, kg: 25, reach_m: 8000, minutes: 45 },
  auto: { stops: 15, kg: 150, reach_m: 12000, minutes: 75 },
};

export const VEHICLE_LABEL: Record<CourierVehicle, string> = { pie: "a pie", bici: "en bici", moto: "en moto", auto: "en carro" };

/** City speed in km/h. Streets are not straight lines, so distances are stretched by DETOUR. */
export const VEHICLE_SPEED_KMH: Record<CourierVehicle, number> = { pie: 4.5, bici: 12, moto: 20, auto: 18 };
export const DETOUR = 1.3;

/** Minutes at each business by its level: the bag is ready, it answered on its phone, or the courier buys there. */
export const STOP_MINUTES = { tlaco: 4, celular: 5, acompanado: 8 } as const;
export const PARKING_MINUTES = 2;
export const DOOR_MINUTES = 4;
/** A piece whose weight nobody wrote down counts as this much. */
export const UNKNOWN_PIECE_G = 300;
/** Knowing the colonia is worth this many minutes when choosing who goes. */
export const KNOWS_AREA_MINUTES = 5;

/** Tlaco's line for the confirmation call, «Ayuda» and a door without signal. */
export const TLACO_HELP_PHONE = "+525667047075";

export const IF_MISSING_LABEL: Record<IfMissing, string> = { llamar: "Llámame", cambiar: "Tráeme algo parecido", quitar: "Quítalo" };

export const CANCEL_REASONS = ["Ya no lo necesito", "Me equivoqué en el pedido", "Va a tardar mucho", "Quiero cambiar la dirección u hora", "Otro motivo"] as const;

export const TIP_PRESETS = [10, 15, 20] as const;
export const MAX_TIP = 1000;
export const CASH_PRESETS = [300, 500] as const;

/** Five wrong codes lock the door; same as delivery_complete. */
export const MAX_CODE_ATTEMPTS = 5;
/** «Nadie abre» only after this long at the door. */
export const DOOR_WAIT_MS = 5 * 60_000;
/** Same as delivery_min_seals() in SQL. */
export const MIN_SEALS = 10;
/** Courier, business link and tracking refresh this often. */
export const LIVE_REFRESH_MS = 8000;

/** «¿Cuándo puedes?» when joining the waiting list. */
export const COURIER_SHIFTS = ["Comida", "Cena", "Entre semana", "Fin de semana"] as const;

/** G82: what Tlaco tells the neighbor about a transfer that fell short. */
export const TRANSFER_ISSUES = ["La cantidad no coincide", "No aparece en la cuenta", "El comprobante no se lee", "Ya se usó en otro pedido"] as const;

/** G72: why a cash-up does not add up, in the courier's words. */
export const CUT_REASONS = ["Di mal un cambio", "Un negocio cobró más", "Se me perdió", "No sé"] as const;
export type CutReason = (typeof CUT_REASONS)[number];

/** Same limit as delivery_give_credit in SQL. */
export const MAX_CREDIT = 500;
