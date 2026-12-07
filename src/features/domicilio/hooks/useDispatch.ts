"use client";

import { useState } from "react";
import useSWR from "swr";

import { LIVE_REFRESH_MS } from "@/features/domicilio/constants/delivery";
import { DISPATCH_API, dispatchRequestApi } from "@/features/domicilio/constants/routes";
import { actOnRequest, fetchDispatch, fetchSuggestions } from "@/features/domicilio/services/dispatchApi";

import type { DispatchAction } from "@/features/domicilio/interfaces/courierAdmin";

/** T01: live requests, the one open in the sheet and who can take it. */
export function useDispatch() {
  const { data, error, isLoading, mutate } = useSWR(DISPATCH_API, fetchDispatch, { refreshInterval: LIVE_REFRESH_MS });
  const [zoneId, setZoneId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [courierId, setCourierId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const suggestions = useSWR(openId ? dispatchRequestApi(openId) : null, () => fetchSuggestions(openId!));

  const zoneName = data?.zones.find((zone) => zone.id === zoneId)?.name ?? null;
  const requests = (data?.requests ?? []).filter((request) => !zoneName || request.zoneName === zoneName);
  const open = data?.requests.find((request) => request.id === openId) ?? null;
  const suggested = suggestions.data?.find((row) => row.reason === null)?.courierId ?? null;

  const act = async (input: DispatchAction) => {
    if (!openId) return false;
    setBusy(input.action);
    setActionError(null);
    try {
      await actOnRequest(openId, input);
      await Promise.all([mutate(), suggestions.mutate()]);
      return true;
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "No se pudo. Intenta de nuevo.");
      return false;
    } finally {
      setBusy(null);
    }
  };

  return {
    board: data ?? null,
    requests,
    isLoading,
    error: error instanceof Error ? error.message : null,
    zoneId,
    setZoneId,
    open,
    openRequest: (id: string) => {
      setOpenId(id);
      setCourierId(null);
      setActionError(null);
    },
    close: () => setOpenId(null),
    suggestions: suggestions.data ?? [],
    suggestionsLoading: suggestions.isLoading,
    courierId: courierId ?? suggested,
    setCourierId,
    busy,
    actionError,
    act,
  };
}
