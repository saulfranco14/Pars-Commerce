import { apiFetch } from "@/services/apiFetch";
import { supplyApi } from "@/features/domicilio/constants/routes";

import type { SupplyAction, SupplyView } from "@/features/domicilio/interfaces/supply";

export const fetchSupply = (token: string) => apiFetch(supplyApi(token)) as Promise<SupplyView>;
export const actOnSupply = (token: string, action: SupplyAction) => apiFetch(supplyApi(token), { method: "POST", body: JSON.stringify({ action }) }) as Promise<SupplyView>;
