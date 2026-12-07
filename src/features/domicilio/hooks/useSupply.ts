"use client";

import { useState } from "react";
import useSWR from "swr";

import { LIVE_REFRESH_MS } from "@/features/domicilio/constants/delivery";
import { supplyApi } from "@/features/domicilio/constants/routes";
import { actOnSupply, fetchSupply } from "@/features/domicilio/services/supplyApi";

import type { SupplyAction, SupplyView } from "@/features/domicilio/interfaces/supply";

const settled = (view: SupplyView | undefined) => Boolean(view && (view.businessPaidAt || view.status === "sin_producto" || view.status === "cancelado"));

/** The business link: refreshes while the courier is on the way, answers with one tap. */
export function useSupply(token: string) {
  const { data, error, isLoading, mutate } = useSWR(supplyApi(token), () => fetchSupply(token), {
    refreshInterval: (latest) => (settled(latest) ? 0 : LIVE_REFRESH_MS),
  });
  const [busy, setBusy] = useState<SupplyAction | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [reported, setReported] = useState(false);

  const act = async (action: SupplyAction) => {
    setBusy(action);
    setActionError(null);
    try {
      await mutate(await actOnSupply(token, action), { revalidate: false });
      if (action === "no_recibi") setReported(true);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "No pudimos avisar. Intenta de nuevo.");
    } finally {
      setBusy(null);
    }
  };

  return { view: data ?? null, isLoading, error: error instanceof Error ? error.message : null, busy, actionError, act, reported };
}
