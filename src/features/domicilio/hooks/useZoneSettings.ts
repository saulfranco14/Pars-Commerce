"use client";

import { useState } from "react";
import useSWR from "swr";

import { useBoardAction } from "@/features/domicilio/hooks/useBoardAction";

import { SETTINGS_API } from "@/features/domicilio/constants/routes";
import { fetchZoneSettings, saveZoneSettings } from "@/features/domicilio/services/paymentsApi";

import type { ZoneSettings, ZoneSettingsInput } from "@/features/domicilio/interfaces/payments";

export interface ZoneDraft {
  zone: ZoneSettings;
  values: ZoneSettingsInput;
}

function inputOf(zone: ZoneSettings): ZoneSettingsInput {
  return {
    open: zone.open,
    externalCouriers: zone.externalCouriers,
    cash: zone.cash,
    transfer: zone.transfer,
    card: zone.card,
    credit: zone.credit,
    seals: zone.seals,
    minBusinesses: zone.minBusinesses,
    clabe: zone.clabe,
    holder: zone.holder,
    bank: zone.bank,
    fees: zone.fees,
    minPurchase: zone.minPurchase,
    maxFloat: zone.maxFloat,
    firstOrderCap: zone.firstOrderCap,
    orderCap: zone.orderCap,
  };
}

/** T09: what each zone accepts, its prices and its limits. */
export function useZoneSettings() {
  const { data, error, isLoading, mutate } = useSWR(SETTINGS_API, fetchZoneSettings);
  const action = useBoardAction(mutate);
  const [draft, setDraft] = useState<ZoneDraft | null>(null);

  return {
    zones: data ?? null,
    isLoading,
    error: error instanceof Error ? error.message : null,
    refresh: mutate,
    ...action,
    draft,
    open: (zone: ZoneSettings) => {
      action.clearError();
      setDraft({ zone, values: inputOf(zone) });
    },
    edit: (patch: Partial<ZoneSettingsInput>) => setDraft((current) => (current ? { ...current, values: { ...current.values, ...patch } } : current)),
    close: () => setDraft(null),
    save: async () => {
      if (!draft) return;
      const saved = await action.run("guardar", () => saveZoneSettings(draft.zone.id, draft.values));
      if (saved) setDraft(null);
    },
  };
}
