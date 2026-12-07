import { apiFetch, apiFetchForm } from "@/services/apiFetch";
import { ADDRESSES_API, CHECKOUT_API, EXTRAS_API, PROFILE_API, trackingApi } from "@/features/domicilio/constants/routes";

import type { AddressInput, CheckoutContext, CheckoutInput, NeighborProfile, PlacedCheckout, SavedAddress } from "@/features/domicilio/interfaces/checkout";
import type { NeighborExtras } from "@/features/domicilio/interfaces/savedList";
import type { CancelInput, RatingInput, TrackedRequest } from "@/features/domicilio/interfaces/tracking";

const asDevice = (fingerprint: string, init: RequestInit = {}) => ({ ...init, headers: { "x-fingerprint-id": fingerprint } });
const send = (method: string, body?: unknown): RequestInit => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

export const fetchCheckout = (fingerprint: string) => apiFetch(CHECKOUT_API, asDevice(fingerprint)) as Promise<CheckoutContext>;
export const placeCheckout = (fingerprint: string, input: CheckoutInput) => apiFetch(CHECKOUT_API, asDevice(fingerprint, send("POST", input))) as Promise<PlacedCheckout>;

export const saveProfile = (fingerprint: string, profile: NeighborProfile) => apiFetch(PROFILE_API, asDevice(fingerprint, send("PUT", profile))) as Promise<NeighborProfile>;
export const forgetMe = (fingerprint: string) => apiFetch(PROFILE_API, asDevice(fingerprint, send("DELETE")));
export const saveAddress = (fingerprint: string, input: AddressInput) => apiFetch(ADDRESSES_API, asDevice(fingerprint, send("POST", input))) as Promise<SavedAddress>;
export const deleteAddress = (fingerprint: string, id: string) => apiFetch(`${ADDRESSES_API}?id=${id}`, asDevice(fingerprint, send("DELETE")));

export const fetchExtras = (fingerprint: string) => apiFetch(EXTRAS_API, asDevice(fingerprint)) as Promise<NeighborExtras>;
export const toggleFavorite = (fingerprint: string, tenantId: string) => apiFetch(EXTRAS_API, asDevice(fingerprint, send("POST", { favorite: tenantId }))) as Promise<{ favorite: boolean }>;
export const repeatList = (fingerprint: string, listId: string) => apiFetch(EXTRAS_API, asDevice(fingerprint, send("POST", { repeat: listId }))) as Promise<{ added: number; skipped: number }>;
export const saveRequestAsList = (fingerprint: string, token: string) => apiFetch(EXTRAS_API, asDevice(fingerprint, send("POST", { save: token })));
export const deleteSavedList = (fingerprint: string, listId: string) => apiFetch(`${EXTRAS_API}?lista=${listId}`, asDevice(fingerprint, send("DELETE")));

export const fetchTracking = (token: string) => apiFetch(trackingApi(token)) as Promise<TrackedRequest>;
export const answerPrice = (token: string, itemId: string, accepts: boolean) => apiFetch(trackingApi(token), send("POST", { action: "precio", itemId, accepts }));
export const cancelRequest = (token: string, input: CancelInput) => apiFetch(trackingApi(token), send("POST", { action: "cancelar", ...input }));
export const rateRequest = (token: string, input: RatingInput) => apiFetch(trackingApi(token), send("POST", { action: "calificar", ...input }));

export function sendTransferProof(token: string, proof: File) {
  const form = new FormData();
  form.append("comprobante", proof);
  return apiFetchForm(trackingApi(token), form);
}
export const startCardPayment = (token: string) => apiFetch(trackingApi(token), send("POST", { action: "tarjeta" })) as Promise<{ url: string }>;
export const confirmCardReturn = (token: string, paymentId: string) => apiFetch(trackingApi(token), send("POST", { action: "tarjeta_volvio", paymentId }));
