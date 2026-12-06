import { apiFetch } from "@/services/apiFetch";
import { BUSINESSES_API, businessApi, businessProductsApi } from "@/features/domicilio/constants/routes";

import type {
  BusinessDetail,
  BusinessHowInput,
  BusinessProduct,
  BusinessProductValues,
  NewBusinessInput,
  PermissionInput,
  StartedBusiness,
} from "@/features/domicilio/interfaces/business";

const send = <T>(url: string, method: string, body: unknown) => apiFetch(url, { method, body: JSON.stringify(body) }) as Promise<T>;

export const startBusiness = (input: NewBusinessInput & { provisioningKey: string }) => send<StartedBusiness>(BUSINESSES_API, "POST", input);
export const saveBusinessHow = (tenantId: string, input: BusinessHowInput) => send<BusinessDetail>(businessApi(tenantId), "PATCH", input);
export const setBusinessStatus = (tenantId: string, status: "publicado" | "pausado" | "baja") => send<BusinessDetail>(`${businessApi(tenantId)}/estado`, "POST", { status });
export const signPermission = (tenantId: string, input: PermissionInput) => send<BusinessDetail>(`${businessApi(tenantId)}/permiso`, "POST", input);

export const saveBusinessProduct = (tenantId: string, productId: string | null, values: BusinessProductValues & { imageUrl?: string | null }) =>
  productId ? send<BusinessProduct>(`${businessProductsApi(tenantId)}/${productId}`, "PATCH", values) : send<BusinessProduct>(businessProductsApi(tenantId), "POST", values);
