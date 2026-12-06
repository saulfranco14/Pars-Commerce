"use client";

import useSWR from "swr";

import { BUSINESSES_API } from "@/features/domicilio/constants/routes";
import { swrFetcher } from "@/lib/swrFetcher";

import type { ZoneBusinesses } from "@/features/domicilio/interfaces/business";

export function useDeliveryBusinesses() {
  const { data, error, isLoading } = useSWR<ZoneBusinesses[]>(BUSINESSES_API, (url: string) => swrFetcher<ZoneBusinesses[]>(url));
  return { zones: data ?? [], error: error instanceof Error ? error.message : null, isLoading };
}
