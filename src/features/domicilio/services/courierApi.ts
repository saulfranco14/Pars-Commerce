import { apiFetch, apiFetchForm } from "@/services/apiFetch";
import { COURIER_API, COURIER_CLOSE_API, COURIER_JOIN_API, courierRequestApi } from "@/features/domicilio/constants/routes";

import type { BoughtItemInput, CourierActionResult, CourierHome } from "@/features/domicilio/interfaces/courier";
import type { CourierApplicationValues } from "@/features/domicilio/interfaces/courierAdmin";

export type CourierJsonAction =
  | { action: "aceptar" | "rechazar" }
  | { action: "llegue"; stopId: string }
  | { action: "precio"; itemId: string; unitPrice: number }
  | { action: "entregar"; code: string; tip: number | null }
  | { action: "propina"; tip: number };

export type CourierPhotoAction =
  | { action: "sello"; stopId: string; folio: string; lat: number; lng: number; photo: File }
  | { action: "sin_sello"; stopId: string; photo: File }
  | { action: "pagar"; stopId: string; items: BoughtItemInput[]; ticket: File | null }
  | { action: "nadie_abre"; note: string | null; photo: File | null };

export const fetchJoinZones = () => apiFetch(COURIER_JOIN_API) as Promise<Array<{ id: string; name: string; municipio: string }>>;
export const joinCouriers = (values: CourierApplicationValues) => apiFetch(COURIER_JOIN_API, { method: "POST", body: JSON.stringify(values) }) as Promise<{ firstName: string; zoneName: string }>;

export const fetchCourierHome = () => apiFetch(COURIER_API) as Promise<CourierHome>;
export const resumeShift = () => apiFetch(COURIER_API, { method: "PATCH" });
export const closeShift = (handedIn: number, reason: string | null) =>
  apiFetch(COURIER_CLOSE_API, { method: "POST", body: JSON.stringify({ handedIn, reason }) }) as Promise<{ expected: number; handedIn: number; difference: number }>;

export function openShift(input: { zoneId: string; float: number; selfie: File }) {
  const form = new FormData();
  form.set("zoneId", input.zoneId);
  form.set("float", String(input.float));
  form.set("selfie", input.selfie);
  return apiFetchForm(COURIER_API, form);
}

export const courierAct = (requestId: string, input: CourierJsonAction) =>
  apiFetch(courierRequestApi(requestId), { method: "POST", body: JSON.stringify(input) }) as Promise<CourierActionResult>;

/** Everything that carries a photo goes as multipart. */
export function courierActWithPhoto(requestId: string, input: CourierPhotoAction) {
  const form = new FormData();
  form.set("action", input.action);
  if ("stopId" in input) form.set("stopId", input.stopId);
  if (input.action === "sello") {
    form.set("folio", input.folio);
    form.set("lat", String(input.lat));
    form.set("lng", String(input.lng));
  }
  if (input.action === "pagar") {
    form.set("items", JSON.stringify(input.items));
    if (input.ticket) form.set("ticket", input.ticket);
  }
  if (input.action === "nadie_abre" && input.note) form.set("note", input.note);
  if ("photo" in input && input.photo) form.set("photo", input.photo);
  return apiFetchForm(courierRequestApi(requestId), form) as Promise<CourierActionResult>;
}
