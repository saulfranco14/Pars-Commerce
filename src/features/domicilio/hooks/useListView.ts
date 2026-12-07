"use client";

import { useState } from "react";

import { useNeighborList } from "@/features/domicilio/hooks/useNeighborList";

/** Mi lista: change how many or take something out, one line at a time. */
export function useListView() {
  const list = useNeighborList();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const run = async (itemId: string, change: () => Promise<unknown>) => {
    setBusy(itemId);
    setError(null);
    try {
      await change();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos cambiar tu lista.");
    } finally {
      setBusy(null);
    }
  };
  return {
    ...list,
    busy,
    actionError: error,
    setQuantity: (itemId: string, quantity: number) => run(itemId, () => list.setQuantity(itemId, quantity)),
    remove: (itemId: string) => run(itemId, () => list.remove(itemId)),
  };
}
