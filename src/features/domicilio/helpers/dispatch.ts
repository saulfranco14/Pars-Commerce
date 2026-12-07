import { mexicoMoment } from "@/features/configuracion/helpers/businessHours";
import {
  DETOUR,
  DOOR_MINUTES,
  KNOWS_AREA_MINUTES,
  PARKING_MINUTES,
  STOP_MINUTES,
  UNKNOWN_PIECE_G,
  VEHICLE_SPEED_KMH,
} from "@/features/domicilio/constants/delivery";
import { toMinutes, vehiclesAt } from "@/features/domicilio/helpers/openWindows";
import { routeLength } from "@/features/domicilio/helpers/stopOrder";
import { distanceM } from "@/lib/geo/distance";

import type {
  CourierCandidate,
  CourierHours,
  CourierRejection,
  CourierVehicle,
  GeoPoint,
  TripRequest,
} from "@/features/domicilio/interfaces/request";
import type { DeliveryWindow, TripLimits } from "@/features/domicilio/interfaces/zone";

export function travelMinutes(metres: number, vehicle: CourierVehicle): number {
  return ((metres / 1000) * DETOUR * 60) / VEHICLE_SPEED_KMH[vehicle];
}

/** From where the courier is to the door: the way there, every business and the handoff. */
export function requestMinutes(request: TripRequest, vehicle: CourierVehicle, from: GeoPoint): number {
  const route = request.stops.length ? distanceM(from, request.stops[0]) + routeLength(request.stops, request.door) : distanceM(from, request.door);
  const atCounters = request.stops.reduce((sum, stop) => sum + STOP_MINUTES[stop.level] + (vehicle === "auto" ? PARKING_MINUTES : 0), 0);
  return travelMinutes(route, vehicle) + atCounters + DOOR_MINUTES;
}

/** Kilos of a list: weighed lines count their grams, pieces their weight or a guess. */
export function loadKg(items: Array<{ quantity: number; grams: number | null; weightG: number | null }>): number {
  const grams = items.reduce((sum, item) => sum + (item.grams ?? item.quantity * (item.weightG ?? UNKNOWN_PIECE_G)), 0);
  return Math.round(grams / 100) / 10;
}

export function worksAt(hours: CourierHours[], at: Date): boolean {
  const moment = mexicoMoment(at);
  return hours.some((slot) => slot.weekday === moment.weekday && moment.minutes >= toMinutes(slot.start) && moment.minutes < toMinutes(slot.end));
}

export interface CourierSuggestion {
  id: string;
  /** Until the door of this request, counting what they already carry. */
  minutes: number;
  knowsArea: boolean;
}

export interface CourierRanking {
  suggested: CourierSuggestion[];
  rejected: Array<{ id: string; reason: CourierRejection }>;
}

function rejection(courier: CourierCandidate, request: TripRequest, ctx: { limits: TripLimits; vehicles: CourierVehicle[]; at: Date }): CourierRejection | null {
  const limit = ctx.limits[courier.vehicle];
  if (!ctx.vehicles.includes(courier.vehicle)) return "hora";
  if (!worksAt(courier.hours, ctx.at)) return "su_horario";
  if (courier.activeRequests >= courier.maxActive) return "lleno";
  if (courier.load.stops + request.stops.length > limit.stops) return "negocios";
  if (courier.load.kg + request.kg > limit.kg) return "peso";
  if (routeLength(request.stops, request.door) > limit.reach_m) return "distancia";
  if (courier.cashInHand < courier.load.cash + request.cashNeeded) return "fondo";
  return null;
}

/**
 * Who can take a request, best first. Hard rules first (hour, their own hours, room, kilos, distance, cash),
 * then the time until this door; knowing the colonia is worth KNOWS_AREA_MINUTES. The operator decides.
 */
export function rankCouriers(couriers: CourierCandidate[], request: TripRequest, ctx: { windows: DeliveryWindow[]; limits: TripLimits; at: Date }): CourierRanking {
  const vehicles = vehiclesAt(ctx.windows, ctx.at);
  const suggested: Array<CourierSuggestion & { score: number }> = [];
  const rejected: CourierRanking["rejected"] = [];
  for (const courier of couriers) {
    const reason = rejection(courier, request, { limits: ctx.limits, vehicles, at: ctx.at });
    if (reason) {
      rejected.push({ id: courier.id, reason });
      continue;
    }
    const minutes = Math.round(courier.load.minutesLeft + requestMinutes(request, courier.vehicle, courier));
    if (minutes > ctx.limits[courier.vehicle].minutes) {
      rejected.push({ id: courier.id, reason: "tiempo" });
      continue;
    }
    const knowsArea = courier.cells.includes(request.cell);
    suggested.push({ id: courier.id, minutes, knowsArea, score: minutes - (knowsArea ? KNOWS_AREA_MINUTES : 0) });
  }
  return {
    suggested: suggested.sort((a, b) => a.score - b.score).map(({ id, minutes, knowsArea }) => ({ id, minutes, knowsArea })),
    rejected,
  };
}

export const REJECTION_LABEL: Record<CourierRejection, string> = {
  hora: "No puede repartir así a esta hora",
  su_horario: "No trabaja a esta hora",
  lleno: "Ya lleva todos los pedidos que puede",
  negocios: "Ya no le caben más negocios",
  peso: "Pesa demasiado para su vehículo",
  distancia: "Queda muy lejos para su vehículo",
  fondo: "No le alcanza el fondo",
  tiempo: "No llega a tiempo",
};
