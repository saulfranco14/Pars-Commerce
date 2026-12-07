"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";

import { searchApi } from "@/features/domicilio/constants/routes";
import { swrFetcher } from "@/lib/swrFetcher";

import type { ZoneSearchResult } from "@/features/domicilio/interfaces/neighborhood";

const WAIT_MS = 250;

/** «pollo», «tortillas», «Doña Leti» in one zone, asked once the neighbor stops typing. */
export function useZoneSearch(zoneId: string) {
  const [query, setQuery] = useState("");
  const [asked, setAsked] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setAsked(query.trim()), WAIT_MS);
    return () => clearTimeout(timer);
  }, [query]);
  const { data, isLoading, error } = useSWR(asked.length >= 2 ? searchApi(zoneId, asked) : null, (url: string) => swrFetcher<ZoneSearchResult>(url), {
    keepPreviousData: true,
  });
  return {
    query,
    setQuery,
    searching: query.trim().length >= 2,
    results: data ?? null,
    isLoading: isLoading || query.trim() !== asked,
    error: error instanceof Error ? error.message : null,
  };
}
