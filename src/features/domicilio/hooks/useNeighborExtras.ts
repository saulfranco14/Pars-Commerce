"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import useSWR, { useSWRConfig } from "swr";

import { useFingerprint } from "@/hooks/useFingerprint";

import { EXTRAS_API, LIST_API, LIST_PATH } from "@/features/domicilio/constants/routes";
import { fetchExtras, repeatList, toggleFavorite } from "@/features/domicilio/services/checkoutApi";

import type { NeighborExtras } from "@/features/domicilio/interfaces/savedList";

const EMPTY: NeighborExtras = { favorites: [], lists: [], activeToken: null };

/** «Mis negocios», «Lo de siempre» and the request on its way, for this device. */
export function useNeighborExtras() {
  const router = useRouter();
  const fingerprint = useFingerprint();
  const { mutate: mutateKey } = useSWRConfig();
  const { data, mutate } = useSWR(fingerprint ? [EXTRAS_API, fingerprint] : null, ([, device]) => fetchExtras(device));
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const extras = data ?? EMPTY;

  return {
    ...extras,
    busy,
    error,
    isFavorite: (tenantId: string) => extras.favorites.includes(tenantId),
    toggleFavorite: async (tenantId: string) => {
      if (!fingerprint) return;
      const on = extras.favorites.includes(tenantId);
      await mutate({ ...extras, favorites: on ? extras.favorites.filter((id) => id !== tenantId) : [...extras.favorites, tenantId] }, { revalidate: false });
      try {
        await toggleFavorite(fingerprint, tenantId);
      } finally {
        await mutate();
      }
    },
    repeat: async (listId: string) => {
      setBusy(listId);
      setError(null);
      try {
        await repeatList(fingerprint, listId);
        await mutateKey([LIST_API, fingerprint]);
        router.push(LIST_PATH);
      } catch (err) {
        setError(err instanceof Error ? err.message : "No pudimos repetir tu lista.");
      } finally {
        setBusy(null);
      }
    },
  };
}
