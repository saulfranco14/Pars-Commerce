import { apiFetch } from "@/services/apiFetch";
import { COURIERS_API, DISPATCH_API, applicationApi, courierAdminApi, dispatchRequestApi, sealRollApi } from "@/features/domicilio/constants/routes";

import type { ApplicationStatus, BoardSuggestion, CourierRow, CouriersBoard, DispatchAction, DispatchBoard, NewCourierInput, SealRollInput } from "@/features/domicilio/interfaces/courierAdmin";

const send = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });

export const fetchDispatch = () => apiFetch(DISPATCH_API) as Promise<DispatchBoard>;
export const fetchSuggestions = (requestId: string) => apiFetch(dispatchRequestApi(requestId)) as Promise<BoardSuggestion[]>;
export const actOnRequest = (requestId: string, input: DispatchAction) => apiFetch(dispatchRequestApi(requestId), send("POST", input));

export const fetchCouriers = () => apiFetch(COURIERS_API) as Promise<CouriersBoard>;
export const createCourier = (input: NewCourierInput) => apiFetch(COURIERS_API, send("POST", input)) as Promise<{ userId: string; login: string; password: string | null }>;
export const setCourierStatus = (userId: string, status: CourierRow["status"]) => apiFetch(courierAdminApi(userId), send("PATCH", { status }));
export const giveSealRoll = (userId: string, input: SealRollInput) => apiFetch(sealRollApi(userId), send("POST", input)) as Promise<{ sealsLeft: number }>;
export const setApplicationStatus = (id: string, status: ApplicationStatus) => apiFetch(applicationApi(id), send("PATCH", { status }));
