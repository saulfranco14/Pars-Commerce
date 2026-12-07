import { apiFetch } from "@/services/apiFetch";
import { CREDIT_API, CUTS_API, PAYMENTS_API, SETTINGS_API, ZONES_API, cutApi, paymentApi, zoneSettingsApi } from "@/features/domicilio/constants/routes";

import type { CreditInput, CutsBoard, PaymentAction, PaymentsBoard, ZoneSettings, ZoneSettingsInput } from "@/features/domicilio/interfaces/payments";
import type { DeliveryZone, NewZoneInput } from "@/features/domicilio/interfaces/zone";

const send = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });

export const fetchPayments = () => apiFetch(PAYMENTS_API) as Promise<PaymentsBoard>;
export const actOnPayment = (id: string, input: PaymentAction) => apiFetch(paymentApi(id), send("POST", input));
export const giveCredit = (input: CreditInput) => apiFetch(CREDIT_API, send("POST", input)) as Promise<{ balance: number }>;

export const fetchCuts = () => apiFetch(CUTS_API) as Promise<CutsBoard>;
export const reviewCut = (id: string, note: string | null) => apiFetch(cutApi(id), send("POST", { note }));

export const fetchZoneSettings = () => apiFetch(SETTINGS_API) as Promise<ZoneSettings[]>;
export const createZone = (input: NewZoneInput) => apiFetch(ZONES_API, send("POST", input)) as Promise<DeliveryZone>;
export const saveZoneSettings =(id: string, input: ZoneSettingsInput) => apiFetch(zoneSettingsApi(id), send("PUT", input)) as Promise<ZoneSettings>;
