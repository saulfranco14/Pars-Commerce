"use client";

import useSWR from "swr";

import { businessApi, businessProductsApi } from "@/features/domicilio/constants/routes";
import { saveBusinessProduct, setBusinessStatus } from "@/features/domicilio/services/businessApi";
import { swrFetcher } from "@/lib/swrFetcher";

import type { BusinessDetail, BusinessProduct, BusinessProductValues } from "@/features/domicilio/interfaces/business";

/** One business under registration: its data, its products and what can be done with them. */
export function useDeliveryBusiness(tenantId: string) {
  const detail = useSWR<BusinessDetail>(businessApi(tenantId), (url: string) => swrFetcher<BusinessDetail>(url));
  const products = useSWR<BusinessProduct[]>(businessProductsApi(tenantId), (url: string) => swrFetcher<BusinessProduct[]>(url));

  async function saveProduct(productId: string | null, values: BusinessProductValues & { imageUrl?: string | null }) {
    const saved = await saveBusinessProduct(tenantId, productId, values);
    await products.mutate((list = []) => (productId ? list.map((item) => (item.id === saved.id ? saved : item)) : [...list, saved]), { revalidate: false });
    await detail.mutate();
    return saved;
  }

  async function changeStatus(status: "publicado" | "pausado" | "baja") {
    await detail.mutate(await setBusinessStatus(tenantId, status), { revalidate: false });
  }

  return {
    business: detail.data ?? null,
    products: products.data ?? [],
    isLoading: detail.isLoading || products.isLoading,
    error: detail.error instanceof Error ? detail.error.message : null,
    setBusiness: (next: BusinessDetail) => detail.mutate(next, { revalidate: false }),
    saveProduct,
    changeStatus,
  };
}
