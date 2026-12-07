import { apiFetch } from "@/services/apiFetch";
import { LIST_API, MISSING_API, searchApi } from "@/features/domicilio/constants/routes";

import type { ListLineInput, NeighborList } from "@/features/domicilio/interfaces/list";
import type { MissingBusinessInput, ZoneSearchResult } from "@/features/domicilio/interfaces/neighborhood";

const asDevice = (fingerprint: string, init: RequestInit = {}) => ({ ...init, headers: { "x-fingerprint-id": fingerprint } });

export const fetchList = (fingerprint: string) => apiFetch(LIST_API, asDevice(fingerprint)) as Promise<NeighborList>;
export const addToList = (fingerprint: string, input: ListLineInput) =>
  apiFetch(LIST_API, asDevice(fingerprint, { method: "POST", body: JSON.stringify(input) })) as Promise<NeighborList>;
export const setListQuantity = (fingerprint: string, itemId: string, quantity: number) =>
  apiFetch(LIST_API, asDevice(fingerprint, { method: "PATCH", body: JSON.stringify({ itemId, quantity }) })) as Promise<NeighborList>;
export const removeFromList = (fingerprint: string, itemId: string) =>
  apiFetch(`${LIST_API}?item=${itemId}`, asDevice(fingerprint, { method: "DELETE" })) as Promise<NeighborList>;

export const askForBusiness = (input: MissingBusinessInput) => apiFetch(MISSING_API, { method: "POST", body: JSON.stringify(input) });
export const searchZone = (zoneId: string, query: string) => apiFetch(searchApi(zoneId, query)) as Promise<ZoneSearchResult>;
